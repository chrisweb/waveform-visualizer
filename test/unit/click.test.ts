import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, createWaveform, setRenderedRect, click } from './helpers.js'

// 200 peaks, the canvas is 599 pixels wide
const DATA = new Array<number>(200).fill(50)

// a waveform that got drawn, with a click callback that records what it gets
function createClickableWaveform() {

    const { waveform, canvas } = createWaveform(DATA)
    const positions: number[] = []

    waveform.setWaveformClickCallback((clickHorizontalPositionInPercent) => {
        positions.push(clickHorizontalPositionInPercent)
    })

    waveform.draw()

    return { waveform, canvas, positions }

}

test('click: a click in the middle of the canvas calls the callback with 50', () => {

    const { canvas, positions } = createClickableWaveform()

    // the canvas is displayed at its own size, 10 pixels from the left of the page
    setRenderedRect(canvas, 10, canvas.width)
    click(canvas, 10 + (canvas.width / 2))

    assert.deepEqual(positions, [50])

})

test('click: a click on the left edge of the canvas calls the callback with 0', () => {

    const { canvas, positions } = createClickableWaveform()

    setRenderedRect(canvas, 10, canvas.width)
    click(canvas, 10)

    assert.deepEqual(positions, [0])

})

test('click: a click that got handled by the callback is prevented', () => {

    const { canvas } = createClickableWaveform()

    setRenderedRect(canvas, 0, canvas.width)

    const event = click(canvas, 100)

    assert.equal(event.defaultPrevented, true)

})

test('click: without a callback a click does nothing', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw()
    setRenderedRect(canvas, 0, canvas.width)

    const event = click(canvas, 100)

    assert.equal(event.defaultPrevented, false)

})

test('click: on a canvas scaled with css the position is relative to the displayed width', () => {

    const { canvas, positions } = createClickableWaveform()

    // the canvas is 599 pixels wide but displayed 300 pixels wide
    setRenderedRect(canvas, 0, 300)
    click(canvas, 150)
    click(canvas, 300)

    assert.deepEqual(positions, [50, 100])

})

test('click: a click on a canvas that has no displayed width does not call the callback', () => {

    const { canvas, positions } = createClickableWaveform()

    setRenderedRect(canvas, 0, 0)

    const event = click(canvas, 0)

    assert.deepEqual(positions, [])
    assert.equal(event.defaultPrevented, false)

})

test('click: after destroy() a click no longer calls the callback', () => {

    const { waveform, canvas, positions } = createClickableWaveform()

    setRenderedRect(canvas, 0, canvas.width)
    waveform.destroy()
    click(canvas, 100)

    assert.deepEqual(positions, [])

})

test('click: setting the same canvas element again does not add a second click listener', () => {

    const { waveform, canvas, positions } = createClickableWaveform()

    waveform.setCanvasElement(canvas)
    setRenderedRect(canvas, 0, canvas.width)
    click(canvas, 100)

    assert.equal(positions.length, 1)

})

test('click: after another canvas element got set, only clicks on the new one call the callback', () => {

    const { waveform, canvas, positions } = createClickableWaveform()
    const otherCanvas = createCanvas()

    waveform.setCanvasElement(otherCanvas)
    setRenderedRect(canvas, 0, 300)
    setRenderedRect(otherCanvas, 0, 300)
    click(canvas, 75)
    click(otherCanvas, 150)

    assert.deepEqual(positions, [50])

})

test('click: a canvas element that can not be used does not replace the current one', () => {

    const { waveform, canvas, positions } = createClickableWaveform()

    assert.throws(() => {
        waveform.setCanvasElement(null as unknown as HTMLCanvasElement)
    })

    setRenderedRect(canvas, 0, 300)
    click(canvas, 150)

    assert.equal(waveform.getCanvasElement(), canvas)
    assert.deepEqual(positions, [50])

})

test('click: a click outside of the canvas is reported as 0 or 100', () => {

    const { canvas, positions } = createClickableWaveform()

    // a click triggered by a script (canvas.click()) has the position 0 in
    // the page, and the edges of a canvas can be between two pixels
    setRenderedRect(canvas, 100, 300)
    click(canvas, 0)
    click(canvas, 401)

    assert.deepEqual(positions, [0, 100])

})
