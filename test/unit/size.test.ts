import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { Waveform } from '../../src/index.js'
import type { IWaveData, IWaveLayoutOptions } from '../../src/index.js'
import { captureWarnings, clearCanvas, createWaveform, getContext, page, peakColumn, pixel, resize, setPixelRatio, LAYOUT, RED, GREEN, BLUE, YELLOW, CLEAR } from './helpers.js'

const { document } = page

afterEach(() => { setPixelRatio(1) })

// a waveform in an element with that width
function createFittedWaveform(width: string, data: IWaveData, layout: IWaveLayoutOptions = {}): { waveform: Waveform, canvas: HTMLCanvasElement, container: HTMLElement } {

    const { waveform, canvas } = createWaveform(data, { fitContainer: true, ...layout })
    const container = document.createElement('div')

    container.style.width = width
    document.body.appendChild(container)
    container.appendChild(canvas)

    return { waveform, canvas, container }

}

// the colors of a row of the canvas
function row(canvas: HTMLCanvasElement, y = 10): string[] {

    return Array.from({ length: canvas.width }, (_, x) => { return pixel(canvas, x, y) })

}

test('size: as many peaks as fit into the container', () => {

    // peaks of 2 pixels with 1 pixel of space: 100 of them need 299 pixels
    for (const [width, canvasWidth] of [['299px', 299], ['300px', 299], ['301.9px', 299], ['302px', 302]] as const) {

        const { waveform, canvas } = createFittedWaveform(width, new Array(500).fill(50))

        waveform.draw()

        assert.equal(canvas.width, canvasWidth, width)
        // css of the page, like a width of 100%, must not stretch it
        assert.deepEqual([canvas.style.width, canvas.style.height], [`${canvasWidth}px`, '100px'])

    }

})

test('size: a drawn peak is the loudest of the peaks it stands for', () => {

    // two peaks of four fit
    const { waveform, canvas } = createFittedWaveform('5px', [0, 100, 50, 0])

    waveform.draw()

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 0), RED)
    assert.equal(pixel(canvas, peakColumn(1), 0), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 30), RED)

})

test('size: with fewer peaks than places the peaks get repeated', () => {

    const { waveform, canvas } = createFittedWaveform('11px', [100, 0])

    waveform.draw()

    assert.equal(canvas.width, 11)
    assert.deepEqual([0, 1, 2, 3].map((index) => { return pixel(canvas, peakColumn(index), 10) }), [RED, RED, CLEAR, CLEAR])

})

test('size: both channels get fitted', () => {

    const { waveform, canvas } = createFittedWaveform('5px', [[100, 0, 0, 0], [0, 0, 0, 100]])

    waveform.draw()

    assert.deepEqual([0, 1].map((index) => { return pixel(canvas, peakColumn(index), 10) }), [RED, CLEAR])
    assert.deepEqual([0, 1].map((index) => { return pixel(canvas, peakColumn(index), 90) }), [CLEAR, GREEN])

})

test('size: the range is a percentage of the peaks that got drawn', () => {

    const { waveform, canvas } = createFittedWaveform('11px', new Array(100).fill(100))

    waveform.draw(50)

    assert.deepEqual([0, 1, 2, 3].map((index) => { return pixel(canvas, peakColumn(index), 10) }), [BLUE, BLUE, RED, RED])

})

test('size: padding and border of the container do not count', () => {

    for (const [boxSizing, width] of [['content-box', '299px'], ['border-box', '319px']] as const) {

        const { waveform, canvas, container } = createFittedWaveform(width, [100])

        container.style.boxSizing = boxSizing
        container.style.padding = '0 8px'
        container.style.border = '2px solid black'
        waveform.draw()

        assert.equal(canvas.width, 299, boxSizing)

    }

})

test('size: another width of the container repaints with the last range', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100])

    waveform.draw(50)
    resize(container, '11px')

    assert.equal(canvas.width, 11)
    assert.deepEqual([0, 1, 2, 3].map((index) => { return pixel(canvas, peakColumn(index), 10) }), [BLUE, BLUE, RED, RED])

    waveform.destroy()

})

test('size: a width for the same number of peaks does not repaint', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100])

    waveform.draw()
    clearCanvas(canvas)
    resize(container, '6px')

    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

    waveform.destroy()

})

test('size: nothing gets painted before the first draw or after destroy', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100])

    resize(container, '11px')
    // the size of a canvas nobody painted on
    assert.equal(canvas.width, 300)

    waveform.draw()
    // the first call of every observer, the mock would make it after the end
    resize(container, '11px')
    waveform.destroy()
    resize(container, '5px')
    assert.equal(canvas.width, 11)

})

test('size: a waveform in a hidden container gets painted when the container shows up', () => {

    // an element that is not displayed has no width in pixels
    const { waveform, canvas, container } = createFittedWaveform('auto', [100, 100], { waveHeightInPixel: 40 })

    const warnings = captureWarnings(() => {
        waveform.draw(50)
    })

    assert.deepEqual(warnings, [])
    // the height is already right: showing it does not move the page
    assert.equal(canvas.height, 40)
    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

    // the player goes on
    waveform.draw(100)
    resize(container, '5px')

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(1), 10), BLUE)

    // hidden and shown again
    resize(container, 'auto')
    waveform.draw(0)
    resize(container, '5px')

    assert.equal(pixel(canvas, peakColumn(0), 10), RED)

    waveform.destroy()

})

test('size: a container that is too narrow for a peak, and widths that make no sense, do not make draw() fail', () => {

    for (const [width, layout] of [['1px', {}], ['300px', { peakWidthInPixel: 0, spaceWidthInPixel: 0 }], ['300px', { peakWidthInPixel: undefined }]] as const) {

        const { waveform, canvas } = createFittedWaveform(width, [100, 100], layout)

        waveform.draw()

        assert.equal(pixel(canvas, 0, 10), CLEAR)

    }

})

test('size: without a container draw() warns and paints nothing', () => {

    const canvas = document.createElement('canvas')
    const waveform = new Waveform({ canvasElement: canvas, data: [100, 100], layout: { ...LAYOUT, fitContainer: true } })

    const warnings = captureWarnings(() => {
        waveform.draw()
    })

    assert.deepEqual(warnings, ['can not draw, the canvas element has no parent element to fit into'])
    assert.equal(canvas.width, 300)

    const container = document.createElement('div')

    container.style.width = '5px'
    container.appendChild(canvas)
    document.body.appendChild(container)
    waveform.draw()

    assert.equal(canvas.width, 5)

})

test('size: elements that have no width of their own are skipped', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100])
    const contents = document.createElement('div')
    const inline = document.createElement('span')

    contents.style.display = 'contents'
    container.appendChild(contents)
    contents.appendChild(inline)
    inline.appendChild(canvas)
    waveform.draw()

    assert.equal(canvas.width, 5)

    resize(container, '11px')
    assert.equal(canvas.width, 11)

    waveform.destroy()

})

test('size: the host of a shadow root is the container of a canvas right in it', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100])

    container.attachShadow({ mode: 'open' }).appendChild(canvas)
    waveform.draw()

    assert.equal(canvas.width, 5)

    waveform.destroy()

})

test('size: a scrollbar of the container does not count', () => {

    const { waveform, canvas, container } = createFittedWaveform('316px', [100])

    container.style.boxSizing = 'border-box'
    container.style.border = '1px solid black'
    // the layout jsdom does not have: 15 pixels for the scrollbar
    Object.defineProperty(container, 'offsetWidth', { value: 316 })
    Object.defineProperty(container, 'clientWidth', { value: 299 })
    waveform.draw()

    assert.equal(canvas.width, 299)

})

test('size: a million peaks can be fitted', () => {

    const { waveform, canvas } = createFittedWaveform('5px', new Array(1000000).fill(100))

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 0), RED)

})

test('size: drawing the same again changes nothing in the page, also when the container is hidden', () => {

    for (const width of ['11px', 'auto']) {

        const { waveform, canvas } = createFittedWaveform(width, [100, 100], { sharp: true, peakTopFillStyle: 'currentColor', waveHeightInPixel: 40.5 })
        const observer = new page.MutationObserver(() => { /* takeRecords() gets the changes */ })

        waveform.draw(50)
        observer.observe(canvas, { attributes: true, childList: true, subtree: true })

        for (let i = 0; i < 60; i++) {
            waveform.draw(50 + (i / 1000))
        }

        assert.equal(observer.takeRecords().length, 0, width)

        waveform.destroy()

    }

})

test('size: a canvas that moved into another container follows the new one', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100])
    const other = document.createElement('div')

    waveform.draw()
    other.style.width = '8px'
    document.body.appendChild(other)
    other.appendChild(canvas)
    waveform.draw()

    assert.equal(canvas.width, 8)

    resize(container, '20px')
    assert.equal(canvas.width, 8)

    resize(other, '11px')
    assert.equal(canvas.width, 11)

    waveform.destroy()

})

test('size: without fitting any more all the peaks get drawn, whatever the width is', () => {

    const { waveform, canvas, container } = createFittedWaveform('5px', [100, 100, 100])

    waveform.draw()
    waveform.setLayoutOptions({ fitContainer: false })
    waveform.draw()
    assert.equal(canvas.width, 8)

    resize(container, '20px')
    assert.equal(canvas.width, 8)

})

test('size: sharp draws in the pixels of the screen and keeps the displayed size', () => {

    setPixelRatio(2)

    const { waveform, canvas } = createWaveform([100, 100], { sharp: true })

    waveform.draw(50)

    assert.deepEqual([canvas.width, canvas.height], [10, 200])
    assert.deepEqual([canvas.style.width, canvas.style.height], ['5px', '100px'])
    assert.deepEqual(row(canvas), [BLUE, BLUE, BLUE, BLUE, CLEAR, CLEAR, RED, RED, RED, RED])
    assert.equal(pixel(canvas, 0, 99), BLUE)
    assert.equal(pixel(canvas, 0, 100), YELLOW)

    waveform.destroy()

})

test('size: sharp has no blurred edges when the pixel ratio is not a whole number', () => {

    for (const ratio of [1.25, 1.5, 1.75, 2.625]) {

        setPixelRatio(ratio)

        // half of 41 pixels is between two pixels of the screen
        const { waveform, canvas } = createWaveform(new Array(200).fill(100), { sharp: true, waveHeightInPixel: 41 })

        waveform.draw()

        const colors = row(canvas)

        assert.deepEqual([...new Set(colors)].sort(), [CLEAR, RED], `ratio ${ratio}`)
        // no peak touches the next one: there are 200 of them
        assert.equal(colors.filter((color, x) => { return color === RED && colors[x - 1] !== RED }).length, 200, `ratio ${ratio}`)
        assert.ok(Math.abs(parseFloat(canvas.style.width) - 599) < 1, canvas.style.width)

        const column = Array.from({ length: canvas.height }, (_, y) => { return pixel(canvas, 0, y) })

        assert.deepEqual([...new Set(column)].sort(), [GREEN, RED].sort(), `ratio ${ratio}`)

        waveform.destroy()

    }

})

test('size: sharp peaks without space between them have no gaps', () => {

    setPixelRatio(1.25)

    const { waveform, canvas } = createWaveform(new Array(50).fill(100), { sharp: true, spaceWidthInPixel: 0 })

    waveform.draw()

    assert.equal(canvas.width, 125)
    assert.deepEqual([...new Set(row(canvas))], [RED])

    waveform.destroy()

})

test('size: sharp does not change how many peaks fit', () => {

    for (const ratio of [1, 1.5, 2]) {

        setPixelRatio(ratio)

        const { waveform, canvas } = createFittedWaveform('300px', [100], { sharp: true })

        waveform.draw()

        const colors = row(canvas)

        assert.equal(colors.filter((color, x) => { return color === RED && colors[x - 1] !== RED }).length, 100, `ratio ${ratio}`)

        waveform.destroy()

    }

})

test('size: another pixel ratio repaints, every time', () => {

    const { waveform, canvas } = createWaveform([100, 100], { sharp: true })

    waveform.draw(100)
    assert.equal(canvas.width, 5)

    setPixelRatio(2)
    assert.equal(canvas.width, 10)
    assert.equal(pixel(canvas, 0, 10), BLUE)

    setPixelRatio(3)
    assert.equal(canvas.width, 15)
    assert.equal(canvas.style.width, '5px')

    // the drawing and its size stay
    waveform.destroy()
    setPixelRatio(1)
    assert.equal(canvas.width, 15)
    assert.equal(canvas.style.width, '5px')

})

test('size: zooming the page repaints, also when only the window reports it', () => {

    const { waveform, canvas } = createWaveform([100, 100], { sharp: true })

    waveform.draw()

    for (const [ratio, width] of [[2, 10], [3, 15]] as const) {
        Object.defineProperty(page, 'devicePixelRatio', { value: ratio, configurable: true })
        page.dispatchEvent(new page.Event('resize'))
        assert.equal(canvas.width, width)
    }

    waveform.destroy()
    Object.defineProperty(page, 'devicePixelRatio', { value: 1, configurable: true })
    page.dispatchEvent(new page.Event('resize'))
    assert.equal(canvas.width, 15)

})

test('size: the coordinates of a gradient are displayed pixels', () => {

    setPixelRatio(2)

    const { waveform, canvas } = createWaveform([100], { sharp: true })
    const gradient = getContext(canvas).createLinearGradient(0, 0, 0, 100)

    gradient.addColorStop(0, '#0000ff')
    gradient.addColorStop(0.2, '#0000ff')
    gradient.addColorStop(0.2, '#ffff00')
    gradient.addColorStop(1, '#ffff00')
    waveform.setLayoutOptions({ peakTopFillStyle: gradient })
    waveform.draw()

    assert.equal(pixel(canvas, 0, 38), BLUE)
    assert.equal(pixel(canvas, 0, 42), YELLOW)

    waveform.destroy()

})

test('size: turning sharp off gives the canvas its own styles back', () => {

    setPixelRatio(2)

    const { waveform, canvas } = createWaveform([100, 100], { sharp: true })

    canvas.style.setProperty('width', '50%', 'important')
    waveform.draw()
    assert.equal(canvas.style.width, '5px')

    waveform.setLayoutOptions({ sharp: false })
    waveform.draw()

    assert.equal(canvas.width, 5)
    assert.equal(canvas.getAttribute('style'), 'width: 50% !important;')

})

test('size: a new waveform on the same canvas is not displayed in the size of the previous one', () => {

    setPixelRatio(2)

    const { waveform, canvas } = createWaveform([100, 100], { sharp: true })

    waveform.draw()
    waveform.destroy()

    new Waveform({ canvasElement: canvas, data: [100, 100, 100], layout: LAYOUT }).draw()

    assert.equal(canvas.width, 8)
    assert.equal(canvas.getAttribute('style'), null)

})
