import type { IWaveClickCallback } from './options.js'

// what the user does with the waveform to change the position of the player
export class Seeking {

    protected _canvasElement: HTMLCanvasElement
    protected _getCallback: () => IWaveClickCallback | null

    constructor(canvasElement: HTMLCanvasElement, getCallback: () => IWaveClickCallback | null) {

        this._canvasElement = canvasElement
        this._getCallback = getCallback

        this._canvasElement.addEventListener('click', this._onClick)

    }

    public stop(): void {

        this._canvasElement.removeEventListener('click', this._onClick)

    }

    protected _onClick = (event: MouseEvent): void => {

        const callback = this._getCallback()

        if (callback === null) {
            return
        }

        const positionInPercent = this._getPositionInPercent(event)

        if (positionInPercent === null) {
            return
        }

        event.preventDefault()

        callback(positionInPercent)

    }

    // null if the canvas is not displayed
    protected _getPositionInPercent(event: MouseEvent): number | null {

        // the position of a click is measured in the pixels of the page (css
        // pixels), so it has to be compared with the width the canvas is
        // displayed with, which is not canvas.width (the amount of pixels
        // that got drawn) when the canvas is scaled with css, for example
        // with a width of 100%
        const rectangle = this._canvasElement.getBoundingClientRect()

        if (rectangle.width === 0) {
            return null
        }

        const positionInPercent = ((event.clientX - rectangle.left) / rectangle.width) * 100

        // the position can be outside of the canvas: a click triggered by a
        // script has the position 0 in the page, and the edges of the canvas
        // can be between two pixels
        return Math.min(100, Math.max(0, positionInPercent))

    }

}
