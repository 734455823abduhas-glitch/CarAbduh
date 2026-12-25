# Optional audio assets

The game looks for these optional files in this folder:

- `engine.mp3` — continuous engine loop
- `horn.mp3` — horn loop
- `gear-shift.mp3` — gear engagement
- `skid.mp3` — tire / dirt friction loop
- `refuel.mp3` — fuel pump loop
- `repair.mp3` — repair sound
- `signal.mp3` — indicator tick
- `bump.mp3` — suspension bump
- `crash.mp3` — collision
- `checkpoint.mp3` — checkpoint / finish chime

These files are optional. Missing, unreadable, or unsupported clips fall back to the built-in Web Audio API sounds. Keep files short and compressed for mobile performance.
