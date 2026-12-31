import { test } from 'node:test'
import assert from 'node:assert/strict'
import { captureWarnings, createWaveform, pixel, peakColumn, RED, GREEN, BLUE, YELLOW, CLEAR } from './helpers.js'

test('stereo: the first list is drawn above the line, the second one below', () => {

    const { waveform, canvas } = createWaveform([[100, 0], [0, 100]])

    waveform.draw()

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)
    assert.equal(pixel(canvas, peakColumn(0), 90), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 10), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 90), GREEN)

})

test('stereo: the range colors both channels', () => {

    const { waveform, canvas } = createWaveform([[100, 100], [100, 100]])

    waveform.draw(50)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(0), 90), YELLOW)
    assert.equal(pixel(canvas, peakColumn(1), 10), RED)
    assert.equal(pixel(canvas, peakColumn(1), 90), GREEN)

})

test('stereo: one list in the list is drawn like mono data', () => {

    const { waveform, canvas } = createWaveform([[100, 50]])

    waveform.draw()

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)
    assert.equal(pixel(canvas, peakColumn(0), 90), GREEN)

})

test('stereo: the longer list counts, missing peaks are 0', () => {

    const { waveform, canvas } = createWaveform([[100], [100, 100, 100]])

    waveform.draw()

    assert.equal(canvas.width, 8)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)
    assert.equal(pixel(canvas, peakColumn(2), 10), CLEAR)
    assert.equal(pixel(canvas, peakColumn(2), 90), GREEN)

})

test('stereo: of more than two lists the first two are drawn, with a warning', () => {

    const { waveform, canvas } = createWaveform([])

    const warnings = captureWarnings(() => {
        waveform.setWaveData([[100], [0], [100]])
        waveform.draw()
    })

    assert.deepEqual(warnings, ['only the first two channels get drawn, the wave data has 3'])
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)
    assert.equal(pixel(canvas, peakColumn(0), 90), CLEAR)

})

test('stereo: lists without peaks warn like empty wave data', () => {

    const { waveform } = createWaveform([[], []])

    const warnings = captureWarnings(() => {
        waveform.draw()
    })

    assert.deepEqual(warnings, ['can not draw, peaks array (waveData) is empty'])

})

test('stereo: typed arrays are channels too', () => {

    const { waveform, canvas } = createWaveform([Float32Array.of(100, 0), Float32Array.of(0, 100)] as unknown as number[][])

    waveform.draw()

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)
    assert.equal(pixel(canvas, peakColumn(1), 90), GREEN)

})

test('stereo: the wave data is returned the way it got set', () => {

    const data = [[1, 2], [3, 4]]
    const { waveform } = createWaveform(data)

    assert.equal(waveform.getWaveData(), data)

})

test('stereo: mono data that starts with a missing peak is still mono data', () => {

    const { waveform, canvas } = createWaveform([null as unknown as number, 100])

    waveform.draw()

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 10), RED)
    assert.equal(pixel(canvas, peakColumn(1), 90), GREEN)

})
