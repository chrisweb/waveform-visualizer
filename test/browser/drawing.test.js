import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { browserNames, launch, openPage, closePages, evaluateInPage, RED, GREEN, BLUE, YELLOW, BLACK, CLEAR } from './helpers/browser.js'

for (const browserName of browserNames()) {

    describe(`drawing, ${browserName}`, () => {

        let browser
        before(async () => { browser = await launch(browserName) })
        afterEach(closePages)
        after(async () => { await browser.close() })

        test('the canvas gets the size of the waveform', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const small = makeCanvas('small')
                new Waveform({ canvasElement: small, data: [100, 50, 0, 100], layout: testLayout() }).draw()
                const big = makeCanvas('big')
                new Waveform({ canvasElement: big, data: new Array(200).fill(50), layout: testLayout({ waveHeightInPixel: 40 }) }).draw()
                return { small: [small.width, small.height], big: [big.width, big.height] }
            })
            // 4 peaks of 2 pixels and 3 spaces of 1 pixel
            assert.deepEqual(result.small, [11, 100])
            assert.deepEqual(result.big, [599, 40])
            assert.deepEqual(errors, [])
        })

        test('the peaks are painted in the top and bottom colors, with their height', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const canvas = makeCanvas()
                new Waveform({ canvasElement: canvas, data: [100, 50, 0, 100], layout: testLayout() }).draw()
                return {
                    fullTop: [pixel(canvas, peakColumn(0), 0), pixel(canvas, peakColumn(0), 49)],
                    fullBottom: [pixel(canvas, peakColumn(0), 50), pixel(canvas, peakColumn(0), 99)],
                    half: [24, 25, 49, 50, 74, 75].map((y) => pixel(canvas, peakColumn(1), y)),
                    empty: [pixel(canvas, peakColumn(2), 49), pixel(canvas, peakColumn(2), 50)],
                }
            })
            assert.deepEqual(result.fullTop, [RED, RED])
            assert.deepEqual(result.fullBottom, [GREEN, GREEN])
            assert.deepEqual(result.half, [CLEAR, RED, RED, GREEN, GREEN, CLEAR])
            assert.deepEqual(result.empty, [CLEAR, CLEAR])
            assert.deepEqual(errors, [])
        })

        test('the peaks before the range are painted in the progress colors', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const canvas = makeCanvas()
                // 50% of four peaks: the first two
                new Waveform({ canvasElement: canvas, data: [100, 50, 0, 100], layout: testLayout() }).draw(50)
                return {
                    first: [pixel(canvas, peakColumn(0), 10), pixel(canvas, peakColumn(0), 90)],
                    second: [pixel(canvas, peakColumn(1), 30), pixel(canvas, peakColumn(1), 60)],
                    last: [pixel(canvas, peakColumn(3), 10), pixel(canvas, peakColumn(3), 90)],
                }
            })
            assert.deepEqual(result.first, [BLUE, YELLOW])
            assert.deepEqual(result.second, [BLUE, YELLOW])
            assert.deepEqual(result.last, [RED, GREEN])
            assert.deepEqual(errors, [])
        })

        test('the background color fills the canvas behind the peaks', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const canvas = makeCanvas()
                new Waveform({ canvasElement: canvas, data: [100, 50, 0, 100], layout: testLayout({ waveBackgroundFillStyle: '#000000' }) }).draw()
                return [pixel(canvas, peakColumn(1), 10), pixel(canvas, peakColumn(2), 50), pixel(canvas, peakColumn(1), 30)]
            })
            assert.deepEqual(result, [BLACK, BLACK, RED])
            assert.deepEqual(errors, [])
        })

        test('the first peak starts at the left edge of the canvas and the last peak is complete', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const row = (canvas) => Array.from({ length: canvas.width }, (_, x) => pixel(canvas, x, 10))
                const two = makeCanvas('two')
                new Waveform({ canvasElement: two, data: [100, 100, 100, 100], layout: testLayout() }).draw()
                const one = makeCanvas('one')
                new Waveform({ canvasElement: one, data: [100, 100, 100, 100], layout: testLayout({ peakWidthInPixel: 1 }) }).draw()
                const three = makeCanvas('three')
                new Waveform({ canvasElement: three, data: [100, 100], layout: testLayout({ peakWidthInPixel: 3 }) }).draw()
                return { two: row(two), one: row(one), three: row(three) }
            })
            // peaks of 2 pixels, of 1 pixel and of 3 pixels, with 1 pixel of space between them
            assert.deepEqual(result.two, [RED, RED, CLEAR, RED, RED, CLEAR, RED, RED, CLEAR, RED, RED])
            assert.deepEqual(result.one, [RED, CLEAR, RED, CLEAR, RED, CLEAR, RED])
            assert.deepEqual(result.three, [RED, RED, RED, CLEAR, RED, RED, RED])
            assert.deepEqual(errors, [])
        })

        test('two waveforms on a page are painted with their own layout options', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const first = makeCanvas('first')
                const second = makeCanvas('second')
                const firstWaveform = new Waveform({ canvasElement: first, data: [100], layout: testLayout({ peakTopFillStyle: '#0000ff' }) })
                const secondWaveform = new Waveform({ canvasElement: second, data: [100], layout: testLayout({ peakTopFillStyle: '#ffff00' }) })
                firstWaveform.draw()
                secondWaveform.draw()
                return [pixel(first, peakColumn(0), 10), pixel(second, peakColumn(0), 10)]
            })
            assert.deepEqual(result, [BLUE, YELLOW])
            assert.deepEqual(errors, [])
        })

        test('two lists of peaks are painted as the left channel on top and the right channel below', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const canvas = makeCanvas()
                new Waveform({ canvasElement: canvas, data: [[100, 0], [0, 100]], layout: testLayout() }).draw()
                return [0, 1].map((index) => [pixel(canvas, peakColumn(index), 10), pixel(canvas, peakColumn(index), 90)])
            })
            assert.deepEqual(result, [[RED, CLEAR], [CLEAR, GREEN]])
            assert.deepEqual(errors, [])
        })

        test('drawing the same range again does not repaint, force does', async () => {
            const { page, errors } = await openPage(browser)
            const result = await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                const canvas = makeCanvas()
                const waveform = new Waveform({ canvasElement: canvas, data: [100, 50, 0, 100], layout: testLayout() })
                waveform.draw(0)
                canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
                waveform.draw(0)
                const again = pixel(canvas, peakColumn(0), 10)
                waveform.draw(0, true)
                return { again, forced: pixel(canvas, peakColumn(0), 10) }
            })
            assert.deepEqual(result, { again: CLEAR, forced: RED })
            assert.deepEqual(errors, [])
        })

    })

}
