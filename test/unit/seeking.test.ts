import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Waveform } from '../../src/index.js'
import type { IWaveCoreOptions, IWaveSliderOptions } from '../../src/index.js'
import { captureWarnings, click, createCanvas, page, peakColumn, pixel, pointer, pressKey, setRenderedRect, LAYOUT, RED, BLUE } from './helpers.js'

const SLIDER: IWaveSliderOptions = { label: 'Seek' }

// a waveform with 10 peaks, displayed from 100 to 200 in the page: every pixel
// is one percent. positions: what the callback got
function createSeekableWaveform(options: IWaveCoreOptions = {}): { waveform: Waveform, canvas: HTMLCanvasElement, positions: number[] } {

    const canvas = createCanvas()
    const positions: number[] = []

    const waveform = new Waveform({
        canvasElement: canvas,
        data: new Array(10).fill(100),
        layout: LAYOUT,
        waveformClickCallback: (position) => { positions.push(position) },
        ...options,
    })

    setRenderedRect(canvas, 100, 100)

    return { waveform, canvas, positions }

}

// how many of the 10 peaks are painted as played
function playedPeaks(canvas: HTMLCanvasElement): number {

    return Array.from({ length: 10 }, (_, index) => { return pixel(canvas, peakColumn(index), 10) }).filter((color) => { return color === BLUE }).length

}

test('seeking: dragging and the slider are off by default', () => {

    const { waveform, canvas, positions } = createSeekableWaveform()
    const before = canvas.outerHTML

    assert.equal(waveform.getDragToSeek(), false)
    assert.equal(waveform.getSlider(), null)

    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 150)
    pointer(canvas, 'pointerup', 150)
    pressKey(canvas, 'ArrowRight')

    assert.deepEqual(positions, [])
    assert.equal(canvas.outerHTML, before)

})

test('drag: the waveform follows the pointer, the callback gets called once at the end', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    assert.equal(playedPeaks(canvas), 1)

    pointer(canvas, 'pointermove', 150)
    assert.equal(playedPeaks(canvas), 5)

    pointer(canvas, 'pointermove', 170)
    assert.equal(playedPeaks(canvas), 7)
    assert.deepEqual(positions, [])

    pointer(canvas, 'pointerup', 180)
    assert.equal(playedPeaks(canvas), 8)
    assert.deepEqual(positions, [80])

    // the pointer is not pressed any more
    pointer(canvas, 'pointermove', 130)
    pointer(canvas, 'pointerup', 130)
    assert.equal(playedPeaks(canvas), 8)
    assert.deepEqual(positions, [80])

    // the player goes on
    waveform.draw(90)
    assert.equal(playedPeaks(canvas), 9)

})

test('drag: a position outside of the canvas is 0 or 100', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(50)

    for (const [clientX, played] of [[20, 0], [900, 10]]) {
        pointer(canvas, 'pointerdown', 150)
        pointer(canvas, 'pointermove', clientX)
        assert.equal(playedPeaks(canvas), played)
        pointer(canvas, 'pointerup', clientX)
    }

    assert.deepEqual(positions, [0, 100])

})

test('drag: a press that does not move is a click', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 150)
    pointer(canvas, 'pointermove', 152)
    pointer(canvas, 'pointerup', 152)

    assert.equal(playedPeaks(canvas), 1)
    assert.deepEqual(positions, [])

    click(canvas, 152, 1)
    assert.deepEqual(positions, [52])

})

test('drag: the click that ends a drag does not count, the next one does', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 150)
    pointer(canvas, 'pointerup', 150)
    click(canvas, 150, 1)
    assert.deepEqual(positions, [50])

    // of a script or a screen reader
    click(canvas, 170)
    assert.deepEqual(positions, [50, 70])

    pointer(canvas, 'pointerdown', 130)
    pointer(canvas, 'pointerup', 130)
    click(canvas, 130, 1)
    assert.deepEqual(positions, [50, 70, 30])

})

test('drag: a touch without a click at the end does not swallow the next click', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120, { pointerType: 'touch' })
    pointer(canvas, 'pointermove', 150, { pointerType: 'touch' })
    pointer(canvas, 'pointerup', 150, { pointerType: 'touch' })

    pointer(canvas, 'pointerdown', 170, { pointerType: 'touch' })
    pointer(canvas, 'pointerup', 170, { pointerType: 'touch' })
    click(canvas, 170, 1)

    assert.deepEqual(positions, [50, 70])

})

test('drag: the progress of the player waits until the drag is over', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    waveform.draw(30)
    waveform.draw(30, true)
    assert.equal(playedPeaks(canvas), 7)

    // back to the player
    pressKey(page.document.body, 'Escape')
    assert.equal(playedPeaks(canvas), 3)

    // the button is still pressed
    pointer(canvas, 'pointermove', 180)
    pointer(canvas, 'pointerup', 180)
    click(canvas, 180, 1)
    assert.equal(playedPeaks(canvas), 3)
    assert.deepEqual(positions, [])

})

test('drag: after a seek the player is at the new position, also when it is paused and does not draw', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true, slider: SLIDER })

    waveform.draw(10)

    // by a drag, by a key, and by a click
    for (const [seek, played] of [
        [() => { pointer(canvas, 'pointerdown', 120); pointer(canvas, 'pointermove', 180); pointer(canvas, 'pointerup', 180) }, 8],
        [() => { pressKey(canvas, 'End') }, 10],
        [() => { click(canvas, 130) }, 3],
    ] as const) {

        seek()
        pointer(canvas, 'pointerdown', 120)
        pointer(canvas, 'pointermove', 150)
        assert.equal(playedPeaks(canvas), 5)
        pointer(canvas, 'pointercancel', 150)
        assert.equal(playedPeaks(canvas), played)

    }

    assert.deepEqual(positions, [80, 100, 30])

})

test('drag: a pointer that got released without telling the canvas does not drag any more', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    // the canvas got removed from the page during the drag: the document gets
    // the event
    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 150)
    page.document.dispatchEvent(new page.PointerEvent('lostpointercapture', { pointerId: 1 }))
    assert.equal(playedPeaks(canvas), 1)

    // nobody got an event
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 150)
    pointer(canvas, 'pointermove', 170, { buttons: 0 })
    assert.equal(playedPeaks(canvas), 1)
    waveform.draw(20)
    assert.equal(playedPeaks(canvas), 2)
    assert.deepEqual(positions, [])

})

test('drag: a short move is already a drag', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 150)
    pointer(canvas, 'pointermove', 154)
    pointer(canvas, 'pointerup', 154)

    assert.deepEqual(positions, [54])

    // a click of a script counts, also right after a drag
    click(canvas, 170)
    assert.deepEqual(positions, [54, 70])

})

test('drag: a waveform that gets created again by the callback does not report the drag twice', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })
    const report = (position: number) => { positions.push(position) }

    // like a component whose effect depends on something the seek changes
    waveform.setWaveformClickCallback((position) => {
        report(position)
        waveform.destroy()
        new Waveform({ canvasElement: canvas, data: [100], layout: LAYOUT, dragToSeek: true, waveformClickCallback: report }).draw()
    })
    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 150)
    pointer(canvas, 'pointerup', 150)
    click(canvas, 150, 1)

    assert.deepEqual(positions, [50])

})

test('drag: turning it off during a drag goes back to the player', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 150)
    waveform.setDragToSeek(false)

    assert.equal(playedPeaks(canvas), 1)
    assert.deepEqual(positions, [])

})

test('drag: other keys do not end it, and Escape is for the page when nothing gets dragged', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })
    const keys: string[] = []

    page.document.body.addEventListener('keydown', (event) => { keys.push(event.key) })
    waveform.draw(10)

    pressKey(page.document.body, 'Escape')
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    pressKey(page.document.body, 'a')
    // a dialog around the waveform must not close
    assert.equal(pressKey(page.document.body, 'Escape').defaultPrevented, true)
    pressKey(page.document.body, 'Escape')

    assert.deepEqual(keys, ['Escape', 'a', 'Escape'])
    assert.deepEqual(positions, [])

})

test('drag: when the browser takes over the pointer the waveform goes back', () => {

    for (const type of ['pointercancel', 'lostpointercapture']) {

        const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

        waveform.draw(10)
        pointer(canvas, 'pointerdown', 120)
        pointer(canvas, 'pointermove', 170)
        pointer(canvas, type, 170)
        assert.equal(playedPeaks(canvas), 1)

        waveform.draw(20)
        assert.equal(playedPeaks(canvas), 2)
        assert.deepEqual(positions, [])

    }

})

test('drag: a cancelled drag before the first draw goes back to the start', () => {

    const { canvas, positions } = createSeekableWaveform({ dragToSeek: true, slider: SLIDER })

    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    assert.equal(canvas.getAttribute('aria-valuenow'), '70')

    pointer(canvas, 'pointercancel', 170)
    assert.equal(canvas.getAttribute('aria-valuenow'), '0')
    assert.deepEqual(positions, [])

})

test('drag: only the main button of the first pointer drags', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)

    for (const options of [{ button: 2 }, { isPrimary: false }]) {
        pointer(canvas, 'pointerdown', 120, options)
        pointer(canvas, 'pointermove', 170, options)
        pointer(canvas, 'pointerup', 170, options)
    }

    // a second finger does not move what the first one holds
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170, { pointerId: 2 })
    pointer(canvas, 'pointerup', 170, { pointerId: 2 })
    pointer(canvas, 'pointercancel', 170, { pointerId: 2 })
    assert.equal(playedPeaks(canvas), 1)

    pointer(canvas, 'pointermove', 150)
    pointer(canvas, 'pointerup', 150)
    assert.deepEqual(positions, [50])

})

test('drag: without a callback, or on a canvas that is not displayed, nothing happens', () => {

    const withoutCallback = createSeekableWaveform({ dragToSeek: true, waveformClickCallback: undefined })
    const notDisplayed = createSeekableWaveform({ dragToSeek: true })

    setRenderedRect(notDisplayed.canvas, 0, 0)

    for (const { waveform, canvas, positions } of [withoutCallback, notDisplayed]) {
        waveform.draw(10)
        pointer(canvas, 'pointerdown', 120)
        pointer(canvas, 'pointermove', 170)
        pointer(canvas, 'pointerup', 170)
        assert.equal(playedPeaks(canvas), 1)
        assert.deepEqual(positions, [])
    }

})

test('drag: a canvas that disappears while it gets dragged reports the last position', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    setRenderedRect(canvas, 0, 0)
    pointer(canvas, 'pointerup', 180)

    assert.deepEqual(positions, [70])

})

test('drag: without peaks it still reports the position, without warnings', () => {

    const { canvas, positions } = createSeekableWaveform({ dragToSeek: true, data: [] })

    const warnings = captureWarnings(() => {
        pointer(canvas, 'pointerdown', 120)
        pointer(canvas, 'pointermove', 170)
        pointer(canvas, 'pointerup', 170)
    })

    assert.deepEqual(warnings, [])
    assert.deepEqual(positions, [70])

})

test('drag: it can be turned on and off, the canvas gets its own styles back', () => {

    const { waveform, canvas, positions } = createSeekableWaveform()

    canvas.style.setProperty('touch-action', 'none')

    const before = canvas.outerHTML

    waveform.setDragToSeek(true)
    assert.equal(waveform.getDragToSeek(), true)
    // the page still scrolls vertically when the touch starts on the waveform
    assert.equal(canvas.style.getPropertyValue('touch-action'), 'pan-y')
    assert.equal(canvas.style.getPropertyValue('user-select'), 'none')

    waveform.setDragToSeek(false)
    assert.equal(waveform.getDragToSeek(), false)
    assert.equal(canvas.outerHTML, before)

    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    pointer(canvas, 'pointerup', 170)
    assert.deepEqual(positions, [])

})

test('drag: turning it on twice reports a drag once', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ dragToSeek: true })

    waveform.setDragToSeek(true)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    pointer(canvas, 'pointerup', 170)

    assert.deepEqual(positions, [70])

})

test('slider: the canvas gets the role, the name and the values of a slider', () => {

    const { waveform, canvas } = createSeekableWaveform({ slider: SLIDER })

    assert.equal(waveform.getSlider(), SLIDER)
    assert.equal(canvas.getAttribute('role'), 'slider')
    assert.equal(canvas.getAttribute('tabindex'), '0')
    assert.equal(canvas.getAttribute('aria-label'), 'Seek')
    assert.equal(canvas.getAttribute('aria-valuemin'), '0')
    assert.equal(canvas.getAttribute('aria-valuemax'), '100')
    assert.equal(canvas.getAttribute('aria-valuenow'), '0')
    assert.equal(canvas.getAttribute('aria-valuetext'), null)

    // also when the number of played peaks stays the same
    waveform.draw(31)
    assert.equal(canvas.getAttribute('aria-valuenow'), '31')
    waveform.draw(32.4)
    assert.equal(canvas.getAttribute('aria-valuenow'), '32')

})

test('slider: the page can say the value in its own words', () => {

    const { waveform, canvas } = createSeekableWaveform({ slider: { label: 'Seek', valueText: (position) => { return `${position * 2} seconds` } } })

    waveform.draw(31.5)

    assert.equal(canvas.getAttribute('aria-valuetext'), '63 seconds')

})

test('slider: the keys move the position and report it', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ slider: SLIDER })

    for (const [key, position] of [['ArrowRight', 55], ['ArrowUp', 55], ['ArrowLeft', 45], ['ArrowDown', 45], ['PageUp', 60], ['PageDown', 40], ['Home', 0], ['End', 100]] as const) {

        waveform.draw(50)

        assert.equal(pressKey(canvas, key).defaultPrevented, true, key)
        assert.equal(positions.pop(), position, key)
        assert.equal(playedPeaks(canvas), Math.round(position / 10), key)
        assert.equal(canvas.getAttribute('aria-valuenow'), String(position), key)

    }

})

test('slider: pressing a key again goes on, also when the player did not move yet', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ slider: { label: 'Seek', stepInPercent: 10 } })

    waveform.draw(75)
    pressKey(canvas, 'ArrowRight')
    pressKey(canvas, 'ArrowRight')
    pressKey(canvas, 'ArrowRight')

    // the end is the end, the page still must not scroll
    assert.equal(pressKey(canvas, 'ArrowRight').defaultPrevented, true)
    assert.deepEqual(positions, [85, 95, 100])

})

test('slider: a range and a step given as strings are numbers', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ slider: { label: 'Seek', stepInPercent: '10' as unknown as number } })

    waveform.draw('37.00' as unknown as number)
    pressKey(canvas, 'ArrowRight')
    pressKey(canvas, 'ArrowLeft')

    assert.deepEqual(positions, [47, 37])
    assert.equal(canvas.getAttribute('aria-valuenow'), '37')

})

test('slider: setting the same canvas element again keeps its focus', () => {

    const { waveform, canvas } = createSeekableWaveform({ slider: SLIDER })
    let blurs = 0

    waveform.draw(10)
    canvas.focus()
    canvas.addEventListener('blur', () => { blurs++ })
    const observer = new page.MutationObserver(() => { /* takeRecords() gets the changes */ })
    observer.observe(canvas, { attributes: true, attributeFilter: ['tabindex', 'role'] })
    waveform.setCanvasElement(canvas)

    assert.equal(observer.takeRecords().length, 0)
    assert.equal(page.document.activeElement, canvas)
    assert.equal(blurs, 0)

})

test('slider: before the first draw a key reports the position and paints nothing', () => {

    const { canvas, positions } = createSeekableWaveform({ slider: SLIDER })

    pressKey(canvas, 'ArrowRight')
    pressKey(canvas, 'ArrowRight')

    assert.deepEqual(positions, [5, 10])
    // the size of a canvas nobody painted on
    assert.equal(canvas.width, 300)

})

test('slider: keys that are not for the slider stay with the page', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ slider: SLIDER })

    waveform.draw(50)

    assert.equal(pressKey(canvas, 'a').defaultPrevented, false)
    assert.equal(pressKey(canvas, 'constructor').defaultPrevented, false)
    assert.equal(pressKey(canvas, 'ArrowLeft', { altKey: true }).defaultPrevented, false)
    assert.equal(pressKey(canvas, 'ArrowLeft', { ctrlKey: true }).defaultPrevented, false)
    assert.equal(pressKey(canvas, 'ArrowLeft', { metaKey: true }).defaultPrevented, false)
    assert.deepEqual(positions, [])

    const withoutCallback = createSeekableWaveform({ slider: SLIDER, waveformClickCallback: undefined })

    assert.equal(pressKey(withoutCallback.canvas, 'ArrowRight').defaultPrevented, false)

})

test('slider: the keys do nothing during a drag', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ slider: SLIDER, dragToSeek: true })

    waveform.draw(10)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    assert.equal(canvas.getAttribute('aria-valuenow'), '70')

    pressKey(canvas, 'ArrowRight')
    assert.deepEqual(positions, [])

    pointer(canvas, 'pointerup', 170)
    assert.deepEqual(positions, [70])

})

test('slider: it can be changed and turned off, the canvas gets its own attributes back', () => {

    const { waveform, canvas, positions } = createSeekableWaveform()

    canvas.setAttribute('tabindex', '-1')
    canvas.setAttribute('aria-label', 'Waveform')
    waveform.draw(20)

    const before = canvas.outerHTML

    waveform.setSlider({ label: 'Seek', valueText: () => { return 'one' } })
    assert.equal(canvas.getAttribute('aria-label'), 'Seek')
    assert.equal(canvas.getAttribute('aria-valuetext'), 'one')
    // the page decided about the order of the tab key
    assert.equal(canvas.getAttribute('tabindex'), '-1')

    // another language
    waveform.setSlider({ label: 'Position' })
    assert.equal(canvas.getAttribute('aria-label'), 'Position')
    assert.equal(canvas.getAttribute('aria-valuenow'), '20')
    assert.equal(canvas.getAttribute('aria-valuetext'), null)
    pressKey(canvas, 'ArrowRight')
    assert.deepEqual(positions, [25])

    waveform.setSlider(null)
    assert.equal(waveform.getSlider(), null)
    assert.equal(canvas.outerHTML, before)
    pressKey(canvas, 'ArrowRight')
    assert.deepEqual(positions, [25])

})

test('seeking: destroy() removes everything from the canvas, also during a drag', () => {

    const { waveform, canvas, positions } = createSeekableWaveform()

    waveform.draw(10)

    const before = canvas.outerHTML

    waveform.setSlider(SLIDER)
    waveform.setDragToSeek(true)
    pointer(canvas, 'pointerdown', 120)
    pointer(canvas, 'pointermove', 170)
    waveform.destroy()

    assert.equal(canvas.outerHTML, before)

    pointer(canvas, 'pointerup', 170)
    pressKey(canvas, 'ArrowRight')
    assert.deepEqual(positions, [])

    // the host can still draw
    waveform.draw(20)
    assert.equal(playedPeaks(canvas), 2)
    waveform.setDragToSeek(false)
    waveform.setSlider(null)
    assert.equal(canvas.outerHTML, before)

})

test('seeking: another canvas element takes over, the previous one is as it was', () => {

    const { waveform, canvas, positions } = createSeekableWaveform({ slider: SLIDER, dragToSeek: true })
    const other = createCanvas()

    waveform.draw(10)
    setRenderedRect(other, 100, 100)
    waveform.setCanvasElement(other)
    waveform.draw(10)

    assert.deepEqual(canvas.getAttributeNames().sort(), ['height', 'width'])
    pressKey(canvas, 'ArrowRight')
    assert.deepEqual(positions, [])

    assert.equal(other.getAttribute('role'), 'slider')
    assert.equal(other.getAttribute('aria-valuenow'), '10')
    pressKey(other, 'ArrowRight')
    pointer(other, 'pointerdown', 120)
    pointer(other, 'pointermove', 170)
    pointer(other, 'pointerup', 170)
    assert.deepEqual(positions, [15, 70])
    assert.equal(pixel(other, peakColumn(9), 10), RED)

})
