import { useCallback, useEffect, useRef, useState } from 'react'
import { MULTIPLIERS, START_BALANCE, TIMING, TOTAL_STONES, cameraFor, randomUnit, survivalChance } from './config'
import { play } from './audio'

export type Phase =
  | 'ready' // no round running, bet can change
  | 'idle' // dino standing on a stone mid-round
  | 'hop' // safe hop in the air
  | 'land'
  | 'slide' // camera follows the dino
  | 'miss' // hop onto a stone that is about to give way
  | 'crash' // the stone crumbles and the dino falls
  | 'cashout'
  | 'crown'
  | 'lost'

export type RoundResult = {
  id: number
  time: number
  bet: number
  hops: number
  mult: number
  payout: number
  outcome: 'cashout' | 'crown' | 'lost'
}

export type Saved = {
  balance: number
  bet: number
  history: RoundResult[]
  sfx: boolean
  music: boolean
  turbo: boolean
}

export const DEFAULT_SAVE: Saved = {
  balance: START_BALANCE,
  bet: 100,
  history: [],
  sfx: true,
  music: true,
  turbo: false,
}

export type GameState = {
  phase: Phase
  phaseStart: number
  /** The stone the dino stands on; 0 is the starting ledge. */
  stone: number
  camFrom: number
  camTo: number
  roundBet: number
  round: number
  result: RoundResult | null
}

const initial = (): GameState => ({
  phase: 'ready',
  phaseStart: performance.now(),
  stone: 0,
  camFrom: 0,
  camTo: 0,
  roundBet: 0,
  round: 0,
  result: null,
})

const cents = (v: number) => Math.round(v * 100) / 100

export function useGame(saved: Saved) {
  const [g, setG] = useState<GameState>(initial)
  const [balance, setBalance] = useState(saved.balance)
  const [history, setHistory] = useState<RoundResult[]>(saved.history)
  const [turbo, setTurbo] = useState(saved.turbo)
  const speed = turbo ? 0.55 : 1
  const dur = useCallback((ms: number) => ms * speed, [speed])

  const go = useCallback((patch: Partial<GameState>) => {
    setG((s) => ({ ...s, ...patch, phaseStart: performance.now() }))
  }, [])

  const finish = useCallback((s: GameState, outcome: RoundResult['outcome']) => {
    const mult = outcome === 'lost' || s.stone === 0 ? 0 : MULTIPLIERS[s.stone - 1]
    const payout = cents(s.roundBet * mult)
    const result: RoundResult = {
      id: Date.now(),
      time: Date.now(),
      bet: s.roundBet,
      hops: s.stone,
      mult,
      payout,
      outcome,
    }
    if (payout > 0) setBalance((b) => cents(b + payout))
    setHistory((h) => [result, ...h].slice(0, 50))
    return result
  }, [])

  const gRef = useRef(g)
  gRef.current = g

  // Advance timed phases.
  useEffect(() => {
    const s = g
    let ms = 0
    let next: (() => void) | null = null
    switch (s.phase) {
      case 'hop':
        ms = dur(TIMING.hop)
        next = () => {
          play('land')
          go({ phase: 'land', stone: s.stone + 1 })
        }
        break
      case 'land':
        ms = dur(TIMING.land)
        next = () => {
          if (s.stone >= TOTAL_STONES) {
            play('crown')
            go({ phase: 'crown', result: finish(s, 'crown') })
            return
          }
          const camTo = cameraFor(s.stone)
          if (camTo !== s.camTo) go({ phase: 'slide', camFrom: s.camTo, camTo })
          else go({ phase: 'idle' })
        }
        break
      case 'slide':
        ms = dur(TIMING.slide)
        next = () => go({ phase: 'idle' })
        break
      case 'miss':
        ms = dur(TIMING.miss)
        next = () => {
          play('crash')
          go({ phase: 'crash' })
        }
        break
      case 'crash':
        ms = dur(TIMING.crash)
        next = () => {
          play('lose')
          go({ phase: 'lost', result: finish(s, 'lost') })
        }
        break
      case 'cashout':
      case 'crown':
      case 'lost':
        ms = TIMING.result + (s.phase === 'crown' ? 1200 : 0)
        next = () => setG((cur) => ({ ...initial(), round: cur.round + 1 }))
        break
    }
    if (!next) return
    const t = window.setTimeout(next, ms)
    return () => window.clearTimeout(t)
  }, [g.phase, g.phaseStart])

  const hop = useCallback(
    (bet: number): string | null => {
      const s = gRef.current
      if (s.phase !== 'ready' && s.phase !== 'idle') return null
      let roundBet = s.roundBet
      if (s.phase === 'ready') {
        if (bet > balance) return 'Not enough balance for this bet'
        roundBet = bet
        setBalance((b) => cents(b - bet))
      }
      const safe = randomUnit() < survivalChance(s.stone + 1)
      play('hop')
      go({ phase: safe ? 'hop' : 'miss', roundBet })
      return null
    },
    [balance, go],
  )

  const cashOut = useCallback(() => {
    const s = gRef.current
    if (s.phase !== 'idle' || s.stone < 1) return
    play('cash')
    go({ phase: 'cashout', result: finish(s, 'cashout') })
  }, [finish, go])

  const refill = useCallback(() => setBalance(START_BALANCE), [])
  const clearHistory = useCallback(() => setHistory([]), [])

  return { g, balance, history, turbo, setTurbo, speed, hop, cashOut, refill, clearHistory }
}
