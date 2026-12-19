import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  BET_STEPS,
  CHIPS,
  MULTIPLIERS,
  PHONE_CUT,
  PHONE_H,
  PHONE_SHIFT,
  PHONE_W,
  STAGE_H,
  STAGE_W,
  TOTAL_STONES,
  formatMoney,
  formatMult,
} from './game/config'
import { useGame, type Saved } from './game/useGame'
import { play, setMusic, setSfx, unlockAudio } from './game/audio'
import { Scene } from './components/Scene'
import { Modal, type ModalKind } from './components/Modals'
import bgUrl from './assets/background.webp'
import phoneBgUrl from './assets/phone-bg.webp'

const STORE_KEY = 'dinocrash.v1'

/** Where each button and readout sits in the wide art (x, y, w, h). */
type Box = [number, number, number, number]
const WIDE = {
  icons: [[781, 126, 88, 88], [881, 126, 88, 88], [981, 126, 88, 88], [1083, 126, 88, 88]] as Box[],
  minus: [296, 937, 82, 82] as Box,
  plus: [832, 937, 82, 82] as Box,
  chips: [[285, 1031, 145, 57], [450, 1031, 145, 57], [616, 1031, 146, 57], [781, 1031, 146, 57]] as Box[],
  cash: [18, 1132, 388, 136] as Box,
  hop: [425, 1113, 360, 170] as Box,
  tabs: [[822, 1145, 128, 125], [952, 1145, 118, 125], [1073, 1145, 122, 125]] as Box[],
  balance: [700, 56, 300, 54] as Box,
  progress: [110, 290, 310, 88] as Box,
  mult: [560, 296, 240, 76] as Box,
  next: [950, 296, 220, 76] as Box,
  bet: [430, 970, 350, 56] as Box,
  volcano: [640, 412] as [number, number],
}

/** The phone art keeps the top as it is and moves everything below PHONE_CUT down. */
function toPhone(b: Box): Box {
  return b[1] >= PHONE_CUT ? [b[0], b[1] + PHONE_SHIFT, b[2], b[3]] : b
}
const PHONE: typeof WIDE = {
  icons: WIDE.icons.map(toPhone),
  minus: toPhone(WIDE.minus),
  plus: toPhone(WIDE.plus),
  chips: WIDE.chips.map(toPhone),
  cash: toPhone(WIDE.cash),
  hop: toPhone(WIDE.hop),
  tabs: WIDE.tabs.map(toPhone),
  balance: WIDE.balance,
  progress: WIDE.progress,
  mult: WIDE.mult,
  next: WIDE.next,
  bet: toPhone(WIDE.bet),
  // Scene points in the phone art: x' = (x - 200) * 1.4, y' = 685 + (y - 392) * 1.4 (tools/phone_bg.py).
  volcano: [(640 - 200) * 1.4, 685 + (412 - 392) * 1.4],
}

const boxStyle = ([x, y, w, h]: Box): CSSProperties => ({ left: x, top: y, width: w, height: h })

export function loadSaved(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
  } catch {
    return {}
  }
}

/** Wide screens get the mockup's square-ish stage; tall phone screens get the taller one. */
function useLayout() {
  const measure = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    if (h > w * 1.2) return { tall: true, width: PHONE_W, height: PHONE_H, scale: Math.min(w / PHONE_W, h / PHONE_H) }
    return { tall: false, width: STAGE_W, height: STAGE_H, scale: Math.min(w / STAGE_W, h / STAGE_H) }
  }
  const [layout, setLayout] = useState(measure)
  useLayoutEffect(() => {
    const fit = () => setLayout(measure())
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return layout
}

/** A button drawn with its own slice of the background art, so it can press and glow. */
function ArtButton(props: {
  box: Box
  art: string
  r: number | string
  label: string
  className?: string
  disabled?: boolean
  onClick: () => void
  children?: ReactNode
}) {
  const { box, art, r, label, className = '', disabled, onClick, children } = props
  const [x, y] = box
  return (
    <button
      type="button"
      className={`art ${className}`}
      style={{ ...boxStyle(box), borderRadius: r, backgroundImage: `url(${art})`, backgroundPosition: `-${x}px -${y}px` }}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => {
        unlockAudio()
        onClick()
      }}
    >
      {children}
    </button>
  )
}

export default function App({ saved }: { saved: Saved }) {
  const layout = useLayout()
  const { tall } = layout
  const game = useGame(saved)
  const art = tall ? phoneBgUrl : bgUrl
  const L = tall ? PHONE : WIDE
  const { g, balance, history, turbo, setTurbo, speed } = game
  const [bet, setBet] = useState(saved.bet)
  const [sfx, setSfxOn] = useState(saved.sfx)
  const [music, setMusicOn] = useState(saved.music)
  const [modal, setModal] = useState<ModalKind | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Keep the demo balance and settings between visits.
  useEffect(() => {
    const data: Saved = { balance, bet, history, sfx, music, turbo }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data))
    } catch {
      /* storage may be unavailable */
    }
    window.claude?.hot?.snapshot?.(() => data)
  }, [balance, bet, history, sfx, music, turbo])

  useEffect(() => setSfx(sfx), [sfx])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200)
  }, [])

  const inRound = g.phase !== 'ready'
  const canBet = !inRound
  const canHop = g.phase === 'ready' || g.phase === 'idle'
  const canCash = g.phase === 'idle' && g.stone >= 1
  const currentMult = g.stone > 0 ? MULTIPLIERS[g.stone - 1] : 1
  const nextMult = g.stone < TOTAL_STONES ? MULTIPLIERS[g.stone] : null
  const stake = inRound ? g.roundBet : bet
  const cashValue = g.stone > 0 ? Math.round(stake * currentMult * 100) / 100 : stake

  const cashText = `KSh ${formatMoney(cashValue)}`

  const doHop = useCallback(() => {
    unlockAudio()
    if (music) setMusic(true)
    const err = game.hop(bet)
    if (err) showToast(err)
  }, [game, bet, music, showToast])

  const doCash = useCallback(() => {
    unlockAudio()
    game.cashOut()
  }, [game])

  const changeBet = (dir: 1 | -1) => {
    play('click')
    const i = BET_STEPS.findIndex((v) => v >= bet)
    const idx = i === -1 ? BET_STEPS.length - 1 : BET_STEPS[i] === bet ? i + dir : dir > 0 ? i : i - 1
    setBet(BET_STEPS[Math.max(0, Math.min(BET_STEPS.length - 1, idx))])
  }

  const toggleMusic = () => {
    const on = !music
    setMusicOn(on)
    setMusic(on)
  }

  const toggleFullscreen = () => {
    const d = document
    const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.()
    Promise.resolve(p).catch(() => showToast('Full screen is not available here'))
  }

  // Keyboard: Space to hop, C to cash out.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (canHop) doHop()
      } else if (e.key.toLowerCase() === 'c' && canCash) doCash()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, canHop, canCash, doHop, doCash])

  const result = g.result
  const midX = layout.width / 2
  const shaking = g.phase === 'crash'

  return (
    <div className="viewport" style={{ backgroundImage: `url(${art})` }}>
      <div
        className={`stage${tall ? ' phone' : ''}${shaking ? ' shake' : ''}`}
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(-50%, -50%) scale(${layout.scale})`,
          backgroundImage: `url(${art})`,
          backgroundSize: `${layout.width}px ${layout.height}px`,
        }}
      >
        <div className={`volcano${shaking ? ' erupt' : ''}`} style={{ left: L.volcano[0], top: L.volcano[1] }}>
          <i />
          <b />
          <b />
          <b />
        </div>

        {/* Sprites stay above the bet panel. */}
        <div className="scene-clip" style={{ height: L.bet[1] - 52 }}>
          <Scene g={g} speed={speed} tall={tall} />
        </div>

        {result && (
          <div className={`banner ${result.outcome}`} key={result.id} role="status" style={{ left: midX, top: tall ? 760 : 440 }}>
            {result.outcome === 'lost' ? (
              <>
                <div className="banner-title">CRASH!</div>
                <div className="banner-sub">The stone gave way. Lost KSh {formatMoney(result.bet)}</div>
              </>
            ) : (
              <>
                <div className="banner-title">{result.outcome === 'crown' ? 'CROWN WIN!' : 'CASHED OUT'}</div>
                <div className="banner-amt">KSh {formatMoney(result.payout)}</div>
                <div className="banner-sub">
                  {result.hops} hops at {formatMult(result.mult)}
                </div>
              </>
            )}
          </div>
        )}
        {toast && (
          <div className="toast" role="alert" style={{ left: midX, top: L.bet[1] - 130 }}>
            {toast}
          </div>
        )}

        <div className="hud hud-balance" style={boxStyle(L.balance)} aria-label="Balance">
          <span className="gold">KSh {formatMoney(balance, true)}</span>
        </div>
        <div className="hud hud-progress" style={boxStyle(L.progress)} aria-label="Journey progress">
          <div className="progress-num gold">
            {g.stone} / {TOTAL_STONES}
          </div>
          <div className="dots">
            {Array.from({ length: TOTAL_STONES }, (_, i) => (
              <span key={i} className={i < g.stone ? 'on' : i === g.stone && inRound ? 'cur' : ''} />
            ))}
          </div>
        </div>
        <div className="hud hud-mult" style={boxStyle(L.mult)} aria-label="Current multiplier">
          <span className="lime big" key={currentMult}>
            {formatMult(currentMult)}
          </span>
        </div>
        <div className="hud hud-next" style={boxStyle(L.next)} aria-label="Next reward">
          <span className="gold">{nextMult ? formatMult(nextMult) : 'MAX'}</span>
        </div>

        <ArtButton box={L.icons[0]} art={art} r="50%" label={sfx ? 'Mute sounds' : 'Unmute sounds'} className={sfx ? '' : 'off'} onClick={() => setSfxOn(!sfx)} />
        <ArtButton box={L.icons[1]} art={art} r="50%" label={music ? 'Stop music' : 'Play music'} className={music ? '' : 'off'} onClick={toggleMusic} />
        <ArtButton box={L.icons[2]} art={art} r="50%" label="How to play" onClick={() => setModal('rules')} />
        <ArtButton box={L.icons[3]} art={art} r="50%" label="Full screen" onClick={toggleFullscreen} />

        <div className="hud hud-bet" style={boxStyle(L.bet)} aria-label="Your bet">
          KSh {formatMoney(stake)}
        </div>
        <ArtButton box={L.minus} art={art} r="50%" label="Lower bet" disabled={!canBet} onClick={() => changeBet(-1)} />
        <ArtButton box={L.plus} art={art} r="50%" label="Raise bet" disabled={!canBet} onClick={() => changeBet(1)} />
        {CHIPS.map((c, i) => (
          <ArtButton
            key={c}
            box={L.chips[i]}
            art={art}
            r={10}
            label={`Bet ${c}`}
            className={`chip${bet === c ? ' sel' : ''}`}
            disabled={!canBet}
            onClick={() => {
              play('click')
              setBet(c)
            }}
          >
            {c}
          </ArtButton>
        ))}

        <ArtButton box={L.cash} art={art} r={24} label="Cash out" className={`cash${canCash ? ' ready' : ''}`} disabled={!canCash} onClick={doCash}>
          <span className="cash-amt" style={{ fontSize: cashText.length > 9 ? 36 : 44 }}>
            {cashText}
          </span>
        </ArtButton>
        <ArtButton box={L.hop} art={art} r={28} label="Hop" className={`hop${canHop ? ' ready' : ''}`} disabled={!canHop} onClick={doHop} />
        <ArtButton box={L.tabs[0]} art={art} r={16} label="History" className="tab" onClick={() => setModal('history')} />
        <ArtButton box={L.tabs[1]} art={art} r={16} label="Rules" className="tab" onClick={() => setModal('rules')} />
        <ArtButton box={L.tabs[2]} art={art} r={16} label="Settings" className="tab" onClick={() => setModal('settings')} />

        {modal && (
          <Modal
            kind={modal}
            onClose={() => setModal(null)}
            history={history}
            balance={balance}
            sfx={sfx}
            music={music}
            turbo={turbo}
            onSfx={setSfxOn}
            onMusic={(on) => {
              setMusicOn(on)
              setMusic(on)
            }}
            onTurbo={setTurbo}
            onRefill={() => {
              game.refill()
              showToast('Demo balance reset to KSh 1,000.00')
            }}
            onClearHistory={game.clearHistory}
            canRefill={!inRound}
          />
        )}
      </div>
    </div>
  )
}
