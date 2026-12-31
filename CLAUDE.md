# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`waveform-visualizer` is an npm package without runtime dependencies that draws audio peaks (an array of numbers from 0 to 100) onto an HTML canvas (TypeScript, ESM). It does not compute the peaks (see [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator)) and does not play audio.

## Commands

- `npm run build`: empties `dist/`, then bundles `src/index.ts` into it (ESM, `.d.ts` files, and a source map that contains the source code) with rollup
- `npm run watch`: rebuild on change
- `npm run lint` / `npm run lint-fix`: ESLint over the whole repository (library, tests, examples), warnings fail it
- `npm run typecheck`: type check of `src/`, `test/unit/` and `rollup.config.ts`, without touching `dist/`
- `npm test`: build, type check, unit tests with the coverage gate
- `npm run test-unit`: the unit tests only, without coverage
- `npm run test-browser`: the browser tests, against the current `dist/` (run `npm run build` first after a source change)
- `npm run example-install` (once), then `npm run test-example`: builds the library and the simple waveform example, tests the example's page
- a single unit test: `npm run test-build`, then `node --test --test-name-pattern="a peak of 0 paints nothing" ".test-build/test/unit/*.test.js"`
- a single browser test: `node --test --test-name-pattern="scaled with css" "test/browser/*.test.js"`
- Playwright browsers: `npx playwright install chromium firefox webkit` (once, and after updating `playwright`)

### Updating dependencies

Never use `npm audit fix`, `overrides` or lock-file-only changes. Bump exact versions in `package.json` (no `^`) and run `npm install`. If an advisory remains in an indirect package, report which dependency pulls it in.

A dependency update always includes the example packages (`examples/simple-waveform/client` and `server`), they have their own `package.json` and lockfile.

- TypeScript stays on 6.0.x for now. TypeScript 7 (the native compiler) no longer exports the JS compiler API, which `typescript-eslint` (peer `<6.1.0`) and `@rollup/plugin-typescript` need. The examples use the same version, with `"strict": false` written out (TypeScript 6 turns `strict` on by default, the example code is not strict).
- rollup stays on 4.x until rollup 5 (released 2026-12-17) has settled.
- `c8` 12.0.0 brings 4 moderate `npm audit` findings (`glob` and `minimatch` through `test-exclude`). There is no newer `c8` or `test-exclude` yet, check again at each update.

### Testing

Three layers, all with `node:test`:

- `test/unit/` (TypeScript, Node): the tests get compiled with `tsconfig.test.json` into `.test-build/` (emptied before each compilation) and run with `c8`, which fails below 100% of `src/` (`.c8rc.json`). jsdom provides the canvas element and the events, its 2D context is a real one (`@napi-rs/canvas`), so the tests read painted pixels. `test/unit/helpers.ts` has the helpers: `createWaveform()` (always with the test layout `LAYOUT`), `pixel()`, `peakColumn()`, `setRenderedRect()` (jsdom has no layout, a test sets the position and the displayed size of its canvas), `click()`, `captureWarnings()`.
- `test/browser/` (JavaScript, Playwright): `dist/index.js` in real browsers. No server: `page.route` serves a blank page and the build on the fake origin `http://waveform.test`. The functions passed to `page.evaluate()` run in the page and use the globals of `test/browser/helpers/page-helpers.js` (`testLayout()`, `makeCanvas()`, `pixel()`, `peakColumn()`, declared for ESLint in `eslint.config.mjs`). Chromium by default, set `PLAYWRIGHT_BROWSERS` (comma separated: `chromium`, `firefox`, `webkit`) for others. Counting listeners uses the DevTools protocol and only runs in Chromium. Any page error or `console.error` fails a test.
- `test/example/`: starts the built example server on a free port and uses its page like a user (waveform drawn, play, click on the waveform, stop), in Chromium. The song requests to jamendo.com get answered by the test with a generated WAV, no request leaves the machine. It always stops the server, also when a test fails.

Rules:

- Tests check what a user can observe (pixels, canvas size, callbacks, listeners), never which canvas methods got called: the code will get rewritten, the tests have to stay valid.
- A bug fix comes with a test that fails without the fix: write the test, run it and see it fail, then fix.
- Coverage stays at 100%. Code that no use of the public API can reach gets deleted, not excluded.
- CI (`.github/workflows/ci.yml`): lint, `npm test`, a check that the committed `dist/` matches the source, the browser tests in Chromium, Firefox and WebKit, the example test, on Node 22, 24, 26 (Ubuntu) and 26 (Windows). jsdom needs Node 22.22 or newer.

### Running the example

`examples/simple-waveform` has two separate packages, `client` and `server`, each with its own `package.json` and lockfile. Build the library first (`npm run build`), then `npm run example-install` and `npm run example-build`, then `npm run start` in `server` and open http://127.0.0.1:35000/ (the server reads the `PORT` environment variable). Stop the server when done and check that the port is free.

After a change of the library only, a root build and a page reload are enough. The song is streamed from jamendo.com, so playback needs network access.

## Architecture

Everything is in the `Waveform` class in `src/library/core.ts`, which also holds the public interfaces. `canvas.ts` is only a null-checking wrapper around `getContext('2d')`. `src/index.ts` is the public API: anything users should be able to import has to be re-exported there. Relative imports use the `.js` extension (Node needs it to run the compiled tests, and the published `.d.ts` files need it for `nodenext` users).

Users drive the rendering: there is no animation loop, and setters never repaint. The host app calls `draw(range)` with the playing progress in percent each time its player reports progress, and gets clicks back as a percentage through `waveformClickCallback`.

Behaviors in `core.ts` to know about:

- `draw()` converts the range to a number of peaks (`NaN` counts as 0) and returns early if neither that number nor the layout options changed since the last drawing. The layout options get compared with a copy of the ones of the last drawing (`_latestLayoutOptions`), so setting the same values again does not repaint. `setWaveData()` and `setCanvasElement()` reset the check, `draw(range, true)` skips it.
- `setWaveData()` without data (`null`, `undefined`) is the same as an empty array: `draw()` warns. `setCanvasElement()` without an element throws.
- `draw()` sets the canvas width and height on every repaint, which also resets the 2D context state. The width is derived from the number of peaks, the peak width and the space width; there is no width option, and the canvas is not adapted to the device pixel ratio.
- A peak is a vertical line: its position is the middle of the peak (`index * (peak width + space width) + peak width / 2`), the line width is the peak width.
- The click position is the offset inside `getBoundingClientRect()` divided by its width (the displayed width, not `canvas.width`), limited to 0 to 100. Borders and padding on the canvas element are part of that rectangle.
- Every instance has its own copy of the static default layout (`Waveform.layoutOptions`).
- The click listener is kept in `_boundCanvasElementClick`, so it can be removed (by `destroy()` and when the canvas element gets replaced).

### Example import paths

The example client is compiled with plain `tsc`, without a bundler, so its relative imports are used as is by the browser. `../../../../../dist/index.js` and `../../node_modules/web-audio-api-player/dist/index.js` must resolve both on disk (for the types) and as URLs, where the extra `../` stop at the root and hit the `/dist` and `/node_modules/...` static routes in `server.ts`. When moving files or changing those routes, keep both sides in sync.

## Conventions

- `dist/` is committed: rebuild it and include it when the source changes (CI fails when it does not match). The `build/` folders of the example client and server are ignored.
- ESLint enforces single quotes, no semicolons, and interface names starting with `I` (`IWaveCoreOptions`). Internal members are `protected` with a `_` prefix.
- The README is the API documentation: update its options and methods sections when the public API changes, and its development sections when the scripts change.

## Releases

Every release follows these steps:

1. Make sure there is a ticket (a GitHub issue) that explains everything that is in the release, like #14.
2. Work on a ticket branch, never directly on `main`. Branch names are descriptive snake_case (`tooling_tests_and_bug_fixes`), commit messages start with the ticket number (`#14 add tests`).
3. Merge into `main` only when everything is fully tested, for a stable release. For a beta release, merge into the `beta` branch.
4. The user publishes the releases on npm manually: never run `npm publish`, not as a dry run either. The full list of commands is in the README ("note to self: publish package on npmjs.com"): prepare everything up to its step 5 (version, branch, checks, `npm pack --dry-run`), then hand the remaining steps to the user. A beta version has to be published with `npm publish --tag beta`, without the tag it becomes the `latest` version.
5. After the user confirmed the release is on npm (`npm view waveform-visualizer dist-tags`), publish a release note on GitHub with its releases tool (`gh release create`, a beta with `--prerelease --target beta`). The git tags have no `v` prefix (`5.0.0-beta.0`), the release titles do (`v5.0.0-beta.0`).
6. When the stable release is done, mark the ticket as resolved, with a reference to the PR (closes PR #XY).

In the PR description, refer to the ticket with `refs #N`, not `closes #N`: GitHub closes a ticket as soon as a PR with `closes #N` gets merged into `main`, which is before the release is done.

Plans and design documents (brainstorming specs, implementation plans) go into `plans/`, which is git-ignored: they stay local and never get committed. Use it instead of the default locations of planning skills (like `docs/superpowers/`).

The known users of the library are chris.lu (`components/neonRoad/player/WaveformCanvas.tsx`) and holoarcade (`components/base/waveform-display.tsx`), both by the maintainer: a beta gets tested in both before a stable release.
