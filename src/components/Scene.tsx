import { useEffect, useState, type CSSProperties } from 'react'
import { MULTIPLIERS, SLOTS, SLOTS_PHONE, TIMING, TOTAL_STONES, formatMult, slotAt as slotIn, type Point } from '../game/config'
import type { GameState } from '../game/useGame'
import atlasUrl from '../assets/dino.webp'
import atlas from '../assets/dino.json'
import stoneUrl from '../assets/stone.webp'
import crownUrl from '../assets/crown.webp'

type Anim = keyof typeof atlas.anims
const [CW, CH] = atlas.cell
const FOOT_X = CW / 2
const FOOT_Y = CH - atlas.foot
const DINO_SCALE = 1.6

// The stone art is 250 x 200; the dino stands at (130, 18) on its top.
const STONE_W = 250
const STONE_AX = 130
const STONE_AY = 18

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))

function useNow() {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    let id = 0
    const tick = (t: number) => {
      setNow(t)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  return now
}

type Pose = { x: number; y: number; s: number; anim: Anim; frame: number; opacity: number; tilt?: number }

function dinoPose(g: GameState, now: number, cam: number, speed: number, slotAt: (r: number) => Point): Pose {
  const el = now - g.phaseStart
  const here = slotAt(g.stone - cam)
  const loop = (anim: Anim, fps: number) => Math.floor((el / 1000) * fps) % atlas.anims[anim].frames
  const once = (anim: Anim, p: number) => Math.min(atlas.anims[anim].frames - 1, Math.floor(p * atlas.anims[anim].frames))
  const arc = (p: number): Pose => {
    const to = slotAt(g.stone + 1 - cam)
    const t = ease(p)
    return {
      x: here.x + (to.x - here.x) * t,
      y: here.y + (to.y - here.y) * t - Math.sin(Math.PI * p) * 190,
      s: here.s + (to.s - here.s) * t,
      anim: 'jump',
      frame: once('jump', p),
      opacity: 1,
    }
  }
  switch (g.phase) {
    case 'hop':
      return arc(clamp01(el / (TIMING.hop * speed)))
    case 'miss':
      return arc(clamp01(el / (TIMING.miss * speed)))
    case 'crash': {
      const p = clamp01(el / (TIMING.crash * speed))
      const at = slotAt(g.stone + 1 - cam)
      if (p < 0.28) return { ...at, anim: 'hurt', frame: Math.min(2, Math.floor(p * 10)), opacity: 1 }
      const q = (p - 0.28) / 0.72
      return {
        x: at.x - q * 40,
        y: at.y + q * q * 760,
        s: at.s,
        anim: 'fall',
        frame: Math.min(3, Math.floor(q * 6)),
        opacity: q > 0.75 ? 1 - (q - 0.75) / 0.25 : 1,
        tilt: -q * 50,
      }
    }
    case 'land': {
      const p = clamp01(el / (TIMING.land * speed))
      return { ...here, anim: 'land', frame: once('land', p), opacity: 1 }
    }
    case 'cashout':
    case 'crown':
      return { ...here, anim: 'victory', frame: loop('victory', 9), opacity: 1 }
    case 'lost':
      return { ...here, anim: 'idle', frame: 0, opacity: 0 }
    case 'slide':
      return { ...here, anim: 'run', frame: loop('run', 12), opacity: 1 }
    default:
      return { ...here, anim: 'idle', frame: loop('idle', 7), opacity: 1 }
  }
}

type StoneProps = { i: number; at: Point; now: number; next: boolean; cleared: boolean; crownTaken: boolean; crumble?: number }

function Stone({ i, at, now, next, cleared, crownTaken, crumble }: StoneProps) {
  const crown = i === TOTAL_STONES
  let dx = 0
  let dy = 0
  let rot = 0
  let opacity = 1
  if (crumble !== undefined) {
    // Shake, then drop away.
    if (crumble < 0.3) dx = Math.sin(now / 18) * 7 * (crumble / 0.3)
    else {
      const q = (crumble - 0.3) / 0.7
      dy = q * q * 700
      rot = q * 24
      opacity = 1 - q
    }
  }
  return (
    <div
      className={`stone${next ? ' next' : ''}${cleared ? ' cleared' : ''}${crumble !== undefined ? ' crumbling' : ''}`}
      style={{
        transform: `translate(${at.x - STONE_AX * at.s + dx}px, ${at.y - STONE_AY * at.s + dy}px) scale(${at.s}) rotate(${rot}deg)`,
        width: STONE_W,
        opacity,
        zIndex: Math.round(at.y) + (crumble !== undefined ? 400 : 0),
      }}
    >
      <img src={stoneUrl} alt="" draggable={false} />
      <div className="plaque">{formatMult(MULTIPLIERS[i - 1])}</div>
      {crown && !crownTaken && (
        <img className="crown" src={crownUrl} alt="Crown" draggable={false} style={{ transform: `translateY(${Math.sin(now / 400) * 6}px)` }} />
      )}
    </div>
  )
}

export function Scene({ g, speed, tall }: { g: GameState; speed: number; tall: boolean }) {
  const slots = tall ? SLOTS_PHONE : SLOTS
  const slotAt = (r: number) => slotIn(r, slots)
  const now = useNow()
  const el = now - g.phaseStart
  const cam = g.phase === 'slide' ? g.camFrom + (g.camTo - g.camFrom) * ease(clamp01(el / (TIMING.slide * speed))) : g.camTo

  const stones: number[] = []
  for (let i = 1; i <= TOTAL_STONES; i++) if (i - cam > -1.3 && i - cam < 5.4) stones.push(i)

  const dino = dinoPose(g, now, cam, speed, slotAt)
  const ds = dino.s * DINO_SCALE
  const anim = atlas.anims[dino.anim]
  const crashing = g.phase === 'crash' || g.phase === 'lost'
  const crumble = g.phase === 'crash' ? clamp01(el / (TIMING.crash * speed)) : g.phase === 'lost' ? 1 : undefined
  const hopP = g.phase === 'hop' || g.phase === 'miss' ? clamp01(el / ((g.phase === 'hop' ? TIMING.hop : TIMING.miss) * speed)) : 0

  // Glowing path joining the stones ahead, like the mockup's golden trail.
  const trail: string[] = []
  for (let i = Math.max(g.stone, Math.floor(cam) - 1); i < TOTAL_STONES; i++) {
    if (i - cam > 5) break
    const a = slotAt(i - cam)
    const b = slotAt(i + 1 - cam)
    const ax = a.x + 40 * a.s
    const bx = b.x - 70 * b.s
    trail.push(`M ${ax} ${a.y + 22} Q ${(ax + bx) / 2} ${(a.y + b.y) / 2 + 14} ${bx} ${b.y + 26}`)
  }

  const breakAt = slotAt(g.stone + 1 - cam)

  return (
    <div className="scene" key={g.round}>
      <svg className="trail">
        {trail.map((d, k) => (
          <path key={k} d={d} className={k === 0 && (g.phase === 'idle' || g.phase === 'ready') ? 'next' : ''} />
        ))}
      </svg>

      {stones.map((i) => (
        <Stone
          key={i}
          i={i}
          at={slotAt(i - cam)}
          now={now}
          next={(g.phase === 'idle' || g.phase === 'ready') && i === g.stone + 1}
          cleared={i <= g.stone && g.phase !== 'ready'}
          crownTaken={g.phase === 'crown'}
          crumble={crashing && i === g.stone + 1 ? crumble : undefined}
        />
      ))}

      {(g.phase === 'land' || g.phase === 'slide') && (
        <div key={`d${g.stone}`} className="dust" style={{ left: dino.x, top: dino.y, zIndex: 2000 }} />
      )}

      {g.phase === 'miss' && hopP > 0.7 && (
        <div className="cracks" style={{ left: breakAt.x, top: breakAt.y + 40 * breakAt.s, zIndex: 2050 }} />
      )}

      {crashing && (
        <div className="debris" style={{ left: breakAt.x, top: breakAt.y + 50, zIndex: 2200 }}>
          {Array.from({ length: 14 }, (_, k) => (
            <i
              key={k}
              style={{ '--a': `${-80 + k * 12}deg`, '--d': `${90 + (k % 4) * 45}px`, '--r': `${k * 47}deg`, animationDelay: `${0.25 * speed}s` } as CSSProperties}
            />
          ))}
        </div>
      )}

      <div
        className="dino"
        aria-hidden
        style={{
          width: CW,
          height: CH,
          backgroundImage: `url(${atlasUrl})`,
          backgroundPosition: `-${dino.frame * CW}px -${anim.row * CH}px`,
          transform: `translate(${dino.x - FOOT_X * ds}px, ${dino.y - FOOT_Y * ds}px) scale(${ds}) rotate(${dino.tilt ?? 0}deg)`,
          opacity: dino.opacity,
          zIndex: 2100,
        }}
      />

      {g.phase === 'crown' && (
        <img
          className="crown worn"
          src={crownUrl}
          alt="Crown"
          style={{
            left: dino.x - 10,
            top: dino.y - 205 * ds - 40 + Math.sin(now / 300) * 4,
            transform: `scale(${Math.min(1, el / 400)})`,
          }}
        />
      )}
    </div>
  )
}
