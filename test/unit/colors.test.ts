import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Waveform } from '../../src/index.js'
import { captureWarnings, clearCanvas, createCanvas, createWaveform, getContext, page, peakColumn, pixel, setViewport, LAYOUT, RED, GREEN, BLUE, YELLOW, BLACK, CLEAR } from './helpers.js'

const { document } = page

// the default colors of the top peaks: #f222ff and #ffd319
const DEFAULT_TOP = '242,34,255,255'
const DEFAULT_TOP_PROGRESS = '255,211,25,255'

const DATA = [100, 100]

// a canvas inside of an element that is not watched, its text color can
// change without the waveform noticing
function createWrappedWaveform(layout: object): { waveform: Waveform, canvas: HTMLCanvasElement, wrapper: HTMLElement } {

    const { waveform, canvas } = createWaveform(DATA, layout)
    const wrapper = document.createElement('div')

    document.body.appendChild(wrapper)
    wrapper.appendChild(canvas)
    wrapper.style.color = '#0000ff'

    return { waveform, canvas, wrapper }

}

// mutation observers call back after the current code
function nextTurn(): Promise<void> {

    return new Promise((resolve) => { setTimeout(resolve, 0) })

}

test('colors: currentColor is the text color of the canvas element', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor', peakBottomFillStyle: 'CURRENTCOLOR' })

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(0), 90), BLUE)

    // its own text color counts more than the one of the elements around it
    canvas.style.color = '#ffff00'
    waveform.draw(0, true)

    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)
    assert.equal(wrapper.style.color, 'rgb(0, 0, 255)')

})

test('colors: a css variable', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'var(--wave)', peakBottomFillStyle: 'var(--none, #ffff00)' })

    wrapper.style.setProperty('--wave', '#0000ff')
    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(0), 90), YELLOW)

})

test('colors: reading a color leaves nothing behind in the canvas element', () => {

    const { waveform, canvas } = createWrappedWaveform({ peakTopFillStyle: 'var(--wave, red)' })
    const before = canvas.outerHTML

    waveform.draw()
    canvas.width = 300
    canvas.height = 150

    assert.equal(canvas.childNodes.length, 0)
    assert.equal(canvas.getAttribute('style'), null)
    assert.equal(before.includes('style'), false)

})

test('colors: a color that can not be used is replaced by the default color, with one warning', () => {

    for (const color of ['nonsense(1)', 'var(--missing)', 'var(--broken)']) {

        const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: color, peakTopProgressFillStyle: color })

        wrapper.style.setProperty('--broken', 'nonsense(1)')

        const warnings = captureWarnings(() => {
            waveform.draw(0)
            waveform.draw(50)
            waveform.draw(50, true)
        })

        // the played and the upcoming peaks are still different
        assert.equal(pixel(canvas, peakColumn(0), 10), DEFAULT_TOP_PROGRESS, color)
        assert.equal(pixel(canvas, peakColumn(1), 10), DEFAULT_TOP, color)
        assert.deepEqual(warnings, [`the color "${color}" can not be used, the default color gets drawn instead`])

    }

})

test('colors: on a canvas outside of the document only the colors of the page have to wait', () => {

    const canvas = document.createElement('canvas')
    const waveform = new Waveform({ canvasElement: canvas, data: DATA, layout: { ...LAYOUT, peakTopFillStyle: 'currentColor' } })

    const warnings = captureWarnings(() => {
        waveform.draw()
    })

    assert.deepEqual(warnings, [])
    assert.equal(pixel(canvas, peakColumn(0), 10), DEFAULT_TOP)
    assert.equal(pixel(canvas, peakColumn(0), 90), GREEN)

    const wrapper = document.createElement('div')

    wrapper.style.color = '#0000ff'
    wrapper.appendChild(canvas)
    document.body.appendChild(wrapper)
    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

})

test('colors: a gradient is used as it is', () => {

    const canvas = createCanvas()
    const gradient = getContext(canvas).createLinearGradient(0, 0, 0, 100)

    gradient.addColorStop(0, '#0000ff')
    gradient.addColorStop(1, '#0000ff')

    const waveform = new Waveform({ canvasElement: canvas, data: DATA, layout: { ...LAYOUT, peakTopFillStyle: gradient } })

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(0), 90), GREEN)

})

test('colors: the opacity only changes the peaks that did not get played yet', () => {

    const { waveform, canvas } = createWaveform(DATA, { peakOpacityPercentage: 50 })

    waveform.draw(50)

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
    assert.equal(pixel(canvas, peakColumn(0), 90), YELLOW)

    for (const y of [10, 90]) {
        const alpha = Number(pixel(canvas, peakColumn(1), y).split(',')[3])
        assert.ok(alpha >= 127 && alpha <= 128, `the alpha value is ${alpha}`)
    }

})

test('colors: the opacity does not change the background', () => {

    const { waveform, canvas } = createWaveform([0, 100], { peakOpacityPercentage: 0, waveBackgroundFillStyle: '#000000' })

    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), BLACK)
    assert.equal(pixel(canvas, peakColumn(1), 10), BLACK)

})

test('colors: a theme switch on the html or the body element repaints with the last range', async () => {

    for (const element of [document.documentElement, document.body]) {

        const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })

        waveform.draw(50)
        wrapper.style.color = '#ffff00'
        element.classList.toggle('dark')
        await nextTurn()

        assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)
        assert.equal(pixel(canvas, peakColumn(1), 10), YELLOW)

        waveform.destroy()

    }

})

test('colors: a change of the page that changes no color does not repaint', async () => {

    const { waveform, canvas } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })

    waveform.draw()
    clearCanvas(canvas)
    document.documentElement.classList.toggle('dark')
    await nextTurn()

    assert.equal(pixel(canvas, peakColumn(0), 10), CLEAR)

    waveform.destroy()

})

test('colors: a switch of the color scheme of the system repaints', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })

    waveform.draw()
    wrapper.style.color = '#ffff00'
    setViewport({ 'prefers-color-scheme': 'dark' })

    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)

    waveform.destroy()
    setViewport()

})

test('colors: the end of a color transition around the canvas repaints', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })
    const elsewhere = document.createElement('div')

    document.body.appendChild(elsewhere)
    waveform.draw()
    wrapper.style.color = '#ffff00'

    elsewhere.dispatchEvent(new page.Event('transitionend', { bubbles: true }))
    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

    wrapper.dispatchEvent(new page.Event('transitionend', { bubbles: true }))
    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)

    waveform.destroy()

})

test('colors: a color transition around the shadow root of the canvas repaints', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })
    const host = document.createElement('div')

    wrapper.appendChild(host)
    host.attachShadow({ mode: 'open' }).appendChild(canvas)
    canvas.style.color = '#0000ff'
    waveform.draw()
    canvas.style.color = '#ffff00'
    wrapper.dispatchEvent(new page.Event('transitionend', { bubbles: true }))

    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)

    waveform.destroy()

})

test('colors: nothing repaints before the first draw or after destroy', async () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })

    document.documentElement.classList.toggle('dark')
    await nextTurn()

    // the size of a canvas nobody painted on
    assert.equal(canvas.width, 300)

    waveform.draw()
    waveform.destroy()
    wrapper.style.color = '#ffff00'
    document.documentElement.classList.toggle('dark')
    wrapper.dispatchEvent(new page.Event('transitionend', { bubbles: true }))
    setViewport({ 'prefers-color-scheme': 'dark' })
    setViewport()
    await nextTurn()

    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

    // the host can still draw, but that does not start watching again
    waveform.draw(0, true)
    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)

    wrapper.style.color = '#0000ff'
    document.documentElement.classList.toggle('dark')
    await nextTurn()

    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)

})

test('colors: a theme switch after the wave data got removed paints nothing', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })

    waveform.draw()
    waveform.setWaveData([])
    wrapper.style.color = '#ffff00'
    wrapper.dispatchEvent(new page.Event('transitionend', { bubbles: true }))

    assert.equal(canvas.width, 5)
    assert.equal(pixel(canvas, peakColumn(0), 10), BLUE)

    waveform.destroy()

})

test('colors: new layout options read the colors of the page again', () => {

    const { waveform, canvas, wrapper } = createWrappedWaveform({ peakTopFillStyle: 'currentColor' })

    waveform.draw()
    wrapper.style.color = '#ffff00'
    waveform.setLayoutOptions({ peakTopFillStyle: 'currentColor' })
    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), YELLOW)

    // colors that do not come from the page any more
    waveform.setLayoutOptions({ peakTopFillStyle: '#ff0000' })
    waveform.draw()

    assert.equal(pixel(canvas, peakColumn(0), 10), RED)

    waveform.destroy()

})
