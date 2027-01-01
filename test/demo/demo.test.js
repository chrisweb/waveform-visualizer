import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'
import { browserNames, launch, openContextPage, closePages, evaluateInPage } from '../browser/helpers/browser.js'

const DEMO_DIRECTORY = fileURLToPath(new URL('../../.demo-build/', import.meta.url))

// a real server: webkit does not let playwright answer the requests of an audio
// element, and a browser asks for parts of a song when it seeks in it
const files = sirv(DEMO_DIRECTORY)
let songIsMissing = false
let songRequests = 0
let origin = ''

const server = createServer((request, response) => {
    const notFound = () => { response.writeHead(404).end() }
    const isSong = request.url.endsWith('.mp3')
    if (isSong) {
        songRequests++
    }
    if (isSong && songIsMissing) {
        notFound()
    } else {
        files(request, response, notFound)
    }
})

before(async () => {
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve) })
    origin = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
    server.closeAllConnections()
    await new Promise((resolve) => { server.close(resolve) })
})

// opens the demo page, requests: the ones to other servers
async function openDemo(browser, contextOptions = {}) {
    const { page, errors } = await openContextPage(browser, contextOptions)
    const requests = []
    page.on('request', (request) => {
        if (!request.url().startsWith(origin) && !request.url().startsWith('data:')) {
            requests.push(request.url())
        }
    })
    // the library warns when it can not draw or can not use a color
    page.on('console', (message) => {
        if (message.type() === 'warning' && !message.text().startsWith('Canvas2D:')) {
            errors.push(message.text())
        }
    })
    await page.goto(`${origin}/`)
    // the machines of the CI have no audio output, firefox only plays without
    // one when the sound is off
    await evaluateInPage(page, () => { document.getElementById('song').muted = true })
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

    // it plays on linux, and on a windows computer with an audio output
    const playing = {
        skip: browserName === 'webkit' && process.platform === 'win32' && process.env.CI !== undefined
            && 'webkit for windows does not play without an audio output, the machines of the CI have none',
    }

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

        test('play moves the position, pause stops it', playing, async () => {
            songRequests = 0
            const { page, errors, requests } = await openDemo(browser)
            // a visitor who does not play the song does not download it
            await page.waitForTimeout(500)
            assert.equal(songRequests, 0)
            const time = () => page.locator('#time').textContent()
            const start = await time()
            await page.getByRole('button', { name: 'Play' }).click()
            await page.waitForFunction((previous) => document.getElementById('time').textContent !== previous, start, { timeout: 5000 })
            await page.getByRole('button', { name: 'Pause' }).click()
            const paused = await time()
            await page.waitForTimeout(1100)
            assert.equal(await time(), paused)
            assert.deepEqual(requests, [])
            assert.deepEqual(errors, [])
        })

        test('the song plays at the position of the waveform, also after a seek', playing, async () => {
            const { page, errors } = await openDemo(browser)
            const song = () => evaluateInPage(page, () => {
                const { currentTime, duration, paused } = document.getElementById('song')
                return { currentTime, duration, paused, time: document.getElementById('time').textContent }
            })
            // the position before the first play
            const slider = page.getByRole('slider', { name: 'Seek' })
            const box = await slider.boundingBox()
            await page.mouse.click(box.x + (box.width / 4), box.y + 50)
            await page.getByRole('button', { name: 'Play' }).click()
            await page.waitForFunction(() => document.getElementById('song').currentTime > 38.8, null, { timeout: 10000 })
            const first = await song()
            assert.ok(first.currentTime < 45, `${first.currentTime}`)
            assert.equal(first.paused, false)
            assert.match(first.time, /^0:(38|39|4\d)$/)
            // the peaks belong to a song of this length
            assert.ok(Math.abs(first.duration - 153.2) < 0.2, `${first.duration}`)
            // while it plays
            await page.mouse.click(box.x + (box.width * 3 / 4), box.y + 50)
            await page.waitForFunction(() => document.getElementById('song').currentTime > 115.2, null, { timeout: 10000 })
            assert.match((await song()).time, /^1:5\d$|^2:0\d$/)
            // until the end, and again from the start
            await slider.press('End')
            await page.waitForFunction(() => document.getElementById('time').textContent === '0:00' && !document.getElementById('song').seeking, null, { timeout: 10000 })
            await page.getByRole('button', { name: 'Play' }).click()
            await page.waitForFunction(() => /^0:0[1-9]$/.test(document.getElementById('time').textContent), null, { timeout: 10000 })
            assert.deepEqual(errors, [])
        })

        test('a song that can not be loaded is explained, and play tries it again', playing, async () => {
            const { page } = await openDemo(browser)
            songIsMissing = true
            await page.getByRole('button', { name: 'Play' }).click()
            await page.getByText('The song could not be loaded, press Play to try it again.').waitFor({ timeout: 10000 })
            songIsMissing = false
            const start = await page.locator('#time').textContent()
            await page.getByRole('button', { name: 'Play' }).click()
            await page.waitForFunction((previous) => document.getElementById('time').textContent !== previous, start, { timeout: 10000 })
            assert.equal(await page.getByText('The song could not be loaded').isVisible(), false)
        })

        test('the author and the license of the song are on the page', async () => {
            const { page } = await openDemo(browser)
            const credit = page.locator('#credit')
            assert.match(await credit.textContent(), /Synthwave Vibe.*Meydän.*CC BY 4\.0/)
            assert.equal(await credit.getByRole('link', { name: 'Synthwave Vibe' }).getAttribute('href'), 'https://meydan.bandcamp.com/track/synthwave-vibe')
            assert.equal(await credit.getByRole('link', { name: 'CC BY 4.0' }).getAttribute('href'), 'https://creativecommons.org/licenses/by/4.0/')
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
            assert.match(await page.locator('#time').textContent(), /^1:16$/)
            await slider.press('Home')
            await slider.press('ArrowRight')
            assert.equal(await slider.getAttribute('aria-valuetext'), '0:07 of 2:33')
            assert.deepEqual(errors, [])
        })

        test('the page leads to the two projects that go with the library', async () => {
            const { page } = await openDemo(browser)
            const projects = page.getByRole('region', { name: 'Goes well with' })
            for (const [name, demo, repository] of [['Waveform data generator', 'Try the generator', 'waveform-data-generator'], ['Web audio API player', 'Try the player', 'web-audio-api-player']]) {
                assert.equal(await projects.getByRole('link', { name }).getAttribute('href'), `https://github.com/chrisweb/${repository}`)
                assert.equal(await projects.getByRole('link', { name: demo }).getAttribute('href'), `https://chrisweb.github.io/${repository}/`)
            }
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
