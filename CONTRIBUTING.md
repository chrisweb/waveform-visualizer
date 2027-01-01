# Contributing to waveform-visualizer

## contributing (help / PRs appreciated 😊)

you should first open a ticket and explain what fix or improvement you want to provide on the [github issues page](https://github.com/chrisweb/waveform-visualizer/issues) of this project (remember the github ticket number you will need it for the commit message later on)

go the [github page of this project](https://github.com/chrisweb/waveform-visualizer) and hit the fork button  

follow the instructions in the section ["development: build"](#development-build), but instead of cloning this projects repository, clone your own fork of the project  

`git clone git@github.com:YOUR_USERNAME/waveform-visualizer.git`

when you are done coding, run the linting (`npm run lint`) and the tests (`npm test` and `npm run test-browser`, see ["development: tests"](#development-tests)), then commit your local changes (if your commit is related to a ticket start your commit message with the "#TICKER_NUMBER", this will "link" the commit to the ticket)  

`git commit -m "#TICKER_NUMBER commit message"`

now open your forks github URL in your browser and hit the pull request button

## development: build

install the latest nodejs (if you haven't already) [nodejs](https://nodejs.org)  

install or update to the latest git version [git scm downloads](https://git-scm.com/downloads) (During installation at the step "choosing the default editor used by Git", if like me you are using visual studio code you might want to chose the new option "use visual studio code as Git's default editor") (also if like me you are on windows, at the step "adjusting your PATH environment", ensure the second radio button option is selected "git from the line and also from 3rd-party software" to ensure git is added to the windows PATH, which will allow you to use git with any command line tool like windows powershell for example)  

git clone this repository to get a local copy  

`git clone git@github.com:chrisweb/waveform-visualizer.git`

open your favorite command line tool and go to the root directory of this repository  

update npm to latest version  

`npm install npm@latest -g`

install the dependencies  

`npm i`

to build the distributions, use the following command:  

`npm run build`

Note: the build (the `dist` folder) is part of the repository, when you change the source code, rebuild it and commit it together with your changes

## development: watch

in development you can use watch to have the build getting rebuild every time you edit code / save one of the typescript files  

`npm run watch`

## development: linting

to lint the code (the waveform visualizer, the tests and the examples)  

`npm run lint`

## development: tests

to build the waveform visualizer, type check it and run the unit tests (they run in nodejs, on a real canvas, and fail if the code coverage is below 100%):  

`npm test`

the browser tests use the build of the waveform visualizer in real browsers, using [Playwright](https://playwright.dev), install the browsers once:  

`npx playwright install chromium firefox webkit`

then run the browser tests (in chromium), after a change of the source code run `npm run build` first:  

`npm run test-browser`

to run the browser tests in other browsers, set **PLAYWRIGHT_BROWSERS** to a comma separated list of browsers (chromium, firefox, webkit), for example in a bash shell:  

`PLAYWRIGHT_BROWSERS=chromium,firefox,webkit npm run test-browser`

the demo page (`examples/demo`) gets tested in the same browsers:  

`npm run test-demo`

the simple waveform example has its own test, it builds the example, starts its server and uses the page like a user would:  

`npm run example-install` (only once)  
`npm run test-example`

to run a single test, use its name:  

`npm run test-build` (compiles the unit tests)  
`node --test --test-name-pattern="a peak of 0 paints nothing" ".test-build/test/unit/*.test.js"`

## publishing

The steps to publish a version on npm are in [docs/publishing.md](docs/publishing.md)
