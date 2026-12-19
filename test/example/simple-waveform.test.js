import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, openContextPage, closePages, clickAt } from '../browser/helpers/browser.js'
import { startExampleServer } from './helpers/server.js'
import { makeWav, fulfillWithAudio } from './helpers/wav.js'

// long enough for the second half not to get reached by simply playing during the test
const SONG_SECONDS = 60
// how long a step may take until the waveform shows its result
const STEP_TIMEOUT = 10000

// the example paints the peaks that got played in plain red (top half), the
// others with a gradient from yellow to red
const PLAYED = '255,0,0,255'

// the color of the top of a peak, 10 pixels below the top edge of the canvas
// (so the peak has to be 80 or more): with the default layout a peak is
// 2 pixels wide, with 1 pixel of space
function peakColor(page, index) {
    return page.evaluate((x) => {
        const canvas = document.getElementById('waveformCanvas')
        return Array.from(canvas.getContext('2d').getImageData(x, 10, 1, 1).data).join(',')
    }, (index * 3) + 1)
}

async function waitForPeakColor(page, index, isExpected, what) {
    const start = Date.now()
    let color = await peakColor(page, index)
    while (!isExpected(color)) {
        if (Date.now() - start > STEP_TIMEOUT) {
            assert.fail(`${what}: the peak ${index} is still ${color} after ${STEP_TIMEOUT / 1000}s`)
        }
        await new Promise((resolve) => setTimeout(resolve, 100))
        color = await peakColor(page, index)
    }
}

// uses the simple waveform example (examples/simple-waveform) like a user
// would, the steps share one page and run in order
describe('simple waveform example', () => {
    let server
    let browser
    let page
    let errors
    // the peaks of the song, read from the client code the server sends
    let peaks
    const unexpectedRequests = []

    // the first peak of 80 or more in a part of the waveform
    const tallPeak = (from, to) => {
        const index = peaks.findIndex((peak, position) => position >= from && position < to && peak >= 80)
        assert.ok(index !== -1, `no peak of 80 or more between ${from} and ${to}`)
        return index
    }

    before(async () => {
        server = await startExampleServer()
        // the audio plays without a user gesture and into a silent output
        browser = await launch('chromium', { args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] })
        const opened = await openContextPage(browser)
        page = opened.page
        errors = opened.errors

        // the example streams its song from jamendo.com: the test answers
        // those requests itself, nothing leaves this machine
        const song = makeWav(SONG_SECONDS)
        await opened.context.route('**/*', (route) => {
            const url = route.request().url()
            if (url.startsWith(server.url)) {
                return route.continue()
            }
            if (url.startsWith('https://mp3l.jamendo.com/')) {
                return fulfillWithAudio(route, song)
            }
            unexpectedRequests.push(url)
            return route.abort()
        })

        const bootstrap = await (await fetch(`${server.url}/client/bootstrap.js`)).text()
        const waveformData = /waveformData: \[([\d,\s]+)\]/.exec(bootstrap)
        assert.ok(waveformData !== null, 'the waveform data was not found in client/bootstrap.js')
        peaks = waveformData[1].split(',').map(Number)
    })

    after(async () => {
        try {
            await closePages()
            await browser?.close()
        } finally {
            await server?.stop()
        }
    })

    test('the page shows the waveform of the song', async () => {
        await page.goto(`${server.url}/`)
        await page.waitForFunction(() => document.getElementById('waveformCanvas').width !== 300, null, { timeout: STEP_TIMEOUT })
        const size = await page.evaluate(() => {
            const canvas = document.getElementById('waveformCanvas')
            return [canvas.width, canvas.height]
        })
        // 200 peaks of 2 pixels and 199 spaces of 1 pixel, the default height
        assert.equal(peaks.length, 200)
        assert.deepEqual(size, [599, 100])
        // nothing got played yet: the first tall peak has the color of the gradient
        const color = await peakColor(page, tallPeak(0, 20))
        assert.notEqual(color, '0,0,0,0')
        assert.notEqual(color, PLAYED)
    })

    test('play paints the peaks that got played', async () => {
        await page.click('#js-play-pause-button')
        await waitForPeakColor(page, tallPeak(0, 20), (color) => color === PLAYED, 'after play')
        // the second half of the song did not get played
        assert.notEqual(await peakColor(page, tallPeak(120, 200)), PLAYED)
    })

    test('a click in the middle of the waveform moves the song to its middle', async () => {
        const beforeTheMiddle = tallPeak(60, 95)
        assert.notEqual(await peakColor(page, beforeTheMiddle), PLAYED)
        await clickAt(page, '#waveformCanvas', 0.5)
        await waitForPeakColor(page, beforeTheMiddle, (color) => color === PLAYED, 'after the click on the waveform')
        // the end of the song did not get played
        assert.notEqual(await peakColor(page, tallPeak(150, 200)), PLAYED)
    })

    test('stop resets the waveform', async () => {
        await page.click('#js-stop-button')
        await waitForPeakColor(page, tallPeak(0, 20), (color) => color !== PLAYED, 'after stop')
    })

    test('the page caused no errors and no requests to other servers', () => {
        assert.deepEqual(errors, [])
        assert.deepEqual(unexpectedRequests, [])
    })
})
