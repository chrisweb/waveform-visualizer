import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import { installPageHelpers } from './page-helpers.js'

const DIST_DIRECTORY = fileURLToPath(new URL('../../../dist/', import.meta.url))
const ORIGIN = 'http://waveform.test'

const BROWSER_TYPES = { chromium, firefox, webkit }

// fail a test with a clear message instead of waiting for the time limit of the test
const EVALUATE_TIMEOUT = 15000
const LAUNCH_TIMEOUT = 30000

// pixels, as the pixel() page helper returns them: 'red,green,blue,alpha'
export const RED = '255,0,0,255'
export const GREEN = '0,255,0,255'
export const BLUE = '0,0,255,255'
export const YELLOW = '255,255,0,255'
export const BLACK = '0,0,0,255'
export const CLEAR = '0,0,0,0'

function withTimeout(promise, milliseconds, what) {
    // the original promise may still reject later (when its page gets closed), handle that
    promise.catch(() => {})
    let timer
    const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(() => {
            reject(new Error(`${what} did not finish within ${milliseconds / 1000}s`))
        }, milliseconds)
    })
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

// page.evaluate() with a time limit
export function evaluateInPage(page, pageFunction, arg) {
    return withTimeout(page.evaluate(pageFunction, arg), EVALUATE_TIMEOUT, 'the test code in the page')
}

// the browsers the tests run in: chromium, or the comma separated list of the
// PLAYWRIGHT_BROWSERS environment variable
export function browserNames() {
    const names = (process.env.PLAYWRIGHT_BROWSERS || 'chromium')
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name !== '')
    for (const name of names) {
        if (!(name in BROWSER_TYPES)) {
            throw new Error(`unknown browser "${name}" in PLAYWRIGHT_BROWSERS, use chromium, firefox or webkit`)
        }
    }
    return names
}

export async function launch(browserName, launchOptions = {}) {
    try {
        return await BROWSER_TYPES[browserName].launch({ headless: true, timeout: LAUNCH_TIMEOUT, ...launchOptions })
    } catch (error) {
        if (/Executable doesn't exist/i.test(error.message)) {
            throw new Error(`${browserName} is not installed, run: npx playwright install ${browserName}`, { cause: error })
        }
        throw error
    }
}

// contexts opened by the current test, closed by closePages() after each test
const openContexts = []

export async function closePages() {
    const contexts = openContexts.splice(0)
    await Promise.all(contexts.map((context) => context.close()))
}

// opens a page and collects its errors: page errors and console.error calls
// contextOptions: for example the pixel ratio (deviceScaleFactor)
export async function openContextPage(browser, contextOptions = {}) {
    const context = await browser.newContext(contextOptions)
    openContexts.push(context)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
        if (message.type() === 'error') {
            errors.push(`console.error: ${message.text()}`)
        }
    })
    return { page, context, errors }
}

// opens an empty page that can import the build of the library from
// '/waveform.js', without a server: the requests get answered from here
export async function openPage(browser, contextOptions = {}) {
    const { page, context, errors } = await openContextPage(browser, contextOptions)
    await page.addInitScript(installPageHelpers)
    await page.route(`${ORIGIN}/**`, (route) => {
        const url = new URL(route.request().url())
        if (url.pathname === '/waveform.js') {
            return route.fulfill({ path: path.join(DIST_DIRECTORY, 'index.js'), contentType: 'text/javascript' })
        }
        return route.fulfill({ body: '<!doctype html><html><head><link rel="icon" href="data:,"></head><body></body></html>', contentType: 'text/html' })
    })
    await page.goto(`${ORIGIN}/`)

    // the types of the listeners on an element, or on the document or the window (Chromium only, it uses the DevTools protocol)
    const getListenerTypes = async (expression) => {
        const cdp = await context.newCDPSession(page)
        const { result } = await cdp.send('Runtime.evaluate', { expression })
        const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId })
        await cdp.detach()
        return listeners.map((listener) => listener.type).sort()
    }

    const countClickListeners = async (selector) => {
        const types = await getListenerTypes(`document.querySelector(${JSON.stringify(selector)})`)
        return types.filter((type) => type === 'click').length
    }

    return { page, context, errors, countClickListeners, getListenerTypes }
}

// a real mouse click on an element, at a horizontal position given as a
// fraction of its displayed width (0.5 is the middle)
export async function clickAt(page, selector, fraction) {
    const box = await page.locator(selector).boundingBox()
    await page.mouse.click(box.x + (box.width * fraction), box.y + (box.height / 2))
}
