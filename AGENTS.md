# AGENTS.md

## Architecture

Orbit Drifter separates game logic from UI:

- `src/game/OrbitDrifterGame.ts` owns the Three.js `Scene`/`Camera`/`Renderer`,
  the Rapier `World`, the animation loop, and input handling. It exposes a
  small imperative API (`init`, `reset`, `dispose`) and reports state changes
  through a `GameCallbacks` object (status, elapsed time, orb count) rather
  than reaching into React directly. This keeps the physics/render loop
  framework-agnostic and easy to test or reuse outside React.
- `src/App.tsx` is a thin React shell: it mounts a `<canvas>`, constructs the
  game once via `useEffect`, and mirrors the callback data into state for the
  HUD and win/lose overlay. All game state (ball position, physics, orb
  collection) lives inside `OrbitDrifterGame`, not in React state — React only
  displays derived summaries (timer, orb count, status).
- `src/styles/main.scss` holds all styling as plain Sass nesting (no CSS
  modules/utility framework) since the UI surface is small (HUD + overlay).

## Key directories

- `src/game/` — physics/rendering engine code
- `src/components/` — reserved for future React UI components as the HUD grows
- `public/assets/` — exported Blender models (`.glb`/`.gltf`) and other binary
  art/audio assets, tracked via Git LFS (`.gitattributes`)

## Conventions

- The game loop runs on `requestAnimationFrame` inside the `OrbitDrifterGame`
  class, not inside React's render cycle.
- Rapier is loaded via `@dimforge/rapier3d-compat` (the WASM-bundled build) so
  it works with Vite's dev server without extra WASM config; `RAPIER.init()`
  must be awaited before creating a physics world.
- Units: 1 world unit ≈ 1 meter. The platform is a cylinder of radius 14
  centered at the origin; the fall-death threshold is `y < -12`.
- New collectibles/obstacles should be added inside
  `OrbitDrifterGame.setupLevel()` and tracked in the `orbs`-style array
  pattern if they need per-frame update/collection logic.

## Non-obvious decisions

- Physics stepping is tied to `requestAnimationFrame` rather than a fixed
  timestep for simplicity; delta time is clamped to 0.05s to avoid large
  physics steps after tab-switch/frame drops.
- Camera follows the ball with a fixed offset rather than a spring/lerp — this
  was a deliberate simplicity choice for the first version; a smoothed camera
  would be a reasonable follow-up.
- No backend/database is used — the game has no persistent state (scores,
  accounts). If leaderboards or save data are added later, use Netlify
  Database per the project's data-storage convention.
