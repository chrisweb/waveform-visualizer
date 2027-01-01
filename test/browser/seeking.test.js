import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { browserNames, launch, openPage, closePages, evaluateInPage } from './helpers/browser.js'

// a waveform with 100 peaks (299 pixels wide) between two texts, the callback
// moves a player that reports its position back
async function addSeekableWaveform(page, options) {
    await evaluateInPage(page, async (coreOptions) => {
        const { Waveform } = await import('/waveform.js')
        document.body.insertAdjacentHTML('beforeend', '<p>text before</p><div id="box" style="width: 299px"></div><p>text after</p><div style="height: 3000px"></div>')
        const canvas = makeCanvas()
        document.getElementById('box').appendChild(canvas)
        window.positions = []
        window.waveform = new Waveform({
            canvasElement: canvas,
            data: new Array(100).fill(100),
            layout: testLayout(),
            waveformClickCallback: (position) => {
                window.positions.push(position)
                window.waveform.draw(position)
            },
            ...coreOptions,
        })
        window.waveform.draw(10)
        window.played = () => Array.from({ length: 100 }, (_, index) => pixel(canvas, peakColumn(index), 10)).filter((color) => color === '0,0,255,255').length
    }, options)
    return page.locator('#c').boundingBox()
}

function played(page) {
    return evaluateInPage(page, () => window.played())
}

function positions(page) {
    return evaluateInPage(page, () => window.positions.map((position) => Math.round(position)))
}

for (const browserName of browserNames()) {

    describe(`seeking, ${browserName}`, () => {

        let browser
        before(async () => { browser = await launch(browserName) })
        afterEach(closePages)
        after(async () => { await browser.close() })

        test('dragging with the mouse moves the position and reports it once', async () => {
            const { page, errors } = await openPage(browser)
            const box = await addSeekableWaveform(page, { dragToSeek: true })
            const y = box.y + 50
            await page.mouse.move(box.x + (box.width * 0.2), y)
            await page.mouse.down()
            await page.mouse.move(box.x + (box.width * 0.6), y, { steps: 4 })
            assert.ok(Math.abs(await played(page) - 60) <= 1)
            // the player goes on during the drag
            await evaluateInPage(page, () => { window.waveform.draw(12) })
            assert.ok(Math.abs(await played(page) - 60) <= 1)
            assert.deepEqual(await positions(page), [])
            await page.mouse.up()
            // a second one would come from the click event that follows
            const result = await positions(page)
            assert.equal(result.length, 1)
            assert.ok(Math.abs(result[0] - 60) <= 1, `reported ${result[0]}`)
            // a click still works
            await page.mouse.click(box.x + (box.width * 0.3), y)
            assert.equal((await positions(page)).length, 2)
            assert.deepEqual(errors, [])
        })

        test('a drag can leave the canvas and does not select the text of the page', async () => {
            const { page, errors } = await openPage(browser)
            const box = await addSeekableWaveform(page, { dragToSeek: true })
            await page.mouse.move(box.x + 100, box.y + 50)
            await page.mouse.down()
            await page.mouse.move(box.x + 200, box.y + 130, { steps: 4 })
            await page.mouse.move(box.x + box.width + 150, box.y + 130, { steps: 4 })
            assert.equal(await played(page), 100)
            await page.mouse.up()
            assert.deepEqual(await positions(page), [100])
            assert.equal(await evaluateInPage(page, () => getSelection().toString()), '')
            assert.deepEqual(errors, [])
        })

        test('Escape goes back to the position of the player', async () => {
            const { page, errors } = await openPage(browser)
            const box = await addSeekableWaveform(page, { dragToSeek: true })
            await page.mouse.move(box.x + 100, box.y + 50)
            await page.mouse.down()
            await page.mouse.move(box.x + 200, box.y + 50, { steps: 4 })
            await page.keyboard.press('Escape')
            assert.equal(await played(page), 10)
            await page.mouse.move(box.x + 250, box.y + 50)
            await page.mouse.up()
            assert.equal(await played(page), 10)
            assert.deepEqual(await positions(page), [])
            assert.deepEqual(errors, [])
        })

        test('it is a slider with a name, and the keys move it', async () => {
            const { page, errors } = await openPage(browser)
            await addSeekableWaveform(page, { slider: { label: 'Position in the song' } })
            const slider = page.getByRole('slider', { name: 'Position in the song' })
            assert.equal(await slider.count(), 1)
            await slider.focus()
            const scrollTop = await evaluateInPage(page, () => document.scrollingElement.scrollTop)
            await page.keyboard.press('ArrowRight')
            await page.keyboard.press('ArrowRight')
            assert.deepEqual(await positions(page), [15, 20])
            await page.keyboard.press('PageDown')
            assert.equal(await played(page), 10)
            await page.keyboard.press('End')
            assert.equal(await slider.getAttribute('aria-valuenow'), '100')
            // the keys did not scroll the page
            assert.equal(await evaluateInPage(page, () => document.scrollingElement.scrollTop), scrollTop)
            // pages can change the options while the slider has the focus
            await evaluateInPage(page, () => { window.waveform.setSlider({ label: 'Position', stepInPercent: 10 }) })
            await page.keyboard.press('ArrowLeft')
            assert.deepEqual((await positions(page)).slice(-1), [90])
            assert.deepEqual(errors, [])
        })

        // real touches use the DevTools protocol, which only Chromium has
        test('a horizontal touch drags the position, a vertical one scrolls the page', { skip: browserName !== 'chromium' }, async () => {
            const { page, context, errors } = await openPage(browser, { hasTouch: true, isMobile: true, viewport: { width: 400, height: 600 } })
            const box = await addSeekableWaveform(page, { dragToSeek: true })
            const cdp = await context.newCDPSession(page)
            const y = box.y + 50
            const touch = async (points) => {
                const [first, ...others] = points
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] })
                for (const point of others) {
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
                }
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            }
            const line = (fromX, fromY, toX, toY) => Array.from({ length: 9 }, (_, step) => ({ x: fromX + ((toX - fromX) * step / 8), y: fromY + ((toY - fromY) * step / 8) }))
            await touch(line(box.x + (box.width * 0.2), y, box.x + (box.width * 0.7), y))
            const result = await positions(page)
            assert.equal(result.length, 1)
            assert.ok(Math.abs(result[0] - 70) <= 1, `reported ${result[0]}`)
            await touch(line(box.x + 100, y, box.x + 100, y - 90))
            await page.waitForFunction(() => window.scrollY > 0, null, { timeout: 5000 })
            assert.equal((await positions(page)).length, 1)
            assert.ok(Math.abs(await played(page) - 70) <= 1)
            assert.deepEqual(errors, [])
        })

        test('a canvas that gets removed from the page during a drag works again when it is back', async () => {
            const { page, errors } = await openPage(browser)
            const box = await addSeekableWaveform(page, { dragToSeek: true })
            await page.mouse.move(box.x + 100, box.y + 50)
            await page.mouse.down()
            await page.mouse.move(box.x + 200, box.y + 50, { steps: 4 })
            await evaluateInPage(page, () => { window.removed = document.getElementById('c'); window.removed.remove() })
            await page.mouse.up()
            await evaluateInPage(page, () => { document.getElementById('box').appendChild(window.removed) })
            await page.mouse.move(box.x + 250, box.y + 50, { steps: 4 })
            await evaluateInPage(page, () => { window.waveform.draw(20) })
            assert.equal(await played(page), 20)
            assert.deepEqual(await positions(page), [])
            assert.deepEqual(errors, [])
        })

        test('after destroy() nothing is left on the canvas', async () => {
            const { page, errors, getListenerTypes } = await openPage(browser)
            const box = await addSeekableWaveform(page, { dragToSeek: true, slider: { label: 'Seek' }, layout: { fitContainer: true, sharp: true, peakTopFillStyle: 'currentColor' } })
            // also after a drag
            await page.mouse.move(box.x + 50, box.y + 50)
            await page.mouse.down()
            await page.mouse.move(box.x + 90, box.y + 50, { steps: 4 })
            await page.mouse.up()
            await evaluateInPage(page, () => { window.positions = [] })
            const attributes = await evaluateInPage(page, () => {
                window.waveform.destroy()
                return [...document.getElementById('c').getAttributeNames()].sort().concat(document.getElementById('c').style.cssText)
            })
            // the drawing and its displayed size stay
            assert.deepEqual(attributes, ['height', 'id', 'style', 'width', 'display: block; height: 100px; width: 299px;'])
            await page.mouse.move(box.x + 100, box.y + 50)
            await page.mouse.down()
            await page.mouse.move(box.x + 200, box.y + 50, { steps: 4 })
            await page.mouse.up()
            assert.deepEqual(await positions(page), [])
            if (browserName === 'chromium') {
                assert.deepEqual(await getListenerTypes('document.getElementById("c")'), [])
                assert.deepEqual(await getListenerTypes('document'), [])
                // playwright has listeners of its own on the window
                assert.equal((await getListenerTypes('window')).includes('resize'), false)
            }
            assert.deepEqual(errors, [])
        })

    })

}
