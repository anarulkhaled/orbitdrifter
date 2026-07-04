# Orbit Drifter

Orbit Drifter is a small physics-based 3D browser game: guide a glowing orb
around a floating platform, collect every shard, and don't roll off the edge.
It was built as a demonstration of a modern browser-game stack, developed by
**Anarul Khaled**.

## Tech stack

- **Three.js** — 3D rendering
- **Rapier** (`@dimforge/rapier3d-compat`) — physics simulation (gravity, collisions, impulses)
- **React** + **TypeScript** — UI shell, HUD, and game lifecycle
- **Sass** — styling
- **Vite** — dev server and build tool
- **Blender** — source format for any custom 3D models (exported to `.glb`/`.gltf` in `public/assets`)
- **Git LFS** — stores large binary art/audio assets referenced in `.gitattributes`
- **GitHub Actions** — CI build check on every push/PR
- **Netlify** — static hosting and deployment

## Running locally

```bash
npm install
npm run dev
```

Then open the printed local URL. Use **WASD** or the **arrow keys** to move the orb.

## Building

```bash
npm run build
```

Output is written to `dist/`, which Netlify serves as configured in `netlify.toml`.

## Project structure

- `src/game/OrbitDrifterGame.ts` — the Three.js scene, Rapier physics world, and game loop, wrapped in a framework-agnostic class
- `src/App.tsx` — React shell that mounts the canvas and renders the HUD/overlays
- `src/styles/main.scss` — all styling
- `public/assets/` — place for exported Blender models (LFS-tracked)
