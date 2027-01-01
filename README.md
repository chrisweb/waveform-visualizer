[![waveform-visualizer npm version](https://img.shields.io/npm/v/waveform-visualizer.svg?style=flat)](https://www.npmjs.com/package/waveform-visualizer)
[![waveform-visualizer minified and gzipped size](https://img.shields.io/bundlejs/size/waveform-visualizer?style=flat)](https://bundlejs.com/?q=waveform-visualizer)
[![waveform-visualizer license](https://img.shields.io/github/license/chrisweb/waveform-visualizer)](https://github.com/chrisweb/waveform-visualizer/blob/main/LICENSE)

# waveform-visualizer

Draws the waveform of a song on a canvas, shows how much of it got played, and lets people click or drag to another position.

![a waveform, the part that got played has another color](./docs/images/waveform.png)

**[Try every option on the demo page](https://chrisweb.github.io/waveform-visualizer/)**, it also shows you the code for your settings.

* **Fits your page:** as many peaks as there is room for, [sharp on every screen](#size)
* **Seeking:** with a click, by [dragging, with the keyboard and with a screen reader](#seeking)
* **Your colors:** css variables, `currentColor`, gradients, and it [follows a light and dark theme](#colors-of-the-page)
* **[Stereo](#stereo):** the left channel on top, the right channel below
* **Small:** no dependencies, TypeScript types included
* **Works with any player:** you tell it the progress, it tells you where somebody clicked

It does not play audio and does not analyze it: it draws a list of numbers, the peaks. See [where the peaks come from](#where-the-peaks-come-from).

## Installation

```shell
npm i waveform-visualizer
```

The package is an ES module. To test the next version, when there is a beta on the [releases page](https://github.com/chrisweb/waveform-visualizer/releases), install `waveform-visualizer@beta`.

## Quick start

A canvas, and something that plays the song, here an audio element:

```html
<div>
    <canvas id="waveform"></canvas>
</div>

<audio id="player" src="song.mp3" controls></audio>
```

```js
import { Waveform } from 'waveform-visualizer'

const player = document.getElementById('player')

const waveform = new Waveform({
    canvasElement: document.getElementById('waveform'),
    // the peaks of the song, numbers from 0 to 100
    data: [22, 32, 25, 27, 58, 66, 71, 64, 80, 77, 93, 68, 42, 35, 20, 8],
    layout: {
        fitContainer: true,
        sharp: true,
    },
    dragToSeek: true,
    // somebody clicked or dragged: tell the player to go there
    waveformClickCallback: (positionInPercent) => {
        player.currentTime = (player.duration || 0) * positionInPercent / 100
    },
})

// the player moved on: draw the progress, in percent
const showProgress = () => {
    waveform.draw(player.currentTime / player.duration * 100)
}

player.addEventListener('timeupdate', showProgress)
player.addEventListener('seeked', showProgress)

// nothing gets drawn before the first call
waveform.draw()
```

For the next song, replace the peaks and draw again:

```js
waveform.setWaveData(peaksOfTheNextSong)
waveform.draw()
```

## Where the peaks come from

My [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator) computes them from an audio file, in Node.js or on the command line:

```shell
npx waveform-data-generator song.mp3 --decoder builtin --peaks 1000
```

Do this once per song, for example when it gets uploaded, and store the list. Any other list of numbers from 0 to 100 works too.

## React

```tsx
import { useEffect, useRef } from 'react'
import { Waveform, type IWaveData } from 'waveform-visualizer'

interface IProps {
    peaks: IWaveData
    progressInPercent: number
    onSeek: (positionInPercent: number) => void
}

export const WaveformCanvas = ({ peaks, progressInPercent, onSeek }: IProps) => {

    const canvasRef = useRef<HTMLCanvasElement>(null)
    const waveformRef = useRef<Waveform | null>(null)

    useEffect(() => {

        if (canvasRef.current === null) {
            return
        }

        const waveform = new Waveform({
            canvasElement: canvasRef.current,
            layout: { fitContainer: true, sharp: true },
            dragToSeek: true,
        })

        waveformRef.current = waveform

        // removes all the listeners when the component gets unmounted
        return () => {
            waveform.destroy()
            waveformRef.current = null
        }

    }, [])

    useEffect(() => {
        waveformRef.current?.setWaveformClickCallback(onSeek)
    }, [onSeek])

    useEffect(() => {
        waveformRef.current?.setWaveData(peaks)
    }, [peaks])

    useEffect(() => {
        waveformRef.current?.draw(progressInPercent)
    }, [peaks, progressInPercent])

    return (
        <div>
            <canvas ref={canvasRef} />
        </div>
    )

}
```

## Core options

The options of `new Waveform({ ... })`. All of them are optional and have a [method](#methods) to set them later.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `canvasElement` | `HTMLCanvasElement` | | the canvas to draw on |
| `data` | `number[]` or `number[][]` | | the peaks, numbers from 0 to 100, or two lists of them for [stereo](#stereo) |
| `layout` | `IWaveLayoutOptions` | | the [layout options](#layout-options) |
| `waveformClickCallback` | `(positionInPercent: number) => void` | | gets called when somebody clicks on the waveform, with the position from 0 to 100 |
| `dragToSeek` | `boolean` | `false` | lets people drag the position, see [seeking](#seeking) |
| `slider` | `IWaveSliderOptions` or `null` | `null` | makes the canvas a slider for the keyboard and for screen readers, see [seeking](#seeking) |

Note: borders and padding of the canvas element count as part of its width when somebody clicks. If you need some, put them on a parent element.

## Layout options

| Option | Type | Default | |
| --- | --- | --- | --- |
| `waveHeightInPixel` | `number` | `100` | the height of the waveform |
| `waveTopPercentage` | `number` | `50` | how much of the height is above the line, see [below](#above-and-below-the-line) |
| `peakWidthInPixel` | `number` | `2` | the width of a peak |
| `spaceWidthInPixel` | `number` | `1` | the space between two peaks |
| `fitContainer` | `boolean` | `false` | as many peaks as fit into the parent element, see [size](#size) |
| `sharp` | `boolean` | `false` | draws in the pixels of the screen, see [size](#size) |
| `waveBackgroundFillStyle` | fill style | `'transparent'` | the background |
| `peakTopFillStyle` | fill style | `'#f222ff'` | the peaks above the line |
| `peakBottomFillStyle` | fill style | `'#ff2975'` | the peaks below the line |
| `peakTopProgressFillStyle` | fill style | `'#ffd319'` | the peaks above the line that got played |
| `peakBottomProgressFillStyle` | fill style | `'#ff901f'` | the peaks below the line that got played |
| `peakOpacityPercentage` | `number` | `100` | the opacity of the peaks that did not get played yet, 50 makes them half transparent |

A **fill style** is any [css color](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value), also the [colors of your page](#colors-of-the-page), a [canvas gradient](https://developer.mozilla.org/en-US/docs/Web/API/CanvasGradient) or a [canvas pattern](https://developer.mozilla.org/en-US/docs/Web/API/CanvasPattern). The client code of the [simple waveform example](/examples/simple-waveform/README.md) uses gradients.

### Above and below the line

| `waveTopPercentage` | |
| --- | --- |
| `100` | ![only peaks above the line](./docs/images/waveform_example_100.png) |
| `70` | ![the peaks above the line are bigger than the ones below](./docs/images/waveform_example_70.png) |
| `50` | ![the peaks below the line mirror the ones above](./docs/images/waveform_example_50.png) |
| `0` | ![only peaks below the line](./docs/images/waveform_example_0.png) |

## Size

There is no option for the width. By default the waveform draws all the peaks, so its width depends on your data:

`width = (amount of peaks * peak width) + ((amount of peaks - 1) * space width)`

With two options it adapts to the page instead:

```js
waveform.setLayoutOptions({
    fitContainer: true,
    sharp: true,
})

waveform.draw(progressInPercent)
```

**`fitContainer`** draws as many peaks as fit into the parent element of the canvas, each one is as high as the loudest of the peaks it stands for. The waveform repaints itself when the parent element gets another width, and when it was hidden and shows up.

* Pass enough peaks for the widest place, a few hundred to a thousand. If there are not enough they get repeated.
* The parent element needs a width of its own (like a normal `div`), not one that depends on its content.
* In a flex row or a grid give the parent element `min-width: 0` (or use `minmax(0, 1fr)` for the grid column). Otherwise the browser never makes it smaller than the waveform that is already in it.

**`sharp`** draws in the pixels of the screen. Without it a waveform is a bit blurred on a high density screen (most phones and many laptops). The waveform repaints itself when the page gets zoomed or moves to another screen.

Note: with one of these options the canvas gets its displayed size as inline `width` and `height` style. A size for the canvas in your css (like `width: 100%`) has no effect any more, remove it.

## Colors of the page

The fill styles can use the colors of your page: `currentColor` (the text color of the canvas), css variables like `var(--accent)`, and css functions like `light-dark()` or `color-mix()`.

For example a waveform in the text color, paler where it did not get played yet:

```js
waveform.setLayoutOptions({
    peakTopFillStyle: 'currentColor',
    peakBottomFillStyle: 'currentColor',
    peakTopProgressFillStyle: 'currentColor',
    peakBottomProgressFillStyle: 'currentColor',
    peakOpacityPercentage: 50,
})
```

The waveform repaints itself when the theme changes: when an attribute (like the class) of the `html` or `body` element changes, and when the system switches between light and dark. If your theme is a class on another element, call `draw(progressInPercent, true)` after you changed it.

Note: a canvas can not read most of these colors (or only in new browsers), that is why the waveform lets css work them out first. A color that the css of a browser does not know either (for example `color-mix()` in Safari before version 16.2), or a css variable that does not exist, is replaced by the default color of that option, with a warning in the console. To be safe in older browsers use `peakOpacityPercentage` instead of `color-mix()`.

## Seeking

A click on the waveform calls the `waveformClickCallback` with the position in percent. Two options add more ways to seek, they use the same callback:

```js
const waveform = new Waveform({
    canvasElement: canvasElement,
    data: peaks,
    waveformClickCallback: (positionInPercent) => {
        // the duration is NaN until the player knows it
        player.currentTime = (player.duration || 0) * positionInPercent / 100
    },
    dragToSeek: true,
    slider: {
        label: 'Position in the song',
        valueText: (positionInPercent) => {
            return Math.round((player.duration || 0) * positionInPercent / 100) + ' seconds'
        },
    },
})
```

**`dragToSeek`** lets people drag the position with the mouse or a finger. The waveform follows the pointer, the callback gets called once, when the pointer is released. Calls of `draw()` during a drag do not disturb it. The escape key goes back to the position of the player. A vertical swipe on the waveform still scrolls the page, a horizontal one always drags (a waveform that is wider than the element around it can not be swiped sideways any more).

**`slider`** makes the canvas a slider that has the focus like a form element: the arrow keys move the position by one step, page up and page down by two steps, home and end go to the start and the end. Screen readers announce it with these options:

| Slider option | Type | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | what the slider is called, in the language of your page |
| `stepInPercent` | `number` | `5` | how far an arrow key moves the position |
| `valueText` | `(positionInPercent: number) => string` | | what a screen reader says instead of the percentage |

Note: after the callback got called the waveform stays at the new position until the next `draw()`. If your player needs a moment to get there, call `draw()` again when it arrived (for example in its `seeked` event), otherwise the waveform jumps back to the old position in between.

Note: if your page already has a slider for the position (like the one of an `audio` element with controls), leave the `slider` option off and add `aria-hidden="true"` to the canvas, one slider is enough for a screen reader.

## Stereo

If you pass two lists of peaks, the first one (left channel) is drawn above the line and the second one (right channel) below:

```js
waveform.setWaveData([
    [10, 45, 80, 62],
    [12, 40, 95, 58],
])
```

That is the format the [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator) uses for separate channels. If there are more than two lists only the first two get drawn, with a warning in the console.

## Methods

| Method | |
| --- | --- |
| `draw(range?: number, force?: boolean)` | draws the waveform, `range` is the progress in percent (default 0), see below |
| `destroy()` | removes all the listeners and the attributes of the slider, the drawing stays. Call it when the canvas goes away, in React when the component gets unmounted |
| `setCanvasElement(canvasElement)`<br>`getCanvasElement()` | the canvas to draw on |
| `setWaveData(data)`<br>`getWaveData()` | the peaks, or two lists of them for [stereo](#stereo) |
| `setLayoutOptions(layout)`<br>`getLayoutOptions()` | all or some of the [layout options](#layout-options), the others stay the way they are |
| `setWaveformClickCallback(callback)`<br>`getWaveformClickCallback()` | the function that gets called when somebody clicks on the waveform |
| `setDragToSeek(isEnabled)`<br>`getDragToSeek()` | turns [dragging](#seeking) on or off |
| `setSlider(slider)`<br>`getSlider()` | makes the canvas a [slider](#seeking), changes its options (for example when the language of the page changes), or turns it off (`null`) |

**When does it draw?** Setters never draw, their changes show at the next `draw()`. `draw()` only repaints if something changed since the last call, so you can call it as often as your player reports its progress. `draw(range, true)` repaints in any case. A range that is not a number (the progress is `NaN` as long as the duration of a song is not known) is drawn like a range of 0.

After the first `draw()` the waveform repaints itself in the cases described in [size](#size), [colors of the page](#colors-of-the-page) and [seeking](#seeking).

**TypeScript:** the types `IWaveCoreOptions`, `IWaveLayoutOptions`, `IWaveSliderOptions`, `IWaveClickCallback` and `IWaveData` can be imported from the package.

## Coming from version 4

Version 5 keeps the API of version 4, the new features are off by default. What existing code can notice, and why, is in [ticket #32](https://github.com/chrisweb/waveform-visualizer/issues/32). These are the ones to look at first:

* every waveform has its own layout options, before they were shared by all the waveforms of a page
* the waveform starts at the left edge of the canvas, before it started half a peak width further right
* if you scaled the canvas with css to fit your page, use [`fitContainer`](#size) instead

## Examples and related projects

* the [demo page](https://chrisweb.github.io/waveform-visualizer/), its source code is in [examples/demo](/examples/demo). The song is [Synthwave Vibe](https://meydan.bandcamp.com/track/synthwave-vibe) by Meydän ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), it is not part of the npm package
* the [simple waveform example](/examples/simple-waveform/README.md), a small server and a page with a player
* [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator) turns an audio file into the list of peaks this library draws, [demo page](https://chrisweb.github.io/waveform-data-generator/)
* [web-audio-api-player](https://github.com/chrisweb/web-audio-api-player) plays songs in the browser, tells the waveform how far they are, and goes to the position somebody clicks on, [demo page](https://chrisweb.github.io/web-audio-api-player/)

## Contributing

Help is welcome 😊 Found a bug or missing something? Open a [ticket](https://github.com/chrisweb/waveform-visualizer/issues). How to build, test and send a pull request is in [CONTRIBUTING.md](CONTRIBUTING.md), what changed in each version on the [releases page](https://github.com/chrisweb/waveform-visualizer/releases).

## License

[MIT](LICENSE)
