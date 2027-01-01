# note to self: publish package on npmjs.com

a beta version (for example 5.0.0-beta.0) gets published from the `beta` branch with the beta tag, a stable version from the `main` branch without a tag  

!!! a beta that gets published without `--tag beta` becomes the version that `npm i waveform-visualizer` installs (see ["if something went wrong"](#if-something-went-wrong) to repair it)  

## 1. the version

the version in the package.json has to be the new one, to change it (this also updates the package-lock.json), on the ticket branch, before it gets merged:  

`npm version 5.0.0-beta.1 --no-git-tag-version`

for the first stable version after a beta, let the demo page show the stable one: the branch in `.github/workflows/demo.yml` becomes `main` (also in the repository settings, environments, github-pages), and the install command in `examples/demo/index.html` loses its `@beta`  

## 2. the right branch, up to date and clean

```shell
git switch beta
git pull
git status
```

`git status` has to tell that there is nothing to commit, for a stable version use `main` instead of `beta`  

## 3. check that the version is new

the first command prints the version that is about to get published, the second one the versions and tags that are already on npmjs, the new version must not be in that list:  

```shell
npm pkg get version
npm view waveform-visualizer versions dist-tags
```

## 4. the checks

the github actions workflow has run them for the last commit of the branch, check that it is green:  

`gh run list --branch beta --limit 1`

to run them locally (see ["development: tests"](../CONTRIBUTING.md#development-tests) for the browsers and the example):  

```shell
npm ci
npm run lint
npm test
git status --short dist
npm run test-browser
npm run test-demo
npm run test-example
```

`git status --short dist` has to print nothing: `npm test` rebuilds the `dist` folder, which is what gets published, it has to be the build that is committed  

## 5. what gets published

list the files of the package without publishing anything, it should only be the `dist` folder, the package.json, the README.md and the LICENSE:  

`npm pack --dry-run`

## 6. login

check who is logged in, and login if nobody is:  

```shell
npm whoami
npm login
```

## 7. dry run

does everything a publish does, except sending the package to npmjs, check the name, the version and the tag in its output:  

`npm publish --dry-run --tag beta`

## 8. publish

a beta version:  

`npm publish --tag beta`

a stable version:  

`npm publish`

if two-factor authentication is on, npm asks for a one-time password (or opens the browser)  

## 9. check the result

`npm view waveform-visualizer dist-tags`

after a beta `beta` has to be the new version and `latest` still the last stable version, after a stable version `latest` has to be the new version  

then install it in another project, to see that the package works:  

`npm i waveform-visualizer@beta` (or the exact version: `npm i waveform-visualizer@5.0.0-beta.0`)

## 10. release note on github

create the release note on the [github releases page](https://github.com/chrisweb/waveform-visualizer/releases) (this also creates the git tag, the tags have no "v" in front, the titles do), for a beta version:  

`gh release create 5.0.0-beta.0 --target beta --prerelease --title v5.0.0-beta.0 --notes-file notes.md`

for a stable version:  

`gh release create 5.0.0 --target main --title v5.0.0 --notes-file notes.md`

## if something went wrong

a beta got published without `--tag beta`: point `latest` back to the last stable version, and `beta` to the beta  

```shell
npm dist-tag add waveform-visualizer@4.2.0 latest
npm dist-tag add waveform-visualizer@5.0.0-beta.0 beta
```

a version is broken: a published version can not be changed, publish a fixed version with a new version number and mark the broken one, people who install it get the message  

`npm deprecate waveform-visualizer@5.0.0-beta.0 "broken, use 5.0.0-beta.1"`
