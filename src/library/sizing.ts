import { ElementChanges } from './changes.js'
import type { IWaveLayoutOptions } from './options.js'

// where everything goes, in pixels of the canvas
export interface IWaveGeometry {
    peaksAmount: number;
    canvasWidth: number;
    canvasHeight: number;
    // the distance of the line between the top and the bottom from the top
    line: number;
    // how many pixels of the canvas there are per displayed pixel (css pixel)
    ratio: number;
    getPeak: (index: number) => { left: number, width: number };
}

// availableWidth: null if the width of the waveform depends on the amount of
// peaks, else as many peaks as fit are used
export function getGeometry(layout: IWaveLayoutOptions, dataPeaksAmount: number, availableWidth: number | null, pixelRatio: number): IWaveGeometry {

    // javascript code can pass numbers as strings
    const peakWidth = Number(layout.peakWidthInPixel)
    const spaceWidth = Number(layout.spaceWidthInPixel)
    const height = Number(layout.waveHeightInPixel)
    const line = height * (layout.waveTopPercentage! / 100)
    const step = peakWidth + spaceWidth

    let peaksAmount = dataPeaksAmount

    if (availableWidth !== null) {
        // the last peak needs no space behind it
        peaksAmount = step > 0 ? Math.floor((availableWidth + spaceWidth) / step) : 0
    }

    // the width of all the peaks, plus the width of all the spaces, the amount
    // of spaces is equal to the amount of peaks minus one
    const width = (peaksAmount * peakWidth) + ((peaksAmount - 1) * spaceWidth)

    if (!layout.sharp) {
        return {
            peaksAmount: peaksAmount,
            canvasWidth: width,
            canvasHeight: height,
            line: line,
            ratio: 1,
            getPeak: (index) => { return { left: index * step, width: peakWidth } },
        }
    }

    // an edge between two pixels of the screen is blurred: every peak starts
    // on a whole pixel and has the same whole width, only the spaces can
    // differ by one pixel. Without a space every peak ends where the next one
    // starts
    const toPixels = (value: number) => { return Math.round(value * pixelRatio) }
    const sharpPeakWidth = Math.max(1, Math.floor(peakWidth * pixelRatio))

    return {
        peaksAmount: peaksAmount,
        canvasWidth: toPixels(width),
        canvasHeight: toPixels(height),
        line: toPixels(line),
        ratio: pixelRatio,
        getPeak: (index) => {
            const left = toPixels(index * step)
            return { left, width: spaceWidth > 0 ? sharpPeakWidth : toPixels((index + 1) * step) - left }
        },
    }

}

function getParent(element: Element): HTMLElement | null {

    // the parent of the first elements in a shadow root is its host
    return element.parentElement ?? (element.getRootNode() as ShadowRoot).host as HTMLElement ?? null

}

// the element whose width the canvas can use: the closest one that has a width
// of its own, null if there is none
export function getContainer(canvasElement: HTMLCanvasElement): HTMLElement | null {

    const view = canvasElement.ownerDocument.defaultView

    let container = getParent(canvasElement)

    while (view !== null && container !== null && /^(inline|contents)$/.test(view.getComputedStyle(container).display)) {
        container = getParent(container)
    }

    return container

}

// the width inside of an element, 0 if it is not displayed
export function getContentWidth(element: HTMLElement): number {

    const style = element.ownerDocument.defaultView?.getComputedStyle(element)

    // not a width in pixels, like auto: the element has no layout
    if (!style?.width.endsWith('px')) {
        return 0
    }

    const width = parseFloat(style.width)

    if (style.boxSizing !== 'border-box') {
        return width
    }

    const borders = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)
    const paddings = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
    const scrollbar = Math.max(0, element.offsetWidth - element.clientWidth - borders)

    return width - borders - paddings - scrollbar

}

// calls back when the element gets another size, returns a function that stops
// watching
export function watchSize(element: HTMLElement, onChange: () => void): () => void {

    const observer = new (element.ownerDocument.defaultView!).ResizeObserver(onChange)

    observer.observe(element)

    return () => { observer.disconnect() }

}

// calls back when the page moved to a screen with another pixel ratio, or got
// zoomed, returns a function that stops watching
export function watchPixelRatio(view: Window, onChange: () => void): () => void {

    let ratio: number
    let query: MediaQueryList

    const watch = () => {
        ratio = view.devicePixelRatio
        // it can only tell that the ratio is not this one any more
        query = view.matchMedia(`(resolution: ${ratio}dppx)`)
        query.addEventListener('change', check)
    }

    const stop = () => { query.removeEventListener('change', check) }

    const check = () => {
        if (view.devicePixelRatio !== ratio) {
            stop()
            watch()
            onChange()
        }
    }

    watch()

    // a zoom also changes the size of the window, some browsers do not report
    // every step of it to the media query
    view.addEventListener('resize', check)

    return () => {
        stop()
        view.removeEventListener('resize', check)
    }

}

// the sizes that waveforms gave to canvas elements. They stay when a waveform
// gets destroyed (its drawing is still there), the next waveform on the same
// canvas element has to know that they are not from the page
const displayedSizes = new WeakMap<HTMLCanvasElement, ElementChanges>()

export function getDisplayedSize(canvasElement: HTMLCanvasElement): ElementChanges {

    let changes = displayedSizes.get(canvasElement)

    if (changes === undefined) {
        changes = new ElementChanges(canvasElement)
        displayedSizes.set(canvasElement, changes)
    }

    return changes

}
