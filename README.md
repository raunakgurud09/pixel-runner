# Pixel Runner

A one-button pixel-art endless runner in plain JavaScript + `<canvas>`. No engine, no build step.

**[Play it in your browser →](https://raunakgurud09.github.io/pixel-runner/)** or open `index.html` locally. Space / ↑ / click / tap to jump, hold to jump higher.

## How the loop works

```mermaid
flowchart LR
    RAF[requestAnimationFrame] --> ACC[Add elapsed time<br/>to accumulator]
    ACC --> Q{A full tick<br/>of time banked?}
    Q -- yes --> UPD[update: physics,<br/>collision, spawning]
    UPD --> Q
    Q -- no --> DRAW[draw at 192x108]
    DRAW --> SCALE[CSS scales the canvas up,<br/>pixels stay sharp]
    SCALE --> RAF
```

The simulation advances in fixed steps no matter how fast the screen refreshes, so the game plays the same at 60 Hz and 120 Hz. Platform gaps are generated from the jump physics, which guarantees every gap can be cleared.

## Learn from it
Open `game.js` and search for `LEARN` — each tag explains one concept:

1. Fixed-timestep game loop
2. Low-res rendering + integer scaling
3. Sprites as text → off-screen canvases
4. Gravity, variable jump, coyote time, jump buffering
5. AABB collision
6. Fair procedural generation
7. Juice: shake, hit-stop, squash & stretch, particles, parallax

Try tweaking the physics constants (`GRAVITY`, `JUMP_VELOCITY`, `COYOTE_TICKS`…) to feel the difference.

## Clips for X
macOS: `Cmd+Shift+5` → record selected portion around the game. Keep it under ~20s; a near-miss and a death make the best clip.
