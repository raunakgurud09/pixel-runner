# Pixel Runner — design (2026-12-03)

**Why:** a small, good-looking game to show off in short X clips, and to learn
core game-dev concepts along the way. Feel and look matter more than content.

**What:** one-button endless runner. The character runs automatically; press to jump,
hold to jump higher. Gaps, step-ups and spikes are generated fresh every run,
and it speeds up over time. Death → score + best → instant retry.

**Approaches considered:** (1) one-button runner — picked: fast to build, reads
instantly in a clip. (2) falling-sand sandbox. (3) survivor/bullet-hell. (4) cozy farming.

**How:**
- Plain HTML canvas + vanilla JS, no engine, no build step.
- 192×108 internal resolution, integer-scaled with crisp pixels.
- Sprites and a 3×5 pixel font defined in code (no asset files).
- Juice: screen shake, hit-stop, dust particles, squash & stretch, parallax.
- Commented code explaining: game loop, fixed timestep, collision boxes,
  procedural generation, coyote time, jump buffering.

**Not included (for now):** sound, menus, mobile polish, leaderboards.
