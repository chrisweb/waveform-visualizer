import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { browserNames, launch, openPage, closePages, evaluateInPage, clickAt } from './helpers/browser.js'

// the position a click reports may be off by this much (in percent), a mouse
// position is a whole pixel
const TOLERANCE = 0.5

function near(actual, expected) {
    return typeof actual === 'number' && Math.abs(actual - expected) <= TOLERANCE
}

// adds a waveform with 200 peaks to the page (the canvas is 599 pixels wide),
// its click callback records the positions in window.positions
async function addClickableWaveform(page, cssWidth = null) {
    await evaluateInPage(page, async (width) => {
        const { Waveform } = await import('/waveform.js')
        const canvas = makeCanvas('c', width)
        window.positions = []
        window.waveform = new Waveform({
            canvasElement: canvas,
            data: new Array(200).fill(50),
            layout: testLayout(),
            waveformClickCallback: (clickHorizontalPositionInPercent) => {
                window.positions.push(clickHorizontalPositionInPercent)
            },
        })
        window.waveform.draw()
    }, cssWidth)
}

function positions(page) {
    return evaluateInPage(page, () => window.positions)
}

for (const browserName of browserNames()) {

    // counting listeners uses the DevTools protocol, which only Chromium has
    const canCountListeners = browserName === 'chromium'

    describe(`click, ${browserName}`, () => {

        let browser
        before(async () => { browser = await launch(browserName) })
        afterEach(closePages)
        after(async () => { await browser.close() })

        test('a click on a canvas displayed at its own size reports the position in percent', async () => {
            const { page, errors } = await openPage(browser)
            await addClickableWaveform(page)
            await clickAt(page, '#c', 0.25)
            await clickAt(page, '#c', 0.5)
            await clickAt(page, '#c', 0.75)
            const result = await positions(page)
            assert.equal(result.length, 3)
            assert.ok(near(result[0], 25), `25% reported as ${result[0]}`)
            assert.ok(near(result[1], 50), `50% reported as ${result[1]}`)
            assert.ok(near(result[2], 75), `75% reported as ${result[2]}`)
            assert.deepEqual(errors, [])
        })

        test('a click on a canvas scaled with css reports the position in percent of the displayed width', async () => {
            const { page, errors } = await openPage(browser)
            // the canvas is 599 pixels wide but displayed 300 pixels wide
            await addClickableWaveform(page, '300px')
            await clickAt(page, '#c', 0.25)
            await clickAt(page, '#c', 0.5)
            await clickAt(page, '#c', 0.75)
            const result = await positions(page)
            assert.equal(result.length, 3)
            assert.ok(near(result[0], 25), `25% reported as ${result[0]}`)
            assert.ok(near(result[1], 50), `50% reported as ${result[1]}`)
            assert.ok(near(result[2], 75), `75% reported as ${result[2]}`)
            assert.deepEqual(errors, [])
        })

        test('after destroy() a click no longer calls the callback', async () => {
            const { page, errors, countClickListeners } = await openPage(browser)
            await addClickableWaveform(page)
            if (canCountListeners) {
                assert.equal(await countClickListeners('#c'), 1)
            }
            await evaluateInPage(page, () => { window.waveform.destroy() })
            await clickAt(page, '#c', 0.5)
            assert.deepEqual(await positions(page), [])
            if (canCountListeners) {
                assert.equal(await countClickListeners('#c'), 0)
            }
            assert.deepEqual(errors, [])
        })

        test('setting the canvas element again does not add a second click listener', async () => {
            const { page, errors, countClickListeners } = await openPage(browser)
            await addClickableWaveform(page)
            await evaluateInPage(page, () => { window.waveform.setCanvasElement(document.getElementById('c')) })
            await clickAt(page, '#c', 0.5)
            assert.equal((await positions(page)).length, 1)
            if (canCountListeners) {
                assert.equal(await countClickListeners('#c'), 1)
            }
            assert.deepEqual(errors, [])
        })

        test('a click triggered by a script reports a position between 0 and 100', async () => {
            const { page, errors } = await openPage(browser)
            await addClickableWaveform(page)
            // such a click has the position 0 in the page, the canvas starts further right (the margin of the page)
            await evaluateInPage(page, () => { document.getElementById('c').click() })
            assert.deepEqual(await positions(page), [0])
            assert.deepEqual(errors, [])
        })

        test('without a click callback a click causes no error', async () => {
            const { page, errors } = await openPage(browser)
            await evaluateInPage(page, async () => {
                const { Waveform } = await import('/waveform.js')
                new Waveform({ canvasElement: makeCanvas(), data: new Array(200).fill(50), layout: testLayout() }).draw()
            })
            await clickAt(page, '#c', 0.5)
            assert.deepEqual(errors, [])
        })

    })

}
