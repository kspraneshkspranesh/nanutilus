# Nautilus Gyroscope

A 2D underwater gyroscope balance game built with **HTML5**, **CSS3**, and **Vanilla JavaScript**, featuring **Easy**, **Medium**, and **Hard** difficulty levels.

## Gameplay
Keep the Nautilus gyroscope centered inside the glowing cyan stability arc while countering ocean currents and avoiding drifting sea mines. Collect golden pearls and cyan energy orbs to boost your score and restore stability.

## Levels
- **Easy (Calm Depths):** Gentle currents, wide stability arc, frequent pearls — survive **45s**.
- **Medium (Tidal Ridge):** Alternating currents, tighter stability arc, faster hazards — survive **60s**.
- **Hard (Abyssal Trench):** Turbulent surges, narrow stability arc, rapid mines — survive **75s**.

## Controls
- **Keyboard:** `A` / `D` or `Left` / `Right` Arrow keys to apply counter-torque.
- **Mouse / Touch:** Click or touch and drag left/right on the canvas to steer.
- **Pause:** Press `P` or `Esc` (or click **Pause**).
- **Audio:** Click **Sound: On / Off** in the HUD to toggle Web Audio sound effects.

## Features
- Responsive high-DPI 2D HTML5 Canvas with deep-sea gradients and volumetric light rays
- Angular momentum, damping, and buoyancy instability physics
- Live HUD telemetry (level, score, stability %, timer, tilt angle)
- Particle effects (rising bubbles, pearl sparkles, impact bursts)
- Synthesized Web Audio API sound effects
- Per-level high scores saved in `localStorage`

## Run Locally
Open `index.html` directly in any modern browser.
