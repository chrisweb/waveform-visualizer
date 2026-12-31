import { ElementChanges } from './changes.js'
import type { IWaveSliderOptions } from './options.js'

// a press that moves less than this (in css pixels) is a click
const DRAG_DISTANCE = 3

const DEFAULT_STEP_IN_PERCENT = 5

// the browser sends a click right after the release of a mouse button
const CLICK_DELAY_IN_MILLISECONDS = 500

// when a drag ended. This belongs to the canvas: the callback can lead to a new
// waveform on the same canvas before the click arrives
const dragEnds = new WeakMap<HTMLCanvasElement, number>()

// what the waveform does for the user input
export interface ISeekingHost {
    // false: nobody wants to know the position, the input does nothing
    canReport: () => boolean;
    // tells the player to go to that position
    report: (positionInPercent: number) => void;
    // the position in percent that is displayed
    getPosition: () => number;
    // displays another position
    showPosition: (positionInPercent: number) => void;
    // displays the position of the player again
    showPlayerPosition: () => void;
}

// what the user does with the waveform to change the position of the player:
// clicks, drags and keys
export class Seeking {

    protected _canvasElement: HTMLCanvasElement
    protected _host: ISeekingHost
    protected _press: { pointerId: number, clientX: number, state: 'pressed' | 'dragging' | 'cancelled' } | null = null
    protected _slider: IWaveSliderOptions | null = null
    protected _dragChanges: ElementChanges
    protected _sliderChanges: ElementChanges

    constructor(canvasElement: HTMLCanvasElement, host: ISeekingHost) {

        this._canvasElement = canvasElement
        this._host = host
        this._dragChanges = new ElementChanges(canvasElement)
        this._sliderChanges = new ElementChanges(canvasElement)

        this._canvasElement.addEventListener('click', this._onClick)

    }

    public isDragging(): boolean {

        return this._press?.state === 'dragging'

    }

    public setDragToSeek(isEnabled: boolean): void {

        const canvasElement = this._canvasElement

        if (isEnabled) {

            canvasElement.addEventListener('pointerdown', this._onPointerDown)
            canvasElement.addEventListener('pointermove', this._onPointerMove)
            canvasElement.addEventListener('pointerup', this._onPointerUp)
            canvasElement.addEventListener('pointercancel', this._onPointerCancel)

            // a horizontal touch drags the position, a vertical one still
            // scrolls the page
            this._dragChanges.setStyle('touch-action', 'pan-y')
            // a drag must not select the text around the canvas
            this._dragChanges.setStyle('-webkit-user-select', 'none')
            this._dragChanges.setStyle('user-select', 'none')

        } else {

            canvasElement.removeEventListener('pointerdown', this._onPointerDown)
            canvasElement.removeEventListener('pointermove', this._onPointerMove)
            canvasElement.removeEventListener('pointerup', this._onPointerUp)
            canvasElement.removeEventListener('pointercancel', this._onPointerCancel)

            this._dragChanges.undo()
            this._cancelDrag()
            this._endPress()

        }

    }

    public setSlider(slider: IWaveSliderOptions | null): void {

        this._slider = slider

        if (slider === null) {
            this._canvasElement.removeEventListener('keydown', this._onKeyDown)
            this._sliderChanges.undo()
            return
        }

        this._canvasElement.addEventListener('keydown', this._onKeyDown)

        this._sliderChanges.setAttribute('role', 'slider')
        this._sliderChanges.setAttribute('aria-label', slider.label)
        this._sliderChanges.setAttribute('aria-valuemin', '0')
        this._sliderChanges.setAttribute('aria-valuemax', '100')

        if (!this._canvasElement.hasAttribute('tabindex')) {
            this._sliderChanges.setAttribute('tabindex', '0')
        }

        this.updateSlider()

    }

    // tells screen readers the position that is displayed
    public updateSlider(): void {

        if (this._slider === null) {
            return
        }

        const position = this._host.getPosition()

        this._sliderChanges.setAttribute('aria-valuenow', String(Math.round(position)))
        this._sliderChanges.setAttribute('aria-valuetext', this._slider.valueText?.(position) ?? null)

    }

    public stop(): void {

        this._canvasElement.removeEventListener('click', this._onClick)

        // the drawing stays the way it is
        this._endPress()
        this.setDragToSeek(false)
        this.setSlider(null)

    }

    protected _onClick = (event: MouseEvent): void => {

        // the click at the end of a drag, a click of a script or a screen
        // reader has no detail
        const dragEnd = dragEnds.get(this._canvasElement)

        if (dragEnd !== undefined && event.detail > 0 && event.timeStamp - dragEnd < CLICK_DELAY_IN_MILLISECONDS) {
            return
        }

        if (!this._host.canReport()) {
            return
        }

        const position = this._getPositionOf(event)

        if (position === null) {
            return
        }

        event.preventDefault()

        this._host.report(position)

    }

    protected _onPointerDown = (event: PointerEvent): void => {

        dragEnds.delete(this._canvasElement)

        if (event.button !== 0 || !event.isPrimary) {
            return
        }

        if (!this._host.canReport() || this._getPositionOf(event) === null) {
            return
        }

        this._press = { pointerId: event.pointerId, clientX: event.clientX, state: 'pressed' }

        // the canvas gets the events of the pointer until it is released, also
        // when it leaves the canvas
        this._canvasElement.setPointerCapture(event.pointerId)
        this._canvasElement.ownerDocument.addEventListener('keydown', this._onKeyDownDuringPress, true)
        // the document gets this event when the canvas is not in it any more
        this._canvasElement.ownerDocument.addEventListener('lostpointercapture', this._onPointerCancel)

    }

    protected _onPointerMove = (event: PointerEvent): void => {

        if (this._press === null || this._press.pointerId !== event.pointerId) {
            return
        }

        if (event.type === 'pointermove' && event.buttons === 0) {
            // it got released without telling the canvas
            this._onPointerCancel(event)
            return
        }

        if (this._press.state === 'pressed' && Math.abs(event.clientX - this._press.clientX) >= DRAG_DISTANCE) {
            this._press.state = 'dragging'
        }

        const position = this._getPositionOf(event)

        if (this.isDragging() && position !== null) {
            this._host.showPosition(position)
        }

    }

    protected _onPointerUp = (event: PointerEvent): void => {

        // the pointer can be released somewhere else than it moved last
        this._onPointerMove(event)

        if (this._press === null || this._press.pointerId !== event.pointerId) {
            return
        }

        const { state } = this._press

        this._endPress()

        if (state !== 'pressed') {
            dragEnds.set(this._canvasElement, event.timeStamp)
        }

        if (state === 'dragging') {
            this._host.report(this._host.getPosition())
        }

    }

    // the browser took over the pointer, for example to scroll the page
    protected _onPointerCancel = (event: PointerEvent): void => {

        if (this._press !== null && this._press.pointerId === event.pointerId) {
            this._cancelDrag()
            this._endPress()
        }

    }

    protected _onKeyDownDuringPress = (event: KeyboardEvent): void => {

        if (event.key === 'Escape' && this.isDragging()) {
            // not for the page, it could close the dialog the waveform is in
            event.preventDefault()
            event.stopPropagation()
            this._cancelDrag()
        }

    }

    protected _cancelDrag(): void {

        if (this._press !== null && this.isDragging()) {
            this._press.state = 'cancelled'
            this._host.showPlayerPosition()
        }

    }

    protected _endPress(): void {

        this._press = null
        this._canvasElement.ownerDocument.removeEventListener('keydown', this._onKeyDownDuringPress, true)
        this._canvasElement.ownerDocument.removeEventListener('lostpointercapture', this._onPointerCancel)

    }

    protected _onKeyDown = (event: KeyboardEvent): void => {

        if (!this._host.canReport() || this.isDragging() || event.altKey || event.ctrlKey || event.metaKey) {
            return
        }

        const distance = this._getKeyDistance(event.key)

        if (distance === null) {
            return
        }

        // these keys also scroll the page
        event.preventDefault()

        const previousPosition = this._host.getPosition()
        const position = Math.min(100, Math.max(0, previousPosition + distance))

        if (position !== previousPosition) {
            this._host.showPosition(position)
            this._host.report(position)
        }

    }

    // how far a key moves the position, null if it is not a key of a slider
    protected _getKeyDistance(key: string): number | null {

        // javascript code can pass it as a string
        const step = Number(this._slider?.stepInPercent ?? DEFAULT_STEP_IN_PERCENT)

        switch (key) {
            case 'ArrowRight':
            case 'ArrowUp':
                return step
            case 'ArrowLeft':
            case 'ArrowDown':
                return -step
            case 'PageUp':
                return step * 2
            case 'PageDown':
                return -step * 2
            case 'Home':
                return -100
            case 'End':
                return 100
            default:
                return null
        }

    }

    // the position of the event in percent, null if the canvas is not displayed
    protected _getPositionOf(event: MouseEvent): number | null {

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
        // script has the position 0 in the page, the edges of the canvas can
        // be between two pixels, and a drag can leave the canvas
        return Math.min(100, Math.max(0, positionInPercent))

    }

}
