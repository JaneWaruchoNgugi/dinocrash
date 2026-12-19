// The wide stage is authored at the mockup's native size and scaled to fit the window.
export const STAGE_W = 1211
export const STAGE_H = 1299
/** Phone (portrait) stage: the same art with the scene enlarged and open sky above it. */
export const PHONE_W = 1211
export const PHONE_H = 1800
/** In the phone art everything from this wide-art y down (the controls) sits PHONE_SHIFT lower. */
export const PHONE_CUT = 912
export const PHONE_SHIFT = PHONE_H - STAGE_H

/** Payout multiplier for landing on stone n (stone 1 is index 0). Stone 15 holds the crown. */
export const MULTIPLIERS = [1.05, 1.25, 1.5, 2, 2.5, 3.2, 4.2, 5.5, 7.5, 10, 14, 20, 28, 40, 60]
export const TOTAL_STONES = MULTIPLIERS.length

/** Share of each stake returned to players over time. */
export const RTP = 0.97

/** Chance that the hop onto stone n holds (n starts at 1). */
export function survivalChance(n: number): number {
  const prev = n <= 1 ? 1 : MULTIPLIERS[n - 2]
  const next = MULTIPLIERS[n - 1]
  const base = (prev / next) * (n === 1 ? RTP : 1)
  return Math.min(base, 0.99)
}

export const START_BALANCE = 1000
export const BET_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500]
export const CHIPS = [1, 10, 50, 100]

/** A place the dino can stand: feet position and a size factor. */
export type Point = { x: number; y: number; s: number }
export type Slots = Record<number, Point>

/**
 * Where the dino's feet go on each on-screen stone, matching the mockup.
 * Slot 0 is the cliff ledge where the dino starts; 1 to 4 are the four stones the
 * mockup paints (1.05x to 2.00x); -1 and 5 are just off screen.
 */
export const SLOTS: Slots = {
  [-1]: { x: 0, y: 900, s: 1 },
  0: { x: 250, y: 822, s: 1 },
  1: { x: 545, y: 758, s: 1 },
  2: { x: 748, y: 684, s: 1 },
  3: { x: 925, y: 610, s: 1 },
  4: { x: 1100, y: 548, s: 1 },
  5: { x: 1290, y: 482, s: 1 },
}

/** Phone: the path climbs more steeply into the enlarged scene. */
export const SLOTS_PHONE: Slots = {
  [-1]: { x: -120, y: 1330, s: 1.2 },
  0: { x: 120, y: 1290, s: 1.2 },
  1: { x: 360, y: 1205, s: 1.15 },
  2: { x: 590, y: 1090, s: 1.1 },
  3: { x: 805, y: 975, s: 1.05 },
  4: { x: 1015, y: 865, s: 1 },
  5: { x: 1230, y: 760, s: 0.96 },
}

/** Position for a fractional slot index, e.g. 1.5 is halfway between slots 1 and 2. */
export function slotAt(r: number, slots: Slots): Point {
  const c = Math.max(-1, Math.min(5, r))
  const a = Math.min(4, Math.floor(c))
  const t = c - a
  const p = slots[a]
  const q = slots[a + 1]
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, s: p.s + (q.s - p.s) * t }
}

/**
 * The camera keeps the dino on slot 1 once it leaves the ledge, and stops when the
 * crown stone reaches slot 3, low enough that the cheering dino clears the HUD panels.
 */
export const MAX_CAMERA = TOTAL_STONES - 3
export function cameraFor(stone: number): number {
  return Math.max(0, Math.min(MAX_CAMERA, stone - 1))
}

export const TIMING = {
  hop: 620,
  land: 320,
  slide: 520,
  miss: 700, // hop onto a stone that gives way
  crash: 1300, // stone crumbles, dino falls
  result: 1700,
}

export function formatMoney(v: number, forceCents = false): string {
  const cents = forceCents || Math.round(v * 100) % 100 !== 0
  return v.toLocaleString('en-US', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: 2,
  })
}

export function formatMult(v: number): string {
  return `${v.toFixed(2)}x`
}

export function randomUnit(): number {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return a[0] / 2 ** 32
}
