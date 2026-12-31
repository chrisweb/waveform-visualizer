import { describe, test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { browserNames, launch, openPage, closePages, evaluateInPage, BLUE, YELLOW } from './helpers/browser.js'

// the default colors of the top peaks, upcoming (#f222ff) and played (#ffd319)
const DEFAULT_TOP = '242,34,255,255'
const DEFAULT_TOP_PROGRESS = '255,211,25,255'

const MIX = 'color-mix(in srgb, currentColor 50%, transparent)'

// the browsers round a color with an opacity differently
function near(actual, expected) {
    const a = actual.split(',').map(Number)
    return expected.split(',').map(Number).every((value, index) => Math.abs(value - a[index]) <= 2)
}

// adds a waveform with two peaks inside of an element with a text color
async function addThemedWaveform(page, layout, style = '') {
    await evaluateInPage(page, async ([options, css]) => {
        const { Waveform } = await import('/waveform.js')
        const sheet = document.createElement('style')
        sheet.textContent = `html { color: #0000ff; --wave: #0000ff } html.dark { color: #ffff00; --wave: #ffff00 } ${css}`
        document.head.appendChild(sheet)
        const wrapper = document.createElement('div')
        wrapper.id = 'wrapper'
        const canvas = makeCanvas()
        canvas.removeAttribute('style')
        document.body.appendChild(wrapper)
        wrapper.appendChild(canvas)
        window.waveform = new Waveform({ canvasElement: canvas, data: [100, 100], layout: testLayout(options) })
        window.waveform.draw(50)
        window.tops = () => [0, 1].map((index) => pixel(canvas, peakColumn(index), 10))
    }, [layout, style])
}

function tops(page) {
    return evaluateInPage(page, () => window.tops())
}

for (const browserName of browserNames()) {

    describe(`colors, ${browserName}`, () => {

        let browser
        before(async () => { browser = await launch(browserName) })
        afterEach(closePages)
        after(async () => { await browser.close() })

        test('the colors of the page are painted: the text color, a css variable and a mix', async () => {
            const { page, errors } = await openPage(browser)
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor', peakTopFillStyle: 'var(--wave)' })
            assert.deepEqual(await tops(page), [BLUE, BLUE])
            await evaluateInPage(page, (mix) => {
                window.waveform.setLayoutOptions({ peakTopFillStyle: mix })
                window.waveform.draw(50)
            }, MIX)
            const [played, upcoming] = await tops(page)
            assert.equal(played, BLUE)
            assert.ok(near(upcoming, '0,0,255,128'), upcoming)
            assert.deepEqual(errors, [])
        })

        test('a canvas that can not read page colors, like the one of older iPhones, still gets the right ones', async () => {
            const { page, errors } = await openPage(browser)
            await evaluateInPage(page, () => {
                // that canvas ignores these colors and keeps the previous one
                for (const name of ['fillStyle', 'strokeStyle']) {
                    const { get, set } = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, name)
                    Object.defineProperty(CanvasRenderingContext2D.prototype, name, {
                        get,
                        set(color) {
                            if (!/color-mix|var\(|currentcolor|light-dark/i.test(String(color))) {
                                set.call(this, color)
                            }
                        },
                    })
                }
            })
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor', peakTopFillStyle: MIX, peakBottomFillStyle: 'var(--wave)' })
            const [played, upcoming] = await tops(page)
            assert.equal(played, BLUE)
            assert.ok(near(upcoming, '0,0,255,128'), upcoming)
            assert.equal(await evaluateInPage(page, () => pixel(document.getElementById('c'), peakColumn(1), 90)), BLUE)
            assert.deepEqual(errors, [])
        })

        test('a paler text color for the upcoming peaks needs no mix', async () => {
            const { page, errors } = await openPage(browser)
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor', peakTopFillStyle: 'currentColor', peakOpacityPercentage: 50 })
            const [played, upcoming] = await tops(page)
            assert.equal(played, BLUE)
            assert.ok(near(upcoming, '0,0,255,128'), upcoming)
            assert.deepEqual(errors, [])
        })

        test('colors that can not be used get replaced by the default colors', async () => {
            const { page, errors } = await openPage(browser)
            const warnings = []
            page.on('console', (message) => { if (message.type() === 'warning') warnings.push(message.text()) })
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'nonsense(1)', peakTopFillStyle: 'var(--missing)' })
            assert.deepEqual(await tops(page), [DEFAULT_TOP_PROGRESS, DEFAULT_TOP])
            // Chromium has a warning of its own, about reading pixels
            assert.deepEqual(warnings.filter((warning) => !warning.startsWith('Canvas2D:')).sort(), [
                'the color "nonsense(1)" can not be used, the default color gets drawn instead',
                'the color "var(--missing)" can not be used, the default color gets drawn instead',
            ])
            assert.deepEqual(errors, [])
        })

        test('styles of the page for span elements do not change the colors', async () => {
            const { page, errors } = await openPage(browser)
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'color-mix(in srgb, currentColor 100%, transparent)', peakTopFillStyle: 'var(--wave)' }, 'span { color: red !important; background: red !important; border: 1px solid red !important }')
            assert.deepEqual(await tops(page), [BLUE, BLUE])
            assert.deepEqual(errors, [])
        })

        test('the colors of the system follow the color scheme', async () => {
            const { page, errors } = await openPage(browser, { colorScheme: 'light' })
            await addThemedWaveform(page, { peakTopFillStyle: 'CanvasText' }, ':root { color-scheme: light dark }')
            const light = (await tops(page))[1]
            await page.emulateMedia({ colorScheme: 'dark' })
            await page.waitForFunction((color) => window.tops()[1] !== color, light, { timeout: 5000 })
            assert.deepEqual(errors, [])
        })

        test('a theme switch repaints without a call of draw()', async () => {
            const { page, errors } = await openPage(browser)
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor', peakTopFillStyle: 'var(--wave)' })
            await evaluateInPage(page, () => { document.documentElement.classList.add('dark') })
            await page.waitForFunction(([first, second]) => window.tops()[0] === first && window.tops()[1] === second, [YELLOW, YELLOW], { timeout: 5000 })
            assert.deepEqual(errors, [])
        })

        test('a theme switch that fades ends with the new color, no transition starts on the canvas', async () => {
            const { page, errors } = await openPage(browser)
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor', peakTopFillStyle: 'currentColor' }, '#wrapper { transition: color 150ms } canvas { transition: background-color 1s, border-color 1s }')
            const animations = await evaluateInPage(page, () => {
                window.waveform.draw(50, true)
                return document.getElementById('c').getAnimations().length
            })
            assert.equal(animations, 0)
            await evaluateInPage(page, () => { document.documentElement.classList.add('dark') })
            await page.waitForFunction((color) => window.tops()[0] === color, YELLOW, { timeout: 5000 })
            assert.deepEqual(errors, [])
        })

        test('the color scheme of the system repaints', async () => {
            const { page, errors } = await openPage(browser, { colorScheme: 'light' })
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor' }, '@media (prefers-color-scheme: dark) { html { color: #ffff00 } }')
            assert.equal((await tops(page))[0], BLUE)
            await page.emulateMedia({ colorScheme: 'dark' })
            await page.waitForFunction((color) => window.tops()[0] === color, YELLOW, { timeout: 5000 })
            assert.deepEqual(errors, [])
        })

        test('in the high contrast mode the colors of the waveform stay, currentColor is the text color the user sees', async () => {
            const { page, errors } = await openPage(browser, { forcedColors: 'active' })
            await addThemedWaveform(page, { peakTopProgressFillStyle: 'currentColor', peakTopFillStyle: '#ffff00' })
            const [played, upcoming] = await tops(page)
            const textColor = await evaluateInPage(page, () => getComputedStyle(document.getElementById('c')).color)
            assert.equal(played, `${textColor.match(/\d+/g).join(',')},255`)
            assert.equal(upcoming, YELLOW)
            assert.deepEqual(errors, [])
        })

    })

}
