import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Waveform } from '../../src/index.js'
import { createCanvas, createWaveform, pixel, peakColumn, LAYOUT, RED } from './helpers.js'

test('options: a waveform can be created without options', () => {

    const waveform = new Waveform()

    assert.deepEqual(waveform.getWaveData(), [])
    assert.equal(waveform.getWaveformClickCallback(), null)

})

test('options: the constructor applies the canvas element, the data, the layout and the click callback', () => {

    const canvas = createCanvas()
    const data = [100, 50]
    const callback = () => { /* not used */ }

    const waveform = new Waveform({
        canvasElement: canvas,
        data: data,
        layout: { ...LAYOUT, waveHeightInPixel: 40 },
        waveformClickCallback: callback,
    })

    assert.equal(waveform.getCanvasElement(), canvas)
    assert.equal(waveform.getWaveData(), data)
    assert.equal(waveform.getLayoutOptions().waveHeightInPixel, 40)
    assert.equal(waveform.getWaveformClickCallback(), callback)

})

test('options: the canvas element can be set after the creation', () => {

    const canvas = createCanvas()
    const waveform = new Waveform({ data: [100], layout: { ...LAYOUT } })

    waveform.setCanvasElement(canvas)
    waveform.draw()

    assert.equal(waveform.getCanvasElement(), canvas)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)

})

test('options: the wave data can be replaced', () => {

    const { waveform } = createWaveform([1, 2, 3])
    const data = [4, 5]

    waveform.setWaveData(data)

    assert.equal(waveform.getWaveData(), data)

})

test('options: the click callback can be replaced', () => {

    const { waveform } = createWaveform([1, 2, 3])
    const callback = () => { /* not used */ }

    waveform.setWaveformClickCallback(callback)

    assert.equal(waveform.getWaveformClickCallback(), callback)

})

test('options: new layout options get merged into the current ones', () => {

    const { waveform } = createWaveform([1, 2, 3])

    waveform.setLayoutOptions({ peakWidthInPixel: 4, peakTopFillStyle: 'blue' })

    const layout = waveform.getLayoutOptions()

    assert.equal(layout.peakWidthInPixel, 4)
    assert.equal(layout.peakTopFillStyle, 'blue')
    // the options that were not passed keep their value
    assert.equal(layout.spaceWidthInPixel, 1)
    assert.equal(layout.peakBottomFillStyle, '#00ff00')

})

test('options: the peak width and the space width change the canvas width', () => {

    const { waveform, canvas } = createWaveform([100, 100, 100], { peakWidthInPixel: 4, spaceWidthInPixel: 2 })

    waveform.draw()

    // 3 peaks of 4 pixels and 2 spaces of 2 pixels
    assert.equal(canvas.width, 16)

})

test('options: setting no canvas element is an error', () => {

    const waveform = new Waveform()

    assert.throws(() => {
        waveform.setCanvasElement(null as unknown as HTMLCanvasElement)
    }, { message: 'No element to get context from' })

})

test('options: a canvas element without a 2D context is an error', () => {

    const waveform = new Waveform()
    const canvas = createCanvas()

    canvas.getContext = () => { return null }

    assert.throws(() => {
        waveform.setCanvasElement(canvas)
    }, { message: 'No context found' })

})

test('options: destroy() on a waveform with a canvas does not fail', () => {

    const { waveform } = createWaveform([1, 2, 3])

    assert.doesNotThrow(() => {
        waveform.destroy()
    })

})

test('options: destroy() on a waveform without a canvas does not fail', () => {

    const waveform = new Waveform()

    assert.doesNotThrow(() => {
        waveform.destroy()
    })

})

test('options: destroy() can be called twice', () => {

    const { waveform } = createWaveform([1, 2, 3])

    assert.doesNotThrow(() => {
        waveform.destroy()
        waveform.destroy()
    })

})
