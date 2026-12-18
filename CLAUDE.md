# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`waveform-visualizer` is a zero-runtime-dependency npm package that draws audio peaks data (an array of 0-100 numbers) onto an HTML canvas. It does not generate the peaks (see [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator)) and does not play audio.

## Commands

- `npm run build`: bundle `src/index.ts` into `dist/` (ESM, sourcemap and `.d.ts` files) with rollup
- `npm run lint` / `npm run lint-fix`: lint the library and the examples from the root; the examples have no lint setup of their own

There is no test suite. The README mentions `npm run watch`, but the root `package.json` has no such script (only the example client and server do).

The lint script's `client/src**/*` glob only matches the top level of `src`, so `examples/simple-waveform/client/src/library/*.ts` is not linted. Pass those paths to `npx eslint` directly when changing them (`player.ts` already has `no-unused-vars` errors).

### Running the example

The example is the way to check a change visually. The client and the server are separate npm packages, each with its own `npm i`:

1. `npm run build` in the root (the client imports the root `dist/`, not `src/` or the npm package)
2. `npm run build` in `examples/simple-waveform/client`
3. `npm run build`, then `npm run start` in `examples/simple-waveform/server`
4. open `http://127.0.0.1:35000/` (the `PORT` environment variable overrides the port)

After a change to the library only, step 1 and a page reload are enough. The song is streamed from jamendo.com, so playback needs network access.

## Architecture

Everything is in the `Waveform` class in `src/library/core.ts`, which also holds the public interfaces. `canvas.ts` is only a null-checking wrapper around `getContext('2d')`. `src/index.ts` is the public API: anything consumers should be able to import has to be re-exported there.

Consumers drive the rendering: there is no animation loop, and setters never repaint. The host app calls `draw(range)` with the playing progress in percent each time its player reports progress, and gets clicks back as a percentage through `waveformClickCallback`.

Behaviors in `core.ts` that are easy to trip over:

- `draw()` converts the range to a number of peaks and returns early if that number is unchanged. `setWaveData()` resets this check but `setLayoutOptions()` does not, so a layout change at the same position needs `draw(range, true)`.
- `draw()` sets the canvas width and height on every repaint, which also resets the 2D context state. The width is derived from the peaks count, the peak width and the space width; there is no width option.
- `_waveLayoutOptions` points to the static `Waveform.layoutOptions` object and `setLayoutOptions()` mutates it with `Object.assign`, so layout options leak between instances and overwrite the defaults.
- `_removeClickWaveListener()` passes a new `.bind(this)` function to `removeEventListener`, so `destroy()` does not actually remove the listener. Each `setCanvasElement()` call adds another one.
- The click percentage divides a CSS pixel offset by `canvas.width`, so it is wrong if the canvas is scaled with CSS.

### Example import paths

The example client is compiled with plain `tsc`, without a bundler, so its relative imports are used as is by the browser. `../../../../../dist/index.js` and `../../node_modules/web-audio-api-player/dist/index.js` must resolve both on disk (for the types) and as URLs, where the extra `../` stop at the root and hit the `/dist` and `/node_modules/...` static routes in `server.ts`. When moving files or changing those routes, keep both sides in sync.

## Conventions

- `dist/` is committed: rebuild it and include it when the source changes. The `build/` folders of the example client and server are ignored.
- ESLint enforces single quotes, no semicolons, and interface names starting with `I` (`IWaveCoreOptions`).
- Public methods and layout options are documented by hand in `README.md`; update it when the API changes.
- Commits related to a GitHub issue start with the issue number: `#123 commit message`.
- Publishing to npm is manual (`npm publish`); bump the version in `package.json` first.
