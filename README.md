# Goldberg’s Toy Factory

One red marble tips five dominoes, a flywheel drives a double-stamping press, and a conveyor delivers a rubber duck for inspection. Each completed cycle earns a numbered quality-control ticket. [Operate the factory](https://bkotrys.github.io/advent-of-slop-06-goldbergs-toy-factory/).

## Operating the machine

- Choose a duck color. Tap the feeder or **Run machine** for a 12-second cycle at normal speed. The motor also runs at half or double speed.
- To operate it by hand, drag the crank in a circle. Each turn advances two seconds. A tap, click, Space, or Enter on the crank advances one second. **Run motor** takes over where you leave off.
- Drag the model to orbit it, or focus it and use the arrow keys. Select a station for a close-up. Tap the finished duck or **Squeak test** to hear the inspector’s evidence.
- Pause or reset at any point. Completed ducks count once, and the total stays in the current browser. Devices without WebGL2 get an animated engineering schematic with the same production controls.

## How it was made

Codex used GPT-6.2-Astra with ten subagents. They modeled the feeder, drive, press, duck and workbench, built the hand crank, synthesized the sound effects, drew the controls and schematic, wrote the inspection tickets, and tested the finished machine. The animated parts share a single timeline so the motor and crank can drive the same mechanism.

Through local play-testing and the final share-image capture, the coordinator and ten subagents recorded 34,086,569 tokens, including 33,619,200 cached input tokens and 76,882 output tokens.

## Sources

- The publishing workflow and Advent badge come from the [Advent of AI Slop template](https://github.com/QuesmaOrg/advent-of-slop-template).
- The 3D model uses original procedural geometry, textures and animation rendered with [Three.js](https://threejs.org/). The [share image](./public/preview.png) is a 1200 × 630 screenshot of the running site.
- The clicks, clacks, stamps and rubber squeaks are synthesized locally with the [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API).
- Locally bundled fonts are [Barlow Condensed](https://fontsource.org/fonts/barlow-condensed), [DM Sans](https://fontsource.org/fonts/dm-sans), and [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono).

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm build` to type-check and build the static site. GitHub Actions publishes each push to `main`.
