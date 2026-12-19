# Dino Crash

**Survive the Dino Run!** A jungle volcano game built with React and TypeScript. A cartoon T-rex hops across 15 floating stepping stones. Each stone it lands on raises the multiplier (1.05x up to 60x, with a crown on the last stone). Cash out at any time; if a stone crumbles under the dino, it crashes down and the bet is lost.

It is played with a pretend demo balance of KSh 1,000. No real money is involved. Over many rounds it returns 97% of stakes.

## Run it

```sh
npm install
npm run dev      # local dev server
npm run build    # static build in dist/
```

Controls: **HOP** (or Space) to hop, **CASH OUT** (or C) to collect. History, Rules and Settings sit in the bottom right; Settings can reset the demo balance and turn on fast hops.

## How it is put together

- `src/game/config.ts`: multipliers, odds, stone positions on screen, timings.
- `src/game/useGame.ts`: the round state machine (hop, land, slide, miss, crash, cash out, crown).
- `src/components/Scene.tsx`: stones, the dino's animations, the golden trail and crash effects.
- `src/App.tsx`: layout, HUD readouts and buttons. Wide screens use the mockup's stage (1211x1299); tall phone screens use a taller stage (1211x1800) with the scene enlarged and open sky above it.
- `tools/`: the art pipeline that turns the mockup and the sprite sheet into the game's images. See `tools/README.md`.
