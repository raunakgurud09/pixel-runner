# Pixel Runner

A one-button pixel-art endless runner in plain JavaScript + `<canvas>`. No engine, no build step.

**[Play it in your browser →](https://raunakgurud09.github.io/pixel-runner/)** or open `index.html` locally. Space / ↑ / click / tap to jump, hold to jump higher.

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
