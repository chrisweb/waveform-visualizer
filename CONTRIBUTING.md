# Contributing to waveform-visualizer

## contributing (help / PRs appreciated 😊)

please first open a ticket on the [github issues page](https://github.com/chrisweb/waveform-visualizer/issues) of this project and explain what fix or improvement you want to provide (remember the github ticket number, you will need it for the commit message later on). For a bug, add the options and some of the peaks you used, and the browser you saw it in

go to the [github page of this project](https://github.com/chrisweb/waveform-visualizer) and hit the fork button, then clone your fork:

```shell
git clone https://github.com/YOUR_GITHUB_USER/waveform-visualizer.git
```

the work on the next version happens in the `beta` branch, start your changes from there:

```shell
git checkout beta
```

when you are done coding, build, run the tests and the linting (see below), then commit your changes (if your commit is related to a ticket, start your commit message with "#TICKET_NUMBER", this will "link" the commit to the ticket)

```shell
git commit -m "#TICKET_NUMBER commit message"
```

now open the github page of your fork and hit the pull request button, the pull request goes into the `beta` branch (`main` only gets the stable releases). The CI runs the lint and all the tests of your pull request

## the goal of this project

this library draws a list of peaks on a canvas, and tells the page where somebody clicked. It does not play audio (see [web-audio-api-player](https://github.com/chrisweb/web-audio-api-player)) and does not compute the peaks (see [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator))

* it has no runtime dependencies, and it should stay that way
* new features are off by default, an update should not change how the waveforms of existing projects look
* it has to work in older browsers, for example Safari on iOS 16: its canvas can not read every color that its css can
* the [README](README.md) is the documentation, if you add or change an option or a method, then update its tables

## development: setup

install a current version of [Node.js](https://nodejs.org), the CI tests Node.js 22, 24 and 26 (the tests need at least 22.22)

install the dependencies:

```shell
npm ci
```

## development: build

```shell
npm run build
```

the build (the `dist` folder) is part of the repository: when you change the source code (`src/`), rebuild it and commit it together with your changes, the CI checks that `dist` matches the source

to rebuild it every time you save a file:

```shell
npm run watch
```

## development: linting

```shell
npm run lint
```

it checks the source, the tests and the examples, warnings fail it too (`npm run lint-fix` fixes what it can)

## development: tests

```shell
npm test
```

it builds the library, checks the types, and runs the unit tests (in Node.js, on a real canvas) with the coverage, which has to be 100%

* a bug fix comes with a test that fails without the fix
* the tests check what a user can see (pixels, sizes, callbacks), not which canvas methods got called

to run a single unit test, use its name:

```shell
npm run test-build
node --test --test-name-pattern="a peak of 0 paints nothing" ".test-build/test/unit/*.test.js"
```

### the browser tests

they use the build in real browsers, with [Playwright](https://playwright.dev), install the browsers once:

```shell
npx playwright install chromium firefox webkit
```

then run the tests, after a change of the source code run `npm run build` first:

```shell
npm run test-browser
```

this uses Chromium, for other browsers set `PLAYWRIGHT_BROWSERS` to a comma separated list, for example in a bash shell:

```shell
PLAYWRIGHT_BROWSERS=chromium,firefox,webkit npm run test-browser
```

### the demo page

the demo page (`examples/demo`, published on [GitHub Pages](https://chrisweb.github.io/waveform-visualizer/)) has its own tests, they use the same browsers:

```shell
npm run test-demo
```

the page has to work on iOS 16: no CSS nesting, no `color-mix()` and no `light-dark()` in its stylesheet

### the example

the [simple waveform example](examples/simple-waveform/README.md) is a small server and a page with a player, install its dependencies once, then build and test it:

```shell
npm run example-install
npm run test-example
```

## publishing

the steps to publish a version on npm are in [docs/publishing.md](docs/publishing.md)
