import type { IFillStyle } from './painting.js'

// colors that a canvas can not work out itself, or only in some browsers, and
// the colors of the system, which are different in light and dark
const PAGE_COLOR = /currentcolor|var\(|light-dark\(|color-mix\(|\b(canvas|canvastext|linktext|visitedtext|activetext|buttonface|buttontext|buttonborder|field|fieldtext|highlight|highlighttext|selecteditem|selecteditemtext|mark|marktext|graytext|accentcolor|accentcolortext)\b/i
const CURRENT_COLOR = /^\s*currentcolor\s*$/i

// if the color can change when the page changes, for example its theme
export function dependsOnPage(color: IFillStyle): boolean {

    return typeof color === 'string' && PAGE_COLOR.test(color)

}

// Lets css work out the colors, the canvas only gets the results. A canvas
// ignores a color it can not read and keeps painting with the previous one:
// Safari could use color-mix() in css long before it could use it in a canvas,
// no browser knows css variables in a canvas, and currentColor is black in
// some of them.
export class ColorReader {

    protected _canvasElement: HTMLCanvasElement
    // null: css can not use the color either
    protected _colors = new Map<string, string | null>()
    protected _reportedColors = new Set<string>()

    constructor(canvasElement: HTMLCanvasElement) {

        this._canvasElement = canvasElement

    }

    public read(color: IFillStyle, defaultColor: string): IFillStyle {

        if (typeof color !== 'string') {
            return color
        }

        const { isConnected, ownerDocument } = this._canvasElement

        if (!isConnected || ownerDocument.defaultView === null) {
            // css works out nothing outside of the document, or in a document
            // without a window (of a template, or of an iframe that got removed)
            return dependsOnPage(color) ? defaultColor : color
        }

        let result = this._colors.get(color)

        if (result === undefined) {
            result = this._compute(color)
            this._colors.set(color, result)
        }

        if (result === null) {

            if (!this._reportedColors.has(color)) {
                this._reportedColors.add(color)
                console.warn(`the color "${color}" can not be used, the default color gets drawn instead`)
            }

            return defaultColor

        }

        return result

    }

    // the next read() asks the page again
    public reset(): void {

        this._colors.clear()

    }

    protected _compute(color: string): string | null {

        const view = this._canvasElement.ownerDocument.defaultView!

        if (CURRENT_COLOR.test(color)) {
            // in the high contrast mode of windows this is the color the
            // user really sees
            return view.getComputedStyle(this._canvasElement).color
        }

        // an element inside of the canvas element is never visible, but it
        // gets the text color and the css variables of the canvas element
        // (without touching the styles of the canvas element, which could
        // start transitions)
        const probe = this._canvasElement.ownerDocument.createElement('span')

        // the high contrast mode must not replace the colors of the waveform
        probe.style.setProperty('forced-color-adjust', 'none', 'important')
        // the page can have styles for this element
        probe.style.setProperty('color', 'inherit', 'important')
        probe.style.setProperty('background-color', color, 'important')
        probe.style.setProperty('border-top-color', color, 'important')

        this._canvasElement.appendChild(probe)

        const { backgroundColor, borderTopColor } = view.getComputedStyle(probe)

        // a color this browser does not know does not get set at all. A css
        // variable always gets set, if it is missing or holds something this
        // browser does not know then the background gets transparent and the
        // border gets the text color
        const isUsable = probe.style.backgroundColor !== '' && backgroundColor === borderTopColor

        probe.remove()

        return isUsable ? backgroundColor : null

    }

}

// if the element is one of those the node is in, also when the node is in a
// shadow root
function isAround(element: Node, node: Node): boolean {

    let current: Node | undefined = node

    while (current !== undefined && !element.contains(current)) {
        current = (current.getRootNode() as ShadowRoot).host
    }

    return current !== undefined

}

// calls back when the colors of the page may have changed, returns a function
// that stops watching
export function watchTheme(canvasElement: HTMLCanvasElement, onChange: () => void): () => void {

    const { ownerDocument } = canvasElement
    const view = ownerDocument.defaultView!

    // the class or the attribute that switches the theme
    const observer = new view.MutationObserver(onChange)

    observer.observe(ownerDocument.documentElement, { attributes: true })
    observer.observe(ownerDocument.body, { attributes: true })

    const colorScheme = view.matchMedia('(prefers-color-scheme: dark)')

    colorScheme.addEventListener('change', onChange)

    // while a color fades, the page still reports the previous one
    const onTransitionEnd = (event: Event) => {
        if (isAround(event.target as Node, canvasElement)) {
            onChange()
        }
    }

    ownerDocument.addEventListener('transitionend', onTransitionEnd)

    return () => {
        observer.disconnect()
        colorScheme.removeEventListener('change', onChange)
        ownerDocument.removeEventListener('transitionend', onTransitionEnd)
    }

}
