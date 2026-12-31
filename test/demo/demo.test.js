import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { browserNames, launch, openContextPage, closePages, evaluateInPage } from '../browser/helpers/browser.js'

const DEMO_DIRECTORY = fileURLToPath(new URL('../../.demo-build/', import.meta.url))
const ORIGIN = 'http://demo.test'
const CONTENT_TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.map': 'application/json' }

// opens the demo page without a server, requests: the ones to other servers
async function openDemo(browser, contextOptions = {}) {
    const { page, errors } = await openContextPage(browser, contextOptions)
    const requests = []
    page.on('request', (request) => {
        if (!request.url().startsWith(ORIGIN) && !request.url().startsWith('data:')) {
            requests.push(request.url())
        }
    })
    // the library warns when it can not draw or can not use a color
    page.on('console', (message) => {
        if (message.type() === 'warning' && !message.text().startsWith('Canvas2D:')) {
            errors.push(message.text())
        }
    })
    await page.route(`${ORIGIN}/**`, (route) => {
        const pathname = new URL(route.request().url()).pathname
        const file = path.join(DEMO_DIRECTORY, pathname === '/' ? 'index.html' : pathname)
        return route.fulfill({ path: file, contentType: CONTENT_TYPES[path.extname(file)] })
    })
    await page.goto(`${ORIGIN}/`)
    return { page, errors, requests }
}

// the colors in the row just above the line of the waveform: of the first peak
// (played) and of the last one (upcoming)
function colors(page) {
    return evaluateInPage(page, () => {
        const canvas = document.getElementById('waveform')
        const y = Math.round(canvas.height * document.querySelector('[name="waveTopPercentage"]').value / 100) - 2
        const { data } = canvas.getContext('2d').getImageData(0, y, canvas.width, 1)
        const painted = []
        for (let x = 0; x < canvas.width; x++) {
            if (data[(x * 4) + 3] !== 0) {
                painted.push(Array.from(data.slice(x * 4, (x * 4) + 4)).join(','))
            }
        }
        return [painted[0], painted[painted.length - 1]]
    })
}

function setRange(page, name, value) {
    return page.locator(`[name="${name}"]`).evaluate((input, newValue) => {
        input.value = newValue
        input.dispatchEvent(new Event('input', { bubbles: true }))
    }, String(value))
}

for (const browserName of browserNames()) {

    describe(`demo page, ${browserName}`, () => {

        let browser
        before(async () => { browser = await launch(browserName) })
        afterEach(closePages)
        after(async () => { await browser.close() })

        test('it shows a waveform as wide as the page, on a desktop and on a phone', async () => {
            for (const viewport of [{ width: 1280, height: 800 }, { width: 360, height: 640 }]) {
                const { page, errors, requests } = await openDemo(browser, { viewport })
                const { width, overflow, visible } = await evaluateInPage(page, () => ({
                    width: document.getElementById('waveform').getBoundingClientRect().width,
                    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                    visible: document.documentElement.clientWidth,
                }))
                assert.ok(width <= visible && width > visible - 5, `${width} of ${visible} pixels`)
                assert.equal(overflow, 0)
                const [played, upcoming] = await colors(page)
                assert.notEqual(played, upcoming)
                assert.deepEqual(requests, [])
                assert.deepEqual(errors, [])
            }
        })

        test('play moves the position, pause stops it', async () => {
            const { page, errors } = await openDemo(browser)
            const time = () => page.locator('#time').textContent()
            const start = await time()
            await page.getByRole('button', { name: 'Play' }).click()
            await page.waitForFunction((previous) => document.getElementById('time').textContent !== previous, start, { timeout: 5000 })
            await page.getByRole('button', { name: 'Pause' }).click()
            const paused = await time()
            await page.waitForTimeout(1100)
            assert.equal(await time(), paused)
            assert.deepEqual(errors, [])
        })

        test('the waveform can be dragged and moved with the keys', async () => {
            const { page, errors } = await openDemo(browser)
            const slider = page.getByRole('slider', { name: 'Seek' })
            const box = await slider.boundingBox()
            await page.mouse.move(box.x + 100, box.y + 50)
            await page.mouse.down()
            await page.mouse.move(box.x + (box.width / 2), box.y + 50, { steps: 4 })
            await page.mouse.up()
            // the position of a mouse is a whole pixel
            const reported = await page.locator('#reported').textContent()
            assert.ok(Math.abs(parseFloat(reported) - 50) <= 0.2, reported)
            assert.match(await page.locator('#time').textContent(), /^1:(39|40)$/)
            await slider.press('Home')
            await slider.press('ArrowRight')
            assert.equal(await slider.getAttribute('aria-valuetext'), '0:10 of 3:20')
            assert.deepEqual(errors, [])
        })

        test('every setting changes the waveform and the code', async () => {
            const { page, errors } = await openDemo(browser)
            const code = () => page.locator('#code').textContent()
            const width = () => evaluateInPage(page, () => document.getElementById('waveform').getBoundingClientRect().width)
            const fullWidth = await width()

            await setRange(page, 'containerWidth', 50)
            await page.waitForFunction((previous) => document.getElementById('waveform').getBoundingClientRect().width < previous * 0.6, fullWidth, { timeout: 5000 })

            for (const [name, value] of [['waveHeightInPixel', 90], ['peakWidthInPixel', 5], ['spaceWidthInPixel', 3], ['waveTopPercentage', 80], ['peakOpacityPercentage', 60]]) {
                await setRange(page, name, value)
                assert.ok((await code()).includes(`${name}: ${value},`), name)
            }
            assert.equal(await evaluateInPage(page, () => document.getElementById('waveform').getBoundingClientRect().height), 90)

            await page.getByLabel('Channels').selectOption('stereo')
            assert.ok((await code()).includes('data: [leftPeaks, rightPeaks]'))

            for (const [label, text] of [['Fit the container', 'fitContainer'], ['Sharp on every screen', 'sharp'], ['Drag to seek', 'dragToSeek'], ['Arrow keys and screen readers', 'slider']]) {
                assert.ok((await code()).includes(`${text}: `), label)
                await page.getByLabel(label).uncheck()
                assert.ok(!(await code()).includes(`${text}: `), label)
            }
            // all 1000 peaks of 5 pixels with 3 pixels of space
            assert.equal(await width(), 7997)
            assert.deepEqual(errors, [])
        })

        test('with every source of colors the played and the upcoming peaks are different', async () => {
            const { page, errors } = await openDemo(browser, { colorScheme: 'light' })
            const seen = new Set()
            for (const source of ['variables', 'text', 'mix', 'defaults', 'own']) {
                await page.getByLabel('Where they come from').selectOption(source)
                const [played, upcoming] = await colors(page)
                assert.notEqual(played, upcoming, source)
                seen.add(`${played} ${upcoming}`)
            }
            assert.ok(seen.size >= 4, [...seen].join(' | '))
            assert.deepEqual(errors, [])
        })

        test('the waveform follows the theme of the page', async () => {
            const { page, errors } = await openDemo(browser, { colorScheme: 'light' })
            const light = await colors(page)
            await page.getByLabel('Theme of this page').selectOption('dark')
            await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5000 })
            const dark = await colors(page)
            assert.notDeepEqual(dark, light)
            await page.getByLabel('Theme of this page').selectOption('')
            assert.deepEqual(await colors(page), light)
            // the system switches: only the library knows that it has to paint
            await page.emulateMedia({ colorScheme: 'dark' })
            await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5000 })
            await page.waitForTimeout(100)
            assert.deepEqual(await colors(page), dark)
            assert.deepEqual(errors, [])
        })

    })

}
