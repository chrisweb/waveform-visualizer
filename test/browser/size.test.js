import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { browserNames, launch, openPage, closePages, evaluateInPage, RED, GREEN, BLUE, YELLOW, CLEAR } from './helpers/browser.js'

// adds a waveform with 400 full peaks inside of a container
async function addFittedWaveform(page, containerStyle, layout = {}) {
    await evaluateInPage(page, async ([style, options]) => {
        const { Waveform } = await import('/waveform.js')
        // Firefox and Chromium report an endless resizing as an error of the window
        window.windowErrors = []
        window.addEventListener('error', (event) => { window.windowErrors.push(event.message) })
        const container = document.createElement('div')
        container.id = 'container'
        container.setAttribute('style', style)
        document.body.appendChild(container)
        const canvas = makeCanvas()
        container.appendChild(canvas)
        window.waveform = new Waveform({ canvasElement: canvas, data: new Array(400).fill(100), layout: testLayout({ fitContainer: true, ...options }) })
        window.waveform.draw(50)
        // two frames: the observers got called and the page got painted
        window.settle = () => new Promise((resolve) => { requestAnimationFrame(() => { requestAnimationFrame(() => { setTimeout(resolve, 0) }) }) })
        window.state = () => {
            const row = Array.from({ length: canvas.width }, (_, x) => pixel(canvas, x, 10))
            return {
                canvasWidth: canvas.width,
                displayedWidth: canvas.getBoundingClientRect().width,
                displayedHeight: canvas.getBoundingClientRect().height,
                peaksAmount: row.filter((color, x) => color !== 'none' && color !== '0,0,0,0' && row[x - 1] !== color && (x === 0 || row[x - 1] === '0,0,0,0')).length,
                colors: [...new Set(row)].sort(),
                errors: window.windowErrors,
            }
        }
        await window.settle()
    }, [containerStyle, layout])
}

function state(page) {
    return evaluateInPage(page, () => window.state())
}

function styleContainer(page, name, value) {
    return evaluateInPage(page, async ([property, newValue]) => {
        document.getElementById('container').style[property] = newValue
        await window.settle()
    }, [name, value])
}

for (const browserName of browserNames()) {

    describe(`size, ${browserName}`, () => {

        let browser
        before(async () => { browser = await launch(browserName) })
        afterEach(closePages)
        after(async () => { await browser.close() })

        test('as many peaks as fit get drawn, also after the container got another width', async () => {
            const { page, errors } = await openPage(browser)
            await addFittedWaveform(page, 'width: 300px')
            const before = await state(page)
            assert.equal(before.canvasWidth, 299)
            assert.equal(before.peaksAmount, 100)
            await styleContainer(page, 'width', '150px')
            const smaller = await state(page)
            assert.equal(smaller.canvasWidth, 149)
            // the range of the last draw() is still painted
            assert.deepEqual(smaller.colors, [CLEAR, BLUE, RED].sort())
            await styleContainer(page, 'width', '600px')
            const bigger = await state(page)
            assert.equal(bigger.canvasWidth, 599)
            assert.deepEqual(bigger.errors, [])
            assert.deepEqual(errors, [])
        })

        test('padding, border and a scrollbar of the container do not count', async () => {
            const { page, errors } = await openPage(browser)
            await addFittedWaveform(page, 'width: 320px; padding: 0 8px; border: 2px solid; box-sizing: border-box')
            assert.equal((await state(page)).canvasWidth, 299)
            await styleContainer(page, 'cssText', 'width: 320px; height: 50px; overflow-y: scroll; box-sizing: border-box')
            const { canvasWidth, available } = await evaluateInPage(page, () => ({ canvasWidth: document.getElementById('c').width, available: document.getElementById('container').clientWidth }))
            assert.equal(canvasWidth, (Math.floor((available + 1) / 3) * 3) - 1)
            assert.deepEqual(errors, [])
        })

        test('a waveform that starts hidden is there when it gets shown, without moving the page', async () => {
            for (const layout of [{}, { sharp: true }]) {
                const { page, errors } = await openPage(browser, { deviceScaleFactor: 2 })
                await addFittedWaveform(page, 'display: none', { waveHeightInPixel: 40, ...layout })
                await evaluateInPage(page, () => { window.waveform.draw(100) })
                const heights = await evaluateInPage(page, async () => {
                    const container = document.getElementById('container')
                    container.style.cssText = 'width: 300px'
                    const atOnce = container.getBoundingClientRect().height
                    await window.settle()
                    return [atOnce, container.getBoundingClientRect().height]
                })
                assert.deepEqual(heights, [40, 40])
                const shown = await state(page)
                assert.equal(shown.peaksAmount, 100)
                assert.deepEqual(shown.colors, [CLEAR, BLUE].sort())
                assert.deepEqual(shown.errors, [])
                assert.deepEqual(errors, [])
            }
        })

        test('a container that is as wide as its content does not resize endlessly', async () => {
            const { page, errors } = await openPage(browser)
            await addFittedWaveform(page, 'display: inline-block')
            const first = await state(page)
            await evaluateInPage(page, async () => { for (let i = 0; i < 5; i++) await window.settle() })
            const later = await state(page)
            assert.equal(later.canvasWidth, first.canvasWidth)
            assert.ok(later.canvasWidth > 100, `the canvas is ${later.canvasWidth} pixels wide`)
            assert.deepEqual(later.errors, [])
            assert.deepEqual(errors, [])
        })

        test('a width of the page for the canvas does not stretch it and causes no endless resizing', async () => {
            const { page, errors } = await openPage(browser)
            await evaluateInPage(page, () => { document.head.insertAdjacentHTML('beforeend', '<style>canvas { width: 100% }</style>') })
            await addFittedWaveform(page, 'width: 300px')
            for (const width of [451, 200, 310]) {
                await styleContainer(page, 'width', `${width}px`)
                const result = await state(page)
                assert.equal(result.displayedWidth, result.canvasWidth, `${width}`)
                assert.equal(result.displayedHeight, 100)
                assert.deepEqual(result.errors, [])
            }
            assert.deepEqual(errors, [])
        })

        test('in a flex row it grows and shrinks, with the min-width the readme asks for', async () => {
            const { page, errors } = await openPage(browser)
            await addFittedWaveform(page, 'flex: 1; min-width: 0')
            const widths = await evaluateInPage(page, async () => {
                const row = document.createElement('div')
                row.innerHTML = '<button style="width: 50px">Play</button>'
                document.body.appendChild(row)
                row.appendChild(document.getElementById('container'))
                const seen = []
                for (const width of [349, 649, 200]) {
                    row.style.cssText = `display: flex; width: ${width}px`
                    await window.settle()
                    seen.push(document.getElementById('c').width)
                }
                return seen
            })
            assert.deepEqual(widths, [299, 599, 149])
            assert.deepEqual(errors, [])
        })

        test('a canvas in inline elements uses the width of the block around them', async () => {
            const { page, errors } = await openPage(browser)
            await addFittedWaveform(page, 'width: 300px')
            const width = await evaluateInPage(page, async () => {
                const link = document.createElement('a')
                document.getElementById('container').appendChild(link).appendChild(document.getElementById('c'))
                window.waveform.draw(60)
                document.getElementById('container').style.width = '150px'
                await window.settle()
                return document.getElementById('c').width
            })
            assert.equal(width, 149)
            assert.deepEqual(errors, [])
        })

        test('sharp uses the pixels of the screen, without blurred edges', async () => {
            for (const ratio of [1, 1.25, 1.5, 2]) {
                const { page, errors } = await openPage(browser, { deviceScaleFactor: ratio })
                await addFittedWaveform(page, 'width: 300px', { sharp: true })
                const result = await state(page)
                assert.equal(result.canvasWidth, Math.round(299 * ratio), `ratio ${ratio}`)
                assert.ok(Math.abs(result.displayedWidth - 299) < 1, `ratio ${ratio}: ${result.displayedWidth}`)
                assert.ok(Math.abs(result.displayedHeight - 100) < 1, `ratio ${ratio}: ${result.displayedHeight}`)
                assert.equal(result.peaksAmount, 100, `ratio ${ratio}`)
                assert.deepEqual(result.colors, [CLEAR, BLUE, RED].sort(), `ratio ${ratio}`)
                assert.deepEqual(errors, [])
            }
        })

        test('the coordinates of a gradient are displayed pixels', async () => {
            const { page, errors } = await openPage(browser, { deviceScaleFactor: 2 })
            await addFittedWaveform(page, 'width: 300px', { sharp: true })
            const colors = await evaluateInPage(page, () => {
                const canvas = document.getElementById('c')
                const gradient = canvas.getContext('2d').createLinearGradient(0, 0, 0, 100)
                for (const [stop, color] of [[0, '#ff0000'], [0.2, '#ff0000'], [0.2, '#ffff00'], [1, '#ffff00']]) gradient.addColorStop(stop, color)
                window.waveform.setLayoutOptions({ peakTopFillStyle: gradient, peakBottomFillStyle: '#00ff00' })
                window.waveform.draw(0)
                return [36, 44, 150].map((y) => pixel(canvas, 0, y))
            })
            assert.deepEqual(colors, [RED, YELLOW, GREEN])
            assert.deepEqual(errors, [])
        })

        // changing the pixel ratio of an open page uses the DevTools protocol, which only Chromium has
        test('zooming the page repaints', { skip: browserName !== 'chromium' }, async () => {
            const { page, context, errors } = await openPage(browser)
            await addFittedWaveform(page, 'width: 300px', { sharp: true })
            const cdp = await context.newCDPSession(page)
            for (const ratio of [2, 3, 1]) {
                await cdp.send('Emulation.setDeviceMetricsOverride', { width: Math.round(1200 / ratio), height: 600, deviceScaleFactor: ratio, mobile: false })
                await page.waitForFunction((width) => document.getElementById('c').width === width, 299 * ratio, { timeout: 5000 })
            }
            assert.deepEqual(errors, [])
        })

    })

}
