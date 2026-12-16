# The running body

An interactive anatomy explainer: what running does to your body, layer by layer.

Peel back skin, muscle, organs and bone on a shaded anatomical figure. Tap any part to see how it works on a run, what goes wrong, and how to train it. Pick a pace (rest, easy, tempo, sprint) to see heart rate, breathing, blood flow and sweat change, and follow the minute-by-minute timeline of a run.

## Features

- Four layers (skin, muscle front and back, organs, bone) with 29 clickable parts
- Vector figure drawn in code, with gradient shading, rim light and per-tissue textures
- Synthesised sound effects (Web Audio) and haptics, with a sound toggle
- Touch support: tap, pinch to zoom, pan, swipe to change layer, draggable bottom sheet on phones
- Keyboard support: `1`–`4` switch layers, arrows step through parts, `Esc` goes back
- Light and dark themes, reduced-motion support

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

## Files

- `index.html`: page structure
- `css/site.css`: styles
- `js/data.js`: layers, parts, paces and timeline content
- `js/shapes.js`: path helpers and colour palettes
- `js/geo.js`: anatomy geometry
- `js/render.js`: turns geometry into shaded SVG
- `js/audio.js`: sound synthesis
- `js/app.js`: interaction, camera and panel

Facts are rounded, typical figures for healthy adult runners. This is not medical advice.
