import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { configMocks, mockResizeObserver, mockViewport } from 'jsdom-testing-mocks'
import { Waveform } from '../../src/index.js'
import type { IWaveData, IWaveLayoutOptions } from '../../src/index.js'

// jsdom provides the document, the canvas element and the events, the 2D
// context of its canvas is a real one (from the @napi-rs/canvas package):
// the tests read the pixels the waveform painted
const dom = new JSDOM('<!doctype html><html><body></body></html>')
const { document } = dom.window

// the page, for the tests that change it
export const page = dom.window

// jsdom has no ResizeObserver, and the media queries of its matchMedia never
// change: the jsdom-testing-mocks package adds both, it looks for these globals
Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    DOMRect: dom.window.DOMRect,
    MediaQueryListEvent: class extends dom.window.Event {},
})

const nothing = () => { /* the tests clean up themselves */ }

configMocks({ beforeAll: nothing, beforeEach: nothing, afterEach: nothing, afterAll: nothing, act: (run: () => void) => { run() } })

const resizeObserver = mockResizeObserver()

const viewport = mockViewport(describeViewport({}))

function describeViewport(description: Record<string, string>) {

    return { 'width': '1200px', 'height': '800px', 'prefers-color-scheme': 'light', 'resolution': '1dppx', ...description }

}

// changes what the media queries match, everything that is not passed goes
// back to its default value
export function setViewport(description: Record<string, string> = {}): void {

    viewport.set(describeViewport(description))

}

// every layout option, with colors that are easy to tell apart
export const LAYOUT: IWaveLayoutOptions = {
    waveHeightInPixel: 100,
    waveBackgroundFillStyle: 'transparent',
    peakWidthInPixel: 2,
    spaceWidthInPixel: 1,
    waveTopPercentage: 50,
    peakTopFillStyle: '#ff0000',
    peakBottomFillStyle: '#00ff00',
    peakTopProgressFillStyle: '#0000ff',
    peakBottomProgressFillStyle: '#ffff00',
    peakOpacityPercentage: 100,
    fitContainer: false,
    sharp: false,
}

// pixels, as pixel() returns them: 'red,green,blue,alpha'
export const RED = '255,0,0,255'
export const GREEN = '0,255,0,255'
export const BLUE = '0,0,255,255'
export const YELLOW = '255,255,0,255'
export const BLACK = '0,0,0,255'
export const CLEAR = '0,0,0,0'

export function createCanvas(): HTMLCanvasElement {

    const canvas = document.createElement('canvas')

    document.body.appendChild(canvas)

    return canvas

}

// a waveform with a canvas, the layout is LAYOUT plus the given options
export function createWaveform(data: IWaveData, layout: IWaveLayoutOptions = {}): { waveform: Waveform, canvas: HTMLCanvasElement } {

    const canvas = createCanvas()

    const waveform = new Waveform({
        canvasElement: canvas,
        data: data,
        layout: { ...LAYOUT, ...layout },
    })

    return { waveform, canvas }

}

export function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {

    const context = canvas.getContext('2d')

    assert.ok(context !== null, 'the canvas has no 2D context')

    return context

}

// gives an element another width, like css would do it, and tells the ones
// that observe its size
export function resize(element: HTMLElement, width: string): void {

    element.style.width = width
    resizeObserver.mockElementSize(element, { contentBoxSize: { inlineSize: parseFloat(width) || 0, blockSize: 100 } })
    resizeObserver.resize(element)

}

// moves the page to a screen with another pixel ratio, or zooms it
export function setPixelRatio(ratio: number): void {

    Object.defineProperty(dom.window, 'devicePixelRatio', { value: ratio, configurable: true })
    setViewport({ resolution: `${ratio}dppx` })
    // the mock mixes up the state of a listener that got added while it calls
    // the others, telling it the same ratio again corrects that
    setViewport({ resolution: `${ratio}dppx` })

}

// the color of one pixel of the canvas
export function pixel(canvas: HTMLCanvasElement, x: number, y: number): string {

    assert.ok(x >= 0 && x < canvas.width && y >= 0 && y < canvas.height, `the pixel ${x},${y} is outside of the canvas (${canvas.width} by ${canvas.height})`)

    return Array.from(getContext(canvas).getImageData(x, y, 1, 1).data).join(',')

}

// a column of the canvas that the peak with that index covers, with the peak
// width (2) and the space width (1) of LAYOUT
export function peakColumn(index: number): number {

    return (index * 3) + 1

}

// erases everything that got painted
export function clearCanvas(canvas: HTMLCanvasElement): void {

    getContext(canvas).clearRect(0, 0, canvas.width, canvas.height)

}

// jsdom has no layout, the position and the size of the canvas in the page
// (what getBoundingClientRect returns) get set by the tests
export function setRenderedRect(canvas: HTMLCanvasElement, left: number, width: number): void {

    canvas.getBoundingClientRect = () => {
        return {
            x: left,
            y: 0,
            left: left,
            top: 0,
            right: left + width,
            bottom: canvas.height,
            width: width,
            height: canvas.height,
            toJSON: () => { return {} },
        }
    }

}

// a click on the canvas, clientX is the horizontal position in the page,
// detail is 0 for a click triggered by a script and 1 for one of a user
export function click(canvas: HTMLCanvasElement, clientX: number, detail = 0): MouseEvent {

    const event = new dom.window.MouseEvent('click', { clientX: clientX, detail: detail, bubbles: true, cancelable: true })

    canvas.dispatchEvent(event)

    return event

}

// a pointer event (pointerdown, pointermove, ...) of the main button of a mouse,
// buttons are the ones that are pressed
export function pointer(canvas: HTMLCanvasElement, type: string, clientX: number, options: PointerEventInit = {}): void {

    canvas.dispatchEvent(new dom.window.PointerEvent(type, { clientX: clientX, pointerId: 1, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, ...options }))

}

export function pressKey(element: Element, key: string, options: KeyboardEventInit = {}): KeyboardEvent {

    const event = new dom.window.KeyboardEvent('keydown', { key: key, bubbles: true, cancelable: true, ...options })

    element.dispatchEvent(event)

    return event

}

// runs the function and returns what it wrote with console.warn
export function captureWarnings(run: () => void): string[] {

    const warnings: string[] = []
    const originalWarn = console.warn

    console.warn = (...messages: unknown[]) => {
        warnings.push(messages.join(' '))
    }

    try {
        run()
    } finally {
        console.warn = originalWarn
    }

    return warnings

}
