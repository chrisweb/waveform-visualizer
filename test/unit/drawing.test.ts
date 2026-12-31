import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Waveform } from '../../src/index.js'
import { createCanvas, createWaveform, pixel, peakColumn, clearCanvas, captureWarnings, LAYOUT, RED, GREEN, BLUE, YELLOW, BLACK, CLEAR, page } from './helpers.js'

// four peaks: a full one, a half one, an empty one, a full one
const DATA = [100, 50, 0, 100]

test('drawing: the canvas width is the sum of the peaks and of the spaces between them', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw()

    // 4 peaks of 2 pixels and 3 spaces of 1 pixel
    assert.equal(canvas.width, 11)

})

test('drawing: 200 peaks with the default widths need 599 pixels', () => {

    const { waveform, canvas } = createWaveform(new Array<number>(200).fill(50))

    waveform.draw()

    assert.equal(canvas.width, 599)

})

test('drawing: the canvas height is the wave height', () => {

    const { waveform, canvas } = createWaveform(DATA, { waveHeightInPixel: 40 })

    waveform.draw()

    assert.equal(canvas.height, 40)

})

test('drawing: a peak of 100 fills the whole height, the top half and the bottom half in their colors', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 0), RED)
    assert.equal(pixel(canvas, peakColumn(0), 49), RED)
    assert.equal(pixel(canvas, peakColumn(0), 50), GREEN)
    assert.equal(pixel(canvas, peakColumn(0), 99), GREEN)

})

test('drawing: a peak of 50 fills half of the top and half of the bottom, from the middle', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(1), 24), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 25), RED)
    assert.equal(pixel(canvas, peakColumn(1), 49), RED)
    assert.equal(pixel(canvas, peakColumn(1), 50), GREEN)
    assert.equal(pixel(canvas, peakColumn(1), 74), GREEN)
    assert.equal(pixel(canvas, peakColumn(1), 75), CLEAR)

})

test('drawing: a peak of 0 paints nothing', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(2), 49), CLEAR)
    assert.equal(pixel(canvas, peakColumn(2), 50), CLEAR)

})

test('drawing: with a top percentage of 100 the peaks only go up', () => {

    const { waveform, canvas } = createWaveform(DATA, { waveTopPercentage: 100 })

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 0), RED)
    assert.equal(pixel(canvas, peakColumn(0), 99), RED)
    assert.equal(pixel(canvas, peakColumn(1), 49), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 50), RED)

})

test('drawing: with a top percentage of 0 the peaks only go down', () => {

    const { waveform, canvas } = createWaveform(DATA, { waveTopPercentage: 0 })

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 0), GREEN)
    assert.equal(pixel(canvas, peakColumn(0), 99), GREEN)
    assert.equal(pixel(canvas, peakColumn(1), 49), GREEN)
    assert.equal(pixel(canvas, peakColumn(1), 50), CLEAR)

})

test('drawing: with a top percentage of 70 the middle is at 70% of the height', () => {

    const { waveform, canvas } = createWaveform(DATA, { waveTopPercentage: 70 })

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 69), RED)
    assert.equal(pixel(canvas, peakColumn(0), 70), GREEN)
    // the half peak: 35 pixels up and 15 pixels down from the middle
    assert.equal(pixel(canvas, peakColumn(1), 34), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 35), RED)
    assert.equal(pixel(canvas, peakColumn(1), 84), GREEN)
    assert.equal(pixel(canvas, peakColumn(1), 85), CLEAR)

})

test('drawing: the background color fills the canvas behind the peaks', () => {

    const { waveform, canvas } = createWaveform(DATA, { waveBackgroundFillStyle: '#000000' })

    waveform.draw()

    // above the half peak, in the empty peak, and the peak itself
    assert.equal(pixel(canvas, peakColumn(1), 10), BLACK)
    assert.equal(pixel(canvas, peakColumn(2), 50), BLACK)
    assert.equal(pixel(canvas, peakColumn(1), 30), RED)

})

test('drawing: the peaks before the range are painted in the progress colors', () => {

    const { waveform, canvas } = createWaveform(DATA)

    // 50% of four peaks: the first two
    waveform.draw(50)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(0), 90), YELLOW)
    assert.equal(pixel(canvas, peakColumn(1), 30), BLUE)
    assert.equal(pixel(canvas, peakColumn(1), 60), YELLOW)
    assert.equal(pixel(canvas, peakColumn(3), 10), RED)
    assert.equal(pixel(canvas, peakColumn(3), 90), GREEN)

})

test('drawing: a range of 100 paints every peak in the progress colors', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(100)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(3), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(3), 90), YELLOW)

})

test('drawing: without a range no peak is painted in the progress colors', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), RED)
    assert.equal(pixel(canvas, peakColumn(3), 90), GREEN)

})

test('drawing: fill styles that are not set fall back to the default colors', () => {

    const { waveform, canvas } = createWaveform(DATA, {
        waveBackgroundFillStyle: undefined,
        peakTopFillStyle: undefined,
        peakBottomFillStyle: undefined,
        peakTopProgressFillStyle: undefined,
        peakBottomProgressFillStyle: undefined,
    })

    waveform.draw(50)

    // progress: #ffd319 and #ff901f, the others: #f222ff and #ff2975
    assert.equal(pixel(canvas, peakColumn(0), 10), '255,211,25,255')
    assert.equal(pixel(canvas, peakColumn(0), 90), '255,144,31,255')
    assert.equal(pixel(canvas, peakColumn(3), 10), '242,34,255,255')
    assert.equal(pixel(canvas, peakColumn(3), 90), '255,41,117,255')
    assert.equal(pixel(canvas, peakColumn(2), 50), CLEAR)

})

test('drawing: without peaks draw() warns and leaves the canvas as it is', () => {

    const { waveform, canvas } = createWaveform([])

    const warnings = captureWarnings(() => {
        waveform.draw()
    })

    assert.deepEqual(warnings, ['can not draw, peaks array (waveData) is empty'])
    // the size of a canvas nothing was drawn on
    assert.equal(canvas.width, 300)
    assert.equal(canvas.height, 150)

})

test('drawing: a range below 0 or above 100 warns and draws nothing', () => {

    const { waveform, canvas } = createWaveform(DATA)

    const warnings = captureWarnings(() => {
        waveform.draw(-1)
        waveform.draw(101)
    })

    assert.deepEqual(warnings, ['range value must be >= 0 and <= 100', 'range value must be >= 0 and <= 100'])
    assert.equal(canvas.width, 300)

})

test('drawing: a range of exactly 0 or 100 does not warn', () => {

    const { waveform } = createWaveform(DATA)

    const warnings = captureWarnings(() => {
        waveform.draw(0)
        waveform.draw(100)
    })

    assert.deepEqual(warnings, [])

})

test('drawing: drawing the same range again does not repaint', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    clearCanvas(canvas)
    waveform.draw(0)

    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

})

test('drawing: a range that covers the same number of peaks does not repaint', () => {

    const { waveform, canvas } = createWaveform(DATA)

    // 50% and 55% of four peaks are both two peaks
    waveform.draw(50)
    clearCanvas(canvas)
    waveform.draw(55)

    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

})

test('drawing: force repaints the same range', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    clearCanvas(canvas)
    waveform.draw(0, true)

    assert.equal(pixel(canvas, peakColumn(0), 10), RED)

})

test('drawing: another range repaints', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    clearCanvas(canvas)
    waveform.draw(50)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

})

test('drawing: new wave data repaints the same range', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    waveform.setWaveData([0, 100])
    waveform.draw(0)

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)
    assert.equal(pixel(canvas, peakColumn(1), 10), RED)

})

test('drawing: peak values that are not between 0 and 100 do not make draw() fail', () => {

    const { waveform, canvas } = createWaveform([150, -20, NaN])

    assert.doesNotThrow(() => {
        waveform.draw()
    })

    assert.equal(canvas.width, 8)

})

test('drawing: layout numbers that make no sense do not make draw() fail', () => {

    const layouts = [
        { peakWidthInPixel: 0 },
        { spaceWidthInPixel: -1 },
        { waveTopPercentage: 150 },
        { waveHeightInPixel: 0 },
    ]

    for (const layout of layouts) {

        const { waveform } = createWaveform(DATA, layout)

        assert.doesNotThrow(() => {
            waveform.draw()
        }, `draw() failed with the layout ${JSON.stringify(layout)}`)

    }

})

test('drawing: a new canvas element gets painted by the next draw, also when the range is the same', () => {

    const { waveform } = createWaveform(DATA)
    const otherCanvas = createCanvas()

    waveform.draw(0)
    waveform.setCanvasElement(otherCanvas)
    waveform.draw(0)

    assert.equal(otherCanvas.width, 11)
    assert.equal(pixel(otherCanvas, peakColumn(0), 10), RED)

})

test('drawing: without a canvas element draw() warns and does not fail', () => {

    const waveform = new Waveform({ data: [1, 2] })
    let warnings: string[] = []

    assert.doesNotThrow(() => {
        warnings = captureWarnings(() => {
            waveform.draw()
        })
    })

    assert.deepEqual(warnings, ['can not draw, no canvas element set'])

})

test('drawing: new layout options show at the next draw, also when the range is the same', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    waveform.setLayoutOptions({ peakTopFillStyle: '#0000ff' })
    waveform.draw(0)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

})

// the color of every pixel of one row of the canvas, from left to right
function row(canvas: HTMLCanvasElement, y: number): string[] {

    return Array.from({ length: canvas.width }, (_, x) => { return pixel(canvas, x, y) })

}

test('drawing: the first peak starts at the left edge of the canvas and the last peak is complete', () => {

    const { waveform, canvas } = createWaveform([100, 100, 100, 100])

    waveform.draw()

    // 4 peaks of 2 pixels with 1 pixel of space between them
    assert.deepEqual(row(canvas, 10), [RED, RED, CLEAR, RED, RED, CLEAR, RED, RED, CLEAR, RED, RED])

})

test('drawing: peaks that are 1 pixel wide are sharp', () => {

    const { waveform, canvas } = createWaveform([100, 100, 100, 100], { peakWidthInPixel: 1 })

    waveform.draw()

    assert.deepEqual(row(canvas, 10), [RED, CLEAR, RED, CLEAR, RED, CLEAR, RED])

})

test('drawing: peaks that are 3 pixels wide are sharp', () => {

    const { waveform, canvas } = createWaveform([100, 100], { peakWidthInPixel: 3 })

    waveform.draw()

    assert.deepEqual(row(canvas, 10), [RED, RED, RED, CLEAR, RED, RED, RED])

})

test('drawing: a peak width and a space width given as strings are drawn like numbers', () => {

    // the options are typed as numbers, but javascript code can pass the
    // value of an input field or of an html attribute
    const { waveform, canvas } = createWaveform([100, 100, 100, 100], {
        peakWidthInPixel: '2' as unknown as number,
        spaceWidthInPixel: '1' as unknown as number,
    })

    waveform.draw()

    assert.equal(canvas.width, 11)
    assert.deepEqual(row(canvas, 10), [RED, RED, CLEAR, RED, RED, CLEAR, RED, RED, CLEAR, RED, RED])

})

test('drawing: the range gets rounded to the nearest number of peaks', () => {

    const { waveform, canvas } = createWaveform([100, 100, 100, 100])

    // 40% of four peaks is 1.6 peaks: two peaks
    waveform.draw(40)

    assert.equal(pixel(canvas, peakColumn(1), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(2), 10), RED)

    // 30% of four peaks is 1.2 peaks: one peak
    waveform.draw(30)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(1), 10), RED)

})

test('drawing: a range that is not a number is drawn like a range of 0', () => {

    const { waveform, canvas } = createWaveform(DATA)

    // the progress of a song whose duration is not known yet: 0 / NaN * 100
    const warnings = captureWarnings(() => {
        waveform.draw(NaN)
    })

    assert.deepEqual(warnings, [])
    assert.equal(canvas.width, 11)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)

})

test('drawing: a range that is not a number does not repaint on every call', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(NaN)
    clearCanvas(canvas)
    waveform.draw(NaN)

    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

})

test('drawing: layout options that did not change do not repaint', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    clearCanvas(canvas)
    waveform.setLayoutOptions({ ...LAYOUT })
    waveform.draw(0)

    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

})

test('drawing: one changed layout option among unchanged ones repaints', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)
    waveform.setLayoutOptions({ ...LAYOUT, peakBottomFillStyle: '#0000ff' })
    waveform.draw(0)

    assert.equal(pixel(canvas, peakColumn(0), 90), BLUE)

})

test('drawing: a layout object that got changed and passed again repaints', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw(0)

    // the options are typed as readonly, javascript code can change them
    const layout = waveform.getLayoutOptions() as { peakTopFillStyle: string }

    layout.peakTopFillStyle = '#0000ff'
    waveform.setLayoutOptions(layout)
    waveform.draw(0)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

})

test('drawing: a canvas in a document without a window gets painted', () => {

    // the content of a template belongs to such a document, like the one of a
    // removed iframe
    const template = page.document.createElement('template')

    template.innerHTML = '<div style="width: 300px"><canvas></canvas></div>'

    const canvas = template.content.querySelector('canvas')!
    const waveform = new Waveform({ canvasElement: canvas, data: DATA, layout: { ...LAYOUT, peakBottomFillStyle: 'currentColor', sharp: true } })

    waveform.draw()

    assert.equal(canvas.width, 11)
    assert.equal(pixel(canvas, peakColumn(0), 10), RED)

    // there is no layout: like a hidden container
    waveform.setLayoutOptions({ fitContainer: true })

    assert.doesNotThrow(() => { waveform.draw() })

    waveform.destroy()

})

test('drawing: a range given as a string is drawn like a number', () => {

    const { waveform, canvas } = createWaveform(DATA)

    waveform.draw('50' as unknown as number)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(3), 10), RED)

})

test('drawing: missing wave data warns like empty wave data', () => {

    for (const missing of [null, undefined]) {

        const { waveform } = createWaveform(DATA)

        // a song that has no peaks
        waveform.setWaveData(missing as unknown as number[])

        const warnings = captureWarnings(() => {
            waveform.draw()
        })

        assert.deepEqual(warnings, ['can not draw, peaks array (waveData) is empty'])
        assert.deepEqual(waveform.getWaveData(), [])

    }

})
