[![waveform-visualizer npm version](https://img.shields.io/npm/v/waveform-visualizer.svg?style=flat)](https://www.npmjs.com/package/waveform-visualizer)
[![waveform-visualizer minified and gzipped size](https://img.shields.io/bundlejs/size/waveform-visualizer?style=flat)](https://bundlejs.com/?q=waveform-visualizer)
[![waveform-visualizer license](https://img.shields.io/github/license/chrisweb/waveform-visualizer)](https://github.com/chrisweb/waveform-visualizer/blob/main/LICENSE)

# waveform-visualizer

Visualizes waveform data (peaks), for example the ones that got generated using: <https://github.com/chrisweb/waveform-data-generator>

![audio waveform visualizer output: waveform image](./docs/images/waveform-visualizer.gif)

Waveform created using data that got generated using the [waveform data generator](https://github.com/chrisweb/waveform-data-generator)

## installation

if you want to use the waveform visualizer in your own project you can install it from npm using the following command:

`npm i waveform-visualizer`

to test the beta of the next version (when there is one, check out the [releases page](https://github.com/chrisweb/waveform-visualizer/releases)), install it using the beta tag:

`npm i waveform-visualizer@beta`

Note: the package is an ES module, it has no dependencies and its typescript types are included

## examples

[Try every option on the demo page](https://chrisweb.github.io/waveform-visualizer/), it also shows you the code for your settings

The song on the demo page is [Synthwave Vibe](https://meydan.bandcamp.com/track/synthwave-vibe) by Meydän ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), it is not part of the npm package

Check out the [simple waveform example](/examples/simple-waveform/README.md), a waveform with a player

## related projects

two other projects of mine that go well with this one:

* [waveform-data-generator](https://github.com/chrisweb/waveform-data-generator) turns an audio file into the list of peaks this library draws (nodejs, library and command line tool), [demo page](https://chrisweb.github.io/waveform-data-generator/)
* [web-audio-api-player](https://github.com/chrisweb/web-audio-api-player) plays songs in the browser, tells the waveform how far they are, and goes to the position somebody clicks on, [demo page](https://chrisweb.github.io/web-audio-api-player/)

## documentation

### vanilla javascript example

Open your project in your favorite IDE (VSCode) and then [install](#installation) the waveform dependency

Now that the dependency is installed, import the waveform-visualizer package into your javascript code like this:

```js
import { Waveform } from 'waveform-visualizer'
```

if you are using typescript, which is what I will do now for the rest of this example, also import the interfaces so that we have typed options objects (for the core and the layout options), like so:

```ts
import { Waveform, type IWaveLayoutOptions, type IWaveCoreOptions, type IWaveClickCallback } from 'waveform-visualizer'
```

next create a layout options object, to tweak the look of the waveform a bit:

```ts
const waveLayoutOptions: IWaveLayoutOptions = {
    waveTopPercentage: 50,
    peakTopFillStyle: 'deepskyblue',
    peakBottomFillStyle: 'dodgerblue',
}
```

Note: a **fill style** can be a css color name (which is what we use here) or a color hex code or an rgb(a) color, a canvas gradient or a canvas pattern, for more details about what values can be used for the *FillStyle options, check out the [layout options chapter](#layout-options)

All layout options are optional, at this point we are only setting 3 options:

* the first one is called "waveTopPercentage" and is used to tell the waveform where the middle is, if you set it to 50 like in this example, then the top of the waveform will be 50% and the bottom 50% too, meaning the top peaks will be a mirror image of the bottom peaks
* next we set **peakTopFillStyle** to deepskyblue, because we just set the waveTopPercentage to 50% the top half of the waveform peaks will use the **deepskyblue**
* finally we set **peakBottomFillStyle** to **dodgerblue** meaning the bottom half peaks will be another color (of course if you prefer you can also use the same color twice for the bottom as well as the top peaks)

using these 3 options this is the result you will get:

![audio waveform visualizer output: waveform image](./docs/images/waveform_example_50.png)

if you prefer a wave which only displays the top peaks then set the value for **waveTopPercentage** to 100, the result looks like this:

![audio waveform visualizer output: waveform image](./docs/images/waveform_example_100.png)

if you want to only display bottom peaks set **waveTopPercentage** to 0:

![audio waveform visualizer output: waveform image](./docs/images/waveform_example_0.png)

and if you want the top peaks to be bigger (70% of the height) than the bottom peaks (30% of the height), then set the value for **waveTopPercentage** to 70:

![audio waveform visualizer output: waveform image](./docs/images/waveform_example_70.png)

Note: You can also change the width of the peaks, the width of the space between peaks and a lot more via the layout options, for a full list of available options and their default values, check out the [layout options chapter](#layout-options) in this readme

Note 2: If you want to see an example of how to use gradient fill styles, check out the client code of the [simple waveform example](/examples/simple-waveform/README.md) in this repository

next we will create a **click callback** function, this callback will get triggered by the waveform every time a user clicks on the waveform, it will accept a parameter called **clickHorizontalPositionInPercent** which is the horizontal position (in percent) of the waveform based on the mouse position, this means that if the user clicks exactly in the middle of the waveform then this value will be 50%, based on that information you can then tell your audio (sound) player to seek (move) to that position of the song:

```ts
const waveformClickCallback: IWaveClickCallback = (clickHorizontalPositionInPercent) => {

    console.log('waveformClickCallback: ', clickHorizontalPositionInPercent)

    // tell your audio player to move to that position of the sound

}
```

Next create a core options object and we will add 3 options:

* our layout options object
* the data for the waveform peaks
* our click callback function

```ts
const waveCoreOptions: IWaveCoreOptions = {
    layout: waveLayoutOptions,
    data: [10,16,14,15,17,15,17,18,24,23,21,40,64,66,66,63,68,70,68,70,71,69,68,66,66,67,71,30,29,29,30,67,59,59,69,67,60,64,66,69,64,64,70,66,58,61,36,31,31,31,37,35,31,31,35,36,38,34,36,33,31,50,71,68,55,69,69,62,60,78,59,92,100,98,78,65,63,72,71,68,66,65,65,61,63,62,65,65,66,69,64,70,46,28,29,23,62,64,57,64,70,71,56,61,67,69,62,70,66,58,61,47,33,35,33,33,34,32,32,66,69,57,55,85,78,59,66,65,58,81,86,81,78,61,68,73,57,55,74,84,70,53,75,62,68,72,72,80,66,66,37,30,24,23,67,62,58,66,67,60,58,64,67,65,64,70,66,57,63,68,70,58,61,68,64,59,64,62,73,63,71,71,61,57,47,20,21,20,21,22,22,21,22,25,25,29,25,24,19,21],
    waveformClickCallback: waveformClickCallback,
}
```

Note: if you want to generate peaks data for one of your songs or sounds, you can for example use another tool I created which is called **waveform-data-generator**, it is written in javascript (nodejs) and available on github too: <https://github.com/chrisweb/waveform-data-generator>

Now it is time to create an instance of the waveform visualizer and pass the core options object to it:

```ts
const waveform = new Waveform(waveCoreOptions)
```

Now we need to create an HTML canvas element to display the waveform, open your HTML document and create a new HTML canvas element like so:

```html
<canvas id="waveformCanvas"></canvas>
```

then back into our javascript code, get the canvas element and then pass it to the waveform using the **setCanvasElement** method:

```ts
const canvasElement = document.getElementById('waveformCanvas') as HTMLCanvasElement

waveform.setCanvasElement(canvasElement)
```

Note: you don't need to set a width or a height for the canvas element, the waveform sets both every time it draws: the height is the **waveHeightInPixel** layout option and the width depends on the amount of peaks, their width and the width of the space between them (see the [layout options chapter](#layout-options)). If the waveform should have another size on your page, for example the full width of its container, scale the canvas element using CSS (for example `width: 100%`), it then gets stretched like an image would, the click position still gets reported correctly

Note: all the options can be set when creating the waveform instance or like above using setters, there are also getters for each option in case you want to read an option and know what value is currently set, for a full list of all setters and getters check out the [waveform methods chapter](#waveform-methods)

If you are not using vanilla javascript but React, then I recommend to use React Hook called [useRef](https://react.dev/reference/react/useRef) instead:

```tsx
const canvasRef = useRef<HTMLCanvasElement>(null)

// later, in an effect (the canvas element exists once the component got mounted)
if (canvasRef.current !== null) {
    waveform.setCanvasElement(canvasRef.current)
}
```

Note: for a full react example check out the next chapter: [React component example](#react-component-example)

Final step, we need to tell the waveform to perform the initial draw so that something gets painted inside of our canvas element, like so:

```ts
waveform.draw()
```

The draw function has an optional parameter called **range**, the range must be a number between 0 and 100, it tells the waveform at what position your sound (song) currently is, if you have a player and that player allows you to set a callback function when the sound (song) is playing, then you should call the draw function again every time that playing progress callback gets triggered, like so:

```ts
const playerPlayingProgressCallback = (progressInPercent: number): void => {
    waveform.draw(progressInPercent)
}
```

To see an example of what it looks like when the range gets modified, check out the animated gif on top of this README or install the example from this repository, which uses an audio player that redraws the waveform element every time its progress callback gets triggered: [simple waveform and audio player example](/examples/simple-waveform/README.md)

If you want to replace the current waveform display with another waveform because your audio player got told to play the next song, then you don't need to create another waveform, just replace the wave peaks from the previous song with the peaks of the current song, like so:

```ts
const peaksOfTheNextSong = [34, 35, 35, 59, 62, 82, 77, 96, 95, 96]

waveform.setWaveData(peaksOfTheNextSong)
waveform.draw()
```

### React component example

Note: This code does the exact same thing as the previous example but uses React instead of vanilla javascript

React component example to create a waveform:

```tsx
import { useRef, useCallback, useEffect } from 'react'
import { Waveform, type IWaveLayoutOptions, type IWaveCoreOptions } from 'waveform-visualizer'

const WaveformComponent = () => {

    const canvasRef = useRef<HTMLCanvasElement>(null)
    const waveformRef = useRef<Waveform | null>(null)

    const onWaveClickHandler = useCallback((clickHorizontalPositionInPercent: number): void => {

        console.log('waveformClickCallback: ', clickHorizontalPositionInPercent)

        // tell your audio player to move to that position of the sound
        // if you need an audio player checkout my other project:
        // https://github.com/chrisweb/web-audio-api-player
        //playerRef.current.goToPosition(clickHorizontalPositionInPercent)

    }, [])

    // here is some pseudo code to show you what to do when another sound (song) gets played
    // we replace the wave data (peaks) of the previous song with the data for the current song
    //playerRef.current.onPlayCallback((sound) => {
    //    const peaksArray = sound.waveData
    //    waveformRef.current.setWaveData(peaksArray)
    //})

    // and here is some pseudo code to show you how to change the range display
    // when your player is playing a sound (song)
    // the range value is the playing progress in percent, so a value between 0 and 100
    //playerRef.current.onPlayingCallback((progressInPercent) => {
    //    waveformRef.current.draw(progressInPercent)
    //})

    const initializeWaveform = useCallback(() => {

        if (canvasRef.current === null) {
            // the canvas element does not exist (yet)
            return
        }

        const waveLayoutOptions: IWaveLayoutOptions = {
            waveTopPercentage: 50,
            peakTopFillStyle: 'deepskyblue',
            peakBottomFillStyle: 'dodgerblue',
        }

        const waveCoreOptions: IWaveCoreOptions = {
            layout: waveLayoutOptions,
            data: [10,16,14,15,17,15,17,18,24,23,21,40,64,66,66,63,68,70,68,70,71,69,68,66,66,67,71,30,29,29,30,67,59,59,69,67,60,64,66,69,64,64,70,66,58,61,36,31,31,31,37,35,31,31,35,36,38,34,36,33,31,50,71,68,55,69,69,62,60,78,59,92,100,98,78,65,63,72,71,68,66,65,65,61,63,62,65,65,66,69,64,70,46,28,29,23,62,64,57,64,70,71,56,61,67,69,62,70,66,58,61,47,33,35,33,33,34,32,32,66,69,57,55,85,78,59,66,65,58,81,86,81,78,61,68,73,57,55,74,84,70,53,75,62,68,72,72,80,66,66,37,30,24,23,67,62,58,66,67,60,58,64,67,65,64,70,66,57,63,68,70,58,61,68,64,59,64,62,73,63,71,71,61,57,47,20,21,20,21,22,22,21,22,25,25,29,25,24,19,21],
            waveformClickCallback: onWaveClickHandler,
        }

        const waveform = new Waveform(waveCoreOptions)

        waveformRef.current = waveform

        waveform.setCanvasElement(canvasRef.current)

        waveform.draw(0)

    }, [onWaveClickHandler])

    useEffect(() => {
        initializeWaveform()
        return () => {
            if (waveformRef.current !== null) {
                // on component umount, destroy the waveform
                // the waveform will remove the click event listener
                waveformRef.current.destroy()
                waveformRef.current = null
            }
        }
    }, [initializeWaveform])

    return (
        <div className="audioWaveForm">
            <canvas ref={canvasRef} />
        </div>
    )
}

export default WaveformComponent
```

## core options

* canvasElement?: [HTMLCanvasElement] (optional, if not set here you must use the **setCanvasElement** method) the canvas element that will get used to draw the waveform
* data?: [IWaveData], (optional, if not set here you must use the **setWaveData** method) an array of numbers (list of peaks values), or for stereo an array with two of those arrays (see [stereo](#stereo))
* layout?: [IWaveLayoutOptions], (optional, if not set the waveform will use its own default values, can be set later using the **setLayoutOptions** method) a layout options object (for a full list of layout options check out the next [layout options chapter](#layout-options))
* waveformClickCallback?: [IWaveClickCallback], (optional, if not set here you must use the **setWaveformClickCallback** method) a callback function that will get triggered when the user clicks on the waveform, the first parameter of the callback is a number between 0 and 100, it tells you the horizontal position of the click in percent of the width the canvas is displayed with (borders and padding of the canvas element are part of that width, if you need some put them on a parent element), for example a value of 50 means the user clicked in the middle of the waveform, based on that number you can tell your player to seek to that position of the sound (song), to see a working example check out the client source code of [simple waveform example](/examples/simple-waveform/README.md)
* dragToSeek?: [boolean] (default: false) lets the user drag the position, see [seeking](#seeking)
* slider?: [IWaveSliderOptions | null] (default: null) makes the canvas a slider for the keyboard and for screen readers, see [seeking](#seeking)

## layout options

* waveHeightInPixel: [number] (default: 100) the height of the waveform inside of the canvas element
* waveBackgroundFillStyle: [string (any css color) | CanvasGradient | CanvasPattern] (default: 'transparent') the background color of the waveform
* peakWidthInPixel: [number] (default: 2) the width in pixel of a single peak
* spaceWidthInPixel: [number] (default: 1) the width in pixel of the space between each peak
* waveTopPercentage: [number] (default: 50) a percentage value that defines how big the top half is compared to the bottom half, a value of 50 means the top and bottom half are each 50% of the total height, a value of 70 would create a waveform where the top peaks are 70% high and the bottom 30% of the total height, a value of 100 would only draw the top peaks and a value of 0 would only draw the bottom peaks
* peakTopFillStyle: [string (any css color) | CanvasGradient | CanvasPattern] (default: '#f222ff') the color used for the top peaks outside of the range (initial peak color, beyond the range)
* peakBottomFillStyle: [string (any css color) | CanvasGradient | CanvasPattern] (default: '#ff2975') the color used for the bottom peaks outside of the range (initial peak color, beyond the range)
* peakTopProgressFillStyle: [string (any css color) | CanvasGradient | CanvasPattern] (default: '#ffd319') the color used for the top peaks that are inside of the range
* peakBottomProgressFillStyle: [string (any css color) | CanvasGradient | CanvasPattern] (default: '#ff901f') the color used for the bottom peaks that are inside of the range
* peakOpacityPercentage: [number] (default: 100) the opacity of the peaks outside of the range (the ones that did not get played yet), a value of 50 makes them half transparent
* fitContainer: [boolean] (default: false) draws as many peaks as fit into the parent element of the canvas, see [size](#size)
* sharp: [boolean] (default: false) draws in the pixels of the screen, see [size](#size)

Note: every *FillStyle option accepts as value any [CSS color](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value) (so any color string like 'transparent' or 'blue', any hex color like '#000', an rgb(a) color like 'rgb(255,255,255)' or 'rgba(0,0,0,0.8)', and the [colors of your page](#colors-of-the-page)), a [canvas gradient](https://developer.mozilla.org/en-US/docs/Web/API/CanvasGradient), or a [canvas pattern](https://developer.mozilla.org/en-US/docs/Web/API/CanvasPattern), read more: [MDN: canvas fillStyle property](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/fillStyle)

Note: there is no option for the width of a waveform, the width will be determined by the amount of peaks values are in your data array, the width you set for the peaks and the width for the space between each peak (unless you use [fitContainer](#size)): 

`waveform width = (amount of peaks * peaks width) + ((amount of peaks -1) * peak space width)`

## size

By default the waveform draws all the peaks, so its width depends on your data. With two options it adapts to the page instead:

```js
waveform.setLayoutOptions({
    fitContainer: true,
    sharp: true,
})

waveform.draw(progress)
```

* **fitContainer** draws as many peaks as fit into the parent element of the canvas, each one is as high as the loudest of the peaks it stands for. The waveform repaints itself when the parent element gets another width, and when it was hidden and shows up. The parent element needs a width of its own (like a normal `div`), not one that depends on its content. If it is an item of a flex row or a grid give it `min-width: 0` (or use `minmax(0, 1fr)` for the grid column), otherwise the browser never makes it smaller than the waveform that is already in it. Pass enough peaks for the widest place, a few hundred to a thousand, if there are not enough they get repeated
* **sharp** draws in the pixels of the screen, without it a waveform is a bit blurred on a high density screen (most phones and many laptops). The waveform repaints itself when the page gets zoomed or moves to another screen

Note: with one of these options the canvas gets its displayed size as inline `width` and `height` style, a size for the canvas in your css (like `width: 100%`) has no effect any more, remove it

## colors of the page

The *FillStyle options can use the colors of your page: `currentColor` (the text color of the canvas), css variables like `var(--accent)`, and css functions like `light-dark()` or `color-mix()`. The waveform repaints itself when the theme changes: when an attribute (like the class) of the `html` or `body` element changes, and when the system switches between light and dark. If your theme is a class on another element, call `draw(progress, true)` after you changed it.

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

Note: a canvas can not read most of these colors (or only in new browsers), that is why the waveform lets css work them out first. A color that the css of a browser does not know either (for example `color-mix()` in Safari before version 16.2), or a css variable that does not exist, is replaced by the default color of that option, with a warning in the console. To be safe in older browsers use `peakOpacityPercentage` instead of `color-mix()`

## seeking

A click on the waveform calls the **waveformClickCallback** with the position in percent. Two options add more ways to seek, they use the same callback:

```js
const waveform = new Waveform({
    canvasElement: canvasElement,
    data: peaks,
    waveformClickCallback: (positionInPercent) => {
        player.currentTime = player.duration * positionInPercent / 100
    },
    dragToSeek: true,
    slider: {
        label: 'Position in the song',
        valueText: (positionInPercent) => {
            // the duration is NaN until the player knows it
            return Math.round((player.duration || 0) * positionInPercent / 100) + ' seconds'
        },
    },
})
```

* **dragToSeek** lets the user drag the position with the mouse or a finger. The waveform follows the pointer, the callback gets called once, when the pointer is released. Calls of `draw()` during a drag do not disturb it. The escape key goes back to the position of the player. A vertical swipe on the waveform still scrolls the page, a horizontal one always drags (a waveform that is wider than the element around it can not be swiped sideways any more)
* **slider** makes the canvas a slider that has the focus like a form element: the arrow keys move the position by one step, page up and page down by two steps, home and end go to the start and the end. Screen readers announce it with these options:
  * label: [string] what the slider is called, in the language of your page
  * stepInPercent?: [number] (default: 5) how far an arrow key moves the position
  * valueText?: [(positionInPercent: number) => string] what a screen reader says instead of the percentage

Note: after the callback got called the waveform stays at the new position until the next `draw()`. If your player needs a moment to get there, call `draw()` again when it arrived (for example in its `seeked` event), otherwise the waveform jumps back to the old position in between

Note: if your page already has a slider for the position (like the one of an `audio` element with controls), leave the **slider** option off and add `aria-hidden="true"` to the canvas, one slider is enough for a screen reader

## stereo

If you pass two lists of peaks, the first one (left channel) is drawn above the line and the second one (right channel) below. That is the format the [waveform data generator](https://github.com/chrisweb/waveform-data-generator) uses for separate channels:

```js
waveform.setWaveData([
    [10, 45, 80, 62],
    [12, 40, 95, 58],
])
```

If there are more than two lists only the first two get drawn (with a warning in the console)

## waveform methods

* setCanvasElement(canvasElement: HTMLCanvasElement): void, to set the canvas element that will be used to draw the waveform
* getCanvasElement(): HTMLCanvasElement, to get the canvas element
* setWaveData(data: IWaveData): void, to set the data array containing the values (numbers) for each peak, or [two of them for stereo](#stereo)
* getWaveData(): IWaveData, to get the data of the peaks the way you set it (in typescript this is number[] | number[][])
* setLayoutOptions(layout: IWaveLayoutOptions): void, to pass new layout options to the waveform and change all or some of the layout options after the initialization of the waveform
* getLayoutOptions(): IWaveLayoutOptions, to get the current layout options
* setWaveformClickCallback(waveformClickCallback: IWaveClickCallback): void, to add the click callback to the waveform (which will get triggered when the user clicks on the canvas of the waveform)
* getWaveformClickCallback(): IWaveClickCallback | null, to get the current click callback (null if none got set)
* setDragToSeek(isEnabled: boolean): void, to turn [dragging](#seeking) on or off
* getDragToSeek(): boolean, to know if dragging is turned on
* setSlider(slider: IWaveSliderOptions | null): void, to make the canvas a [slider](#seeking), to change its options (for example when the language of the page changes), or to turn it off (null)
* getSlider(): IWaveSliderOptions | null, to get the current options of the slider
* draw(range: number, force: boolean): void, if range is not set it will be zero by default, draw will tell the waveform to draw the peaks, range is a percentage value (it must be a number between 0 and 100) the color of the peaks inside of the range percentage can get drawn using a different color to show the current playing progress of the sound (or song), a range that is not a number (the progress is NaN as long as the duration of a song is not known) is drawn like a range of 0, the waveform only performs a redraw if the range or the layout options changed, or if wave data or a canvas element got set since the last call, if force is set to true (default false) then the waveform will perform a redraw in any case
* destroy(): void, tells the waveform visualizer to shutdown, which removes all its listeners and the attributes of the slider, the drawing and its size stay (in React and similar frameworks call it when the component gets unmounted)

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

## changelog

See [github releases page](https://github.com/chrisweb/waveform-visualizer/releases)

## contributing (help / PRs appreciated 😊)

you should first open a ticket and explain what fix or improvement you want to provide on the [github issues page](https://github.com/chrisweb/waveform-visualizer/issues) of this project (remember the github ticket number you will need it for the commit message later on)

go the [github page of this project](https://github.com/chrisweb/waveform-visualizer) and hit the fork button  

follow the instructions in the previous section ["development: build"](#development-build), but instead of cloning this projects repository, clone your own fork of the project  

`git clone git@github.com:YOUR_USERNAME/waveform-visualizer.git`

when you are done coding, run the linting (`npm run lint`) and the tests (`npm test` and `npm run test-browser`, see ["development: tests"](#development-tests)), then commit your local changes (if your commit is related to a ticket start your commit message with the "#TICKER_NUMBER", this will "link" the commit to the ticket)  

`git commit -m "#TICKER_NUMBER commit message"`

now open your forks github URL in your browser and hit the pull request button

## note to self: publish package on npmjs.com

a beta version (for example 5.0.0-beta.0) gets published from the `beta` branch with the beta tag, a stable version from the `main` branch without a tag  

!!! a beta that gets published without `--tag beta` becomes the version that `npm i waveform-visualizer` installs (see ["if something went wrong"](#if-something-went-wrong) to repair it)  

### 1. the version

the version in the package.json has to be the new one, to change it (this also updates the package-lock.json), on the ticket branch, before it gets merged:  

`npm version 5.0.0-beta.1 --no-git-tag-version`

for the first stable version after a beta, let the demo page show the stable one: the branch in `.github/workflows/demo.yml` becomes `main` (also in the repository settings, environments, github-pages), and the install command in `examples/demo/index.html` loses its `@beta`  

### 2. the right branch, up to date and clean

```shell
git switch beta
git pull
git status
```

`git status` has to tell that there is nothing to commit, for a stable version use `main` instead of `beta`  

### 3. check that the version is new

the first command prints the version that is about to get published, the second one the versions and tags that are already on npmjs, the new version must not be in that list:  

```shell
npm pkg get version
npm view waveform-visualizer versions dist-tags
```

### 4. the checks

the github actions workflow has run them for the last commit of the branch, check that it is green:  

`gh run list --branch beta --limit 1`

to run them locally (see ["development: tests"](#development-tests) for the browsers and the example):  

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

### 5. what gets published

list the files of the package without publishing anything, it should only be the `dist` folder, the package.json, the README.md and the LICENSE:  

`npm pack --dry-run`

### 6. login

check who is logged in, and login if nobody is:  

```shell
npm whoami
npm login
```

### 7. dry run

does everything a publish does, except sending the package to npmjs, check the name, the version and the tag in its output:  

`npm publish --dry-run --tag beta`

### 8. publish

a beta version:  

`npm publish --tag beta`

a stable version:  

`npm publish`

if two-factor authentication is on, npm asks for a one-time password (or opens the browser)  

### 9. check the result

`npm view waveform-visualizer dist-tags`

after a beta `beta` has to be the new version and `latest` still the last stable version, after a stable version `latest` has to be the new version  

then install it in another project, to see that the package works:  

`npm i waveform-visualizer@beta` (or the exact version: `npm i waveform-visualizer@5.0.0-beta.0`)

### 10. release note on github

create the release note on the [github releases page](https://github.com/chrisweb/waveform-visualizer/releases) (this also creates the git tag, the tags have no "v" in front, the titles do), for a beta version:  

`gh release create 5.0.0-beta.0 --target beta --prerelease --title v5.0.0-beta.0 --notes-file notes.md`

for a stable version:  

`gh release create 5.0.0 --target main --title v5.0.0 --notes-file notes.md`

### if something went wrong

a beta got published without `--tag beta`: point `latest` back to the last stable version, and `beta` to the beta  

```shell
npm dist-tag add waveform-visualizer@4.2.0 latest
npm dist-tag add waveform-visualizer@5.0.0-beta.0 beta
```

a version is broken: a published version can not be changed, publish a fixed version with a new version number and mark the broken one, people who install it get the message  

`npm deprecate waveform-visualizer@5.0.0-beta.0 "broken, use 5.0.0-beta.1"`

## license

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details
