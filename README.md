# Goldberg’s Toy Factory · Night Shift

Hotel Rivet needs a tin butler whose knees can support a tea tray. The Municipal Bath Club needs a duck that floats. Work the press, pass inspection, and ship all three clockwork toys before you find out why the Backyard Space Agency has only one ceiling tile left. [Play Night Shift](https://bkotrys.github.io/advent-of-slop-06-goldbergs-toy-factory/).

## Working a shift

1. Pick an illustrated work order. The Bathysphere Duck needs **45–65 PSI**, the Tin Butler **62–76 PSI**, and the Pocket Moonshot **77–87 PSI**.
2. Set the rail and release the marble. Watch it trip the dominoes and engage the flywheel. The spiral gives you a gentler boiler charge. The bypass charges faster and adds 15 points to a successful strike.
3. Charge the boiler, then strike when the gauge enters the green band. You can also turn or tap the hand crank to build pressure. **Space** operates the main control and **P** pauses the motor.
4. Read the inspection receipt. A passing toy earns 60–100 points before the route bonus, with the highest score at the middle of its pressure window. A miss produces a visibly misshapen toy and a note from the inspector. The order book keeps your best result for each design.

Choose a station camera for a close-up, or drag the factory floor to orbit the machine. Workshop settings let you change the enamel finish, adjust motor speed, and test the finished toy.

## How it was made

Codex used GPT-6.2-Astra with ten subagents on the original factory. They built the marble feeder, flywheel, stamping press, toy, workbench, controls, sounds, inspection tickets, and schematic, and play-tested the production line. Night Shift adds two routes, pressure-sensitive stamping, three toy designs, and a scored order book.

At the Night Shift documentation checkpoint, the available text-model usage records for the coordinator and ten subagents totaled 58,505,511 tokens, including 57,450,496 cached input tokens. Image-generation tokens are excluded from that count.

## Sources

- The moving factory and its toys are original 3D meshes rendered with Three.js. The same machine timeline drives an animated 2D schematic on devices without WebGL2. [Three.js](https://threejs.org/) · [3D scene](./src/scene.ts) · [Schematic](./src/schematic.ts)
- OpenAI image generation produced the workshop backdrop and the three product portraits printed on the tickets. The game serves all four locally as WebP files. [Workshop](./src/art/night-workshop.webp) · [Duck](./src/art/duck.webp) · [Butler](./src/art/robot.webp) · [Rocket](./src/art/rocket.webp)
- The browser synthesizes the machine sounds and toy noises with Web Audio. [Sound implementation](./src/audio.ts) · [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- Four locally bundled typefaces supply the lettering. [Bricolage Grotesque](https://fontsource.org/fonts/bricolage-grotesque) · [Barlow Condensed](https://fontsource.org/fonts/barlow-condensed) · [DM Sans](https://fontsource.org/fonts/dm-sans) · [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono)
- The Advent badge and GitHub Pages workflow come from the Advent of AI Slop template. The share image is a 1200 × 630 screenshot of the site. [Template](https://github.com/QuesmaOrg/advent-of-slop-template) · [Share image](./public/preview.png)

<details>
<summary>Image-generation prompts</summary>

The built-in OpenAI image generator produced the backdrop and a single catalog sheet. The sheet was cropped into the three portraits linked above.

**Workshop**

Cinematic photorealistic background plate for a playable Three.js tabletop automaton set in a slightly eccentric British mechanical toy factory, night shift, 1936. Panoramic 2.5:1 landscape composition. A REAL photographic set, macro cinema lens just above the long side of a large, old dark walnut toy maker's workbench, looking from slightly above with a gentle downward view. The EMPTY scratched and waxed wooden benchtop spans the entire width of the BOTTOM 40 percent of the frame, unobstructed central flat stage for placing a physical model later, clear space extending across center, NO machine or product on it. Farther back a detailed moody lived-in workshop: warm pools of incandescent tungsten light from green antique enamel pendant lamps with cream interiors at upper right and far left, floor-to-ceiling dark timber drawers with label pulls, shadowy worn brick, an old steel factory loft window with subtle cobalt blue night light on the left, dusty glass, deep dark petrol/olive paint, coils and hand tools hanging in distant background. Soft-focus background details with classic lens bokeh, an amber atmospheric light shaft through dust. A few screws and thin coiled wire allowed only at extreme edge of the tabletop. Rich midtone contrast, Rembrandt lighting, real physical materials, intimate mysterious handcrafted stop-motion film workshop mood. Center is dark, quiet, defocused from top through middle so the brightly lit miniature can be composited over it. No models, no table legs across foreground, no ducks, toys, workers, machines in front, no typography, logos or lettering.

**Toy catalog**

Panoramic triptych of three square photographic catalog plates for an eccentric circa-1936 British clockwork toy company. Image exactly approximately 3:1 wide. Render THREE distinct toys SIDE BY SIDE, one centered in each equal third, with generous identical margins, no edges or gutters between thirds. All on identical warm pale oatmeal seamless studio surfaces. Left third: a gorgeous collectible golden yellow tin bath duck, little stamped side wing, black glass eye, warm orange bill, a small brass winding key (recognizable as a rubber-duck-shaped clockwork toy); center third: a charming vintage petrol-teal tin wind-up robot standing up, boxy torso, round eyes, tan face, small boots, chest gauge and small brass winding key; right third: a real retro slender cream-enamel toy moon rocket upright on three scarlet curved fins, circular porthole, tapered nose, rivet seams. Angle each hero toy three-quarter facing camera. Authentic slightly dented sheet-metal finish, tiny scratches at edges, brass rivets, stamps, fine detailed shaded metal and reflections, tactile scale, rich colors, dark contact shadows. Beautifully art directed oblique flash photography with soft falloff, off-white cream-yellow paper background. All three FULLY visible in their own square. No lettering, numbers, type, people, poster border, other toys or interface.

</details>

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm build` to type-check and build the static site. GitHub Actions publishes each push to `main`.
