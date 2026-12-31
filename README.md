# Cybernetic Meadow

A construction and ecology game in the browser. You build a meadow on a gridded, poisoned quarry floor by placing machines, plants and secreted structures. Machines start **Royal**: they run fixed programs and lay a grid over the ground. Surrounded by plants, they learn and become **Nomadic**: they adjust to the ground and open it up again. The **Survey** keeps dropping beacons that pull machines back to Royal. You climb an 8-rung **complexity scale** by building richer links between soil, plants, animals, machines and architecture.

Premise: Richard Brautigan's 1967 poem "All Watched Over by Machines of Loving Grace" (referenced and paraphrased, never quoted), crossed with the secreted, hairy architecture of François Roche / R&Sie(n). The optional layer draws on Deleuze & Guattari, Simondon, Ashby, Bateson, Wiener, Morin, Lovelock & Margulis (Gaia), and poets from Virgil to John Clare. You never need it to play.

**[▶ Play](https://bamicallef35-netizen.github.io/cybernetic-meadow/)**: it runs in the browser, with nothing to install.

## Run locally

No build step. Any static server works:

```bash
python3 -m http.server 4361
```

Then open `http://localhost:4361`.

## What's in it

- **Core loop:** place machines, plants and secretions on a hex quarry (radius 4, growing to 12). Grazers harvest biomass, Secretors turn biomass into resin, Sensors turn living tiles into Signal (spent on research).
- **Fields per tile:** moisture, fertility, toxicity, gridding (striation), shade, noise, tended. These fields are simulated with evaporation, rain, diffusion, gutters and ponds.
- **Royal → nomadic machines:** learning against capture. Players can make a machine Royal again for output. The Survey drops beacons; you take them over and they become Nomad Relays. Pressure escalates as you take them, and the variety contest follows Ashby's requisite variety.
- **Ecology:** 8 plants (with succession, frost, spread and pollination) and 7 animals (bees, moths, hares, frogs, wrens, a fox, deer). Each animal has a habitat checklist, and foxes hunt hares.
- **Gaia:** living cover and variety soften heatwaves and frost and recycle rain. The Living Climate research (Daisyworld) doubles the effect.
- **Homeostat:** four essential variables (Water, Energy, Soil, Quiet). **Mutuality** is a geometric mean of cover, diversity, learned machines, open ground and stability.
- **Complexity scale:** 8 rungs, 3 environmental conditions each. Each new rung opens research tiers and reclaims land.
- **Research:** 31 protocols in three branches. Nodes have plain names, with the source thinker in small print.
- **Architecture:** Hairy Pavilion, Humid Greenhouse, Reading Room, The Commons, Fog Hall.
- **Seasons and goals:** 4 seasons × 6 days, weather (rain, fog, storm, heatwave, frost, snow) with forecasts, 12 seasonal objectives, and 5 endings plus endless play.
- **Pedagogy:** 49 optional field notes (gardening, biology, energy & heat, architecture, systems, poetry). Each unlocks when its mechanic first happens; many have a quick check worth Signal.
- **Poetry:** the meadow drops words. The Notebook composer scores poems for alliteration, anaphora, rhyme, parallel lines, repetition, haiku form and mixed voices. The meadow also writes its own stanza each season.
- **Clarity:**
  - 15-step onboarding.
  - A "Next step" advisor.
  - Placement previews and suitability tinting for plants.
  - Field overlays.
  - A Field Guide.
- **Audio:** fully synthesised. Wind, rain, machine hum, birds, frogs, crickets, a generative score in the season's chords, and effects.
- **Persistence and settings:** autosave plus 3 save slots in localStorage. Settings cover volumes, graphics quality (with automatic fallback), interface size, reduce motion, tips and autosave.

## Files

- `js/data.js`: all game data: items, fauna, research, objectives, complexity rungs, field notes, word lexicon.
- `js/sim.js`: the simulation. DOM-free, so it runs headless in Node for balance tests.
- `js/render.js`: three.js scene: terrain, instanced plants, procedural machines and hairy secretions, fauna, weather, effects.
- `js/ui.js`: HUD, build bar, inspector, tutorial, advisor, menus, research tree, Field Guide, Notebook.
- `js/poetry.js`: poem analysis.
- `js/audio.js`: WebAudio synthesis.
- `js/main.js`: boot, loop, saves, settings, title-screen showcase.
