# Icicle Simulator

[**Launch the live demo**](https://d1337blip.github.io/icicle-simulator/) · [Start in close-up](https://d1337blip.github.io/icicle-simulator/#close-up)

Watch snow melt on a chalet roof, follow the water to a single icicle, and catch an upside-down village in a hanging drop. This interactive Three.js simulation runs offline in a WebGL 2 browser.

![Morning light and a lantern refracted through a pendant drop](close-up.jpg)

## Try it

Download the repository and open `index.html`. The page contains everything it needs. A day takes one minute at normal speed. With reduced motion enabled, press Play to begin.

1. Choose **Close-up** or press **Z**. Watch the water gather at the tip. If it is dry, use the shortcut to find a dripping icicle or advance to morning.
2. Pause just before a drop falls. Drag the lantern and watch its image travel through the bead. Switch the lantern off with **L** to isolate the sunlight.
3. Press **Escape** to return to the eaves. Tap an icicle to break it off, then skip to evening and watch it grow back as the air cools.

![Icicles above a mountain village in wide view](wide.jpg)

| Control | What it does |
| --- | --- |
| Numbered arrows or `[` and `]` | Follow a different tip |
| Magnification or `+` | Cycle through three zoom levels |
| Drag or arrow keys | Move the lantern |
| Sun or moon | Advance the model to morning or night |
| Information panel | Inspect snow, runoff and ice mass or change air temperature |
| Speaker | Toggle synthesized wind, drips and cracking ice |

In close-up, the weather clock runs at one twelfth of its wide view rate. Water moves in slow motion so you can watch the neck of the drop stretch and release. Append `#close-up` to the page URL to start there.

## What is being simulated

- The roof represents a square metre of snow cover. A prescribed daily temperature curve, small slower weather changes, heating from underneath, and absorbed sunlight drive melting. A cold evening snowfall replenishes the pack. Snow is stored as kilograms of water equivalent. A liquid reservoir drains exponentially with a 2.15 hour timescale. This lets water reach cold eaves after sunset.
- Thirty outlets receive 91% of the drainage. The rest bypasses the ice. The thermal step uses a shaded solar term and a convective term proportional to air temperature relative to freezing. The side heat flux varies with distance above the tip to the power −¼, bounded near a rounded drop. A simple tip term initiates growth. Freezing is limited by available liquid and thaw by existing ice. The heat calculation uses [334 kJ/kg for the phase change](https://www.engr.mun.ca/~cdaley/8074/FE_8074_17.pdf#page=6) and [917 kg/m³ for ice density](https://www.unesco-floods.eu/wp-content/uploads/2022/06/192525eng.pdf#page=112).
- The shape comes from [Short, Baygents and Goldstein, Physics of Fluids 18, 083101 (2006), equation 10](https://mshort9.math.gatech.edu/papers/dissertation.pdf#page=66). With z measured upwards from the end, u = √(1 + z/a) and r = (4a/3)(u + 2)√(u − 1). The radius grows approximately as z to the power ¾ away from the tip. Each outlet has a chosen scale a. The model adds a rounded end and looks up length by integrating the circular sections and inverting the resulting mass table.
- The water and energy budgets draw on [Makkonen’s description of icicle growth](https://www.cambridge.org/core/journals/journal-of-glaciology/article/model-of-icicle-growth/E24F016F722BF87ECBE54C994EFCFF60). The heat coefficients, weather, and drainage rates here are illustrative. The model redistributes mass over the profile, including during melting. It does not resolve a moving fluid film, the hollow core, local dry patches, or ice crystal growth. The model starts after four simulated days. The roof module repeats horizontally on wide screens.
- The Three.js shader adds slight bends, frost and [roughly centimetre-scale ripples](https://iopscience.iop.org/article/10.1088/1367-2630/15/10/103012) for appearance. Light bends on entry and exit using [indices of 1.309 for ice and 1.333 for water](https://courses.physics.ucsd.edu/2007/Fall/physics1c/documents/3.2ReflectionandRefraction.pdf#page=3). Exit points use a local cylinder or sphere approximation. Environment sampling, glints and reflections are approximate. The lamp affects the optics only. Visible drops sample runoff at a slower pace so individual beads can be seen.

The surface rivulets and drop shapes are animated approximations driven by the simulated runoff. The model is intended for exploration. Its coefficients have not been calibrated for a particular building or weather station.

## Build and test

With Node.js installed, run these commands from the repository root. Neither command needs a package install or network access.

```sh
node check.mjs
node build.mjs
```

The checks cover the profile exponent, mass-to-length lookup, a dry roof, water conservation over three 30-day runs and the daily freeze–thaw cycle. The build writes a self-contained `index.html` suitable for static hosting. Rebuild after changing the source.

- [model.js](model.js) contains the physics in SI units and runs independently of Three.js.
- [scene.js](scene.js) and [macro.js](macro.js) drive the scene, camera and controls.
- [ice.vert](ice.vert) constructs the surface and drops. [ice.frag](ice.frag) handles refraction and reflections.
- [Artwork notes](artwork.md) describe the two generated background assets.
- [Third-party notices](THIRD_PARTY_NOTICES.txt) cover the bundled Three.js code and Abril Fatface font.

## Licence

The simulator code is available under the [MIT licence](LICENSE). The bundled dependencies retain their own licences.
