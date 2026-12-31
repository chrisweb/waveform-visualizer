import { Canvas } from './canvas.js'
import { ColorReader, dependsOnPage, watchTheme } from './colors.js'
import type { IWaveColors } from './painting.js'
import { paint } from './painting.js'
import { fitPeaks, hasChannels, toChannels } from './peaks.js'
import { Seeking } from './seeking.js'
import { getContainer, getContentWidth, getDisplayedSize, getGeometry, watchPixelRatio, watchSize } from './sizing.js'
import { DEFAULT_COLORS, DEFAULT_LAYOUT_OPTIONS } from './options.js'
import type { IWaveClickCallback, IWaveCoreOptions, IWaveData, IWaveLayoutOptions, IWaveSliderOptions } from './options.js'

export class Waveform {

    // the default values, every waveform starts with a copy of them
    static layoutOptions: IWaveLayoutOptions = { ...DEFAULT_LAYOUT_OPTIONS }

    protected _canvasContext!: CanvasRenderingContext2D
    protected _canvasElement!: HTMLCanvasElement
    protected _waveData: IWaveData = []
    // every waveform has its own copy of the default layout options, the
    // options of one waveform must not change the others (or the defaults)
    protected _waveLayoutOptions: IWaveLayoutOptions = { ...Waveform.layoutOptions }
    // the range of the latest draw(), null before the first one
    protected _range: number | null = null
    // the position in percent that is displayed: the range, or where the user
    // moved it to
    protected _position = 0
    protected _dragToSeek = false
    protected _slider: IWaveSliderOptions | null = null
    // everything the latest painting depends on, null if the next draw has to
    // paint in any case
    protected _painted: unknown[] | null = null
    protected _colorReader: ColorReader | null = null
    // what gets watched to know when to paint again, by name
    protected _watchers = new Map<string, { subject: object, stop: () => void }>()
    protected _isDestroyed = false
    protected _waveClickCallback: IWaveClickCallback | null = null
    protected _seeking: Seeking | null = null

    constructor(waveCoreOptions?: IWaveCoreOptions) {

        if (waveCoreOptions !== undefined) {

            if (waveCoreOptions.canvasElement !== undefined) {
                this.setCanvasElement(waveCoreOptions.canvasElement)
            }

            if (waveCoreOptions.data !== undefined) {
                this.setWaveData(waveCoreOptions.data)
            }

            if (waveCoreOptions.layout !== undefined) {
                this.setLayoutOptions(waveCoreOptions.layout)
            }

            if (waveCoreOptions.waveformClickCallback !== undefined) {
                this.setWaveformClickCallback(waveCoreOptions.waveformClickCallback)
            }

            if (waveCoreOptions.dragToSeek !== undefined) {
                this.setDragToSeek(waveCoreOptions.dragToSeek)
            }

            if (waveCoreOptions.slider !== undefined) {
                this.setSlider(waveCoreOptions.slider)
            }

        }

    }

    public setCanvasElement(canvasElement: HTMLCanvasElement): void {

        if (canvasElement !== undefined && canvasElement === this._canvasElement && !this._isDestroyed) {
            // the same canvas again (it may have the focus): only paint it again
            this._painted = null
            return
        }

        const canvas = new Canvas()

        // this throws if the element can not be used, the current canvas
        // element (if there is one) then stays
        const canvasContext = canvas.getContext(canvasElement)

        // the listeners of the canvas element that gets replaced
        this.destroy()

        this._canvasElement = canvasElement
        this._canvasContext = canvasContext

        this._colorReader = new ColorReader(canvasElement)
        this._isDestroyed = false

        // nothing got painted on the new canvas yet
        this._painted = null

        this._seeking = new Seeking(canvasElement, {
            canReport: () => { return this._waveClickCallback !== null },
            report: (positionInPercent) => { this._reportPosition(positionInPercent) },
            getPosition: () => { return this._position },
            showPosition: (positionInPercent) => { this._showPosition(positionInPercent) },
            showPlayerPosition: () => { this._showPosition(this._range ?? 0) },
        })
        this._seeking.setDragToSeek(this._dragToSeek)
        this._seeking.setSlider(this._slider)

    }

    public getCanvasElement(): HTMLCanvasElement {

        return this._canvasElement

    }

    public setWaveData(data: IWaveData): void {

        // the next draw paints even if the range did not change
        this._painted = null

        // no data (for example a song that has no peaks) is the same as empty data
        this._waveData = data ?? []

        if (hasChannels(this._waveData) && this._waveData.length > 2) {
            console.warn(`only the first two channels get drawn, the wave data has ${this._waveData.length}`)
        }

    }

    public getWaveData(): IWaveData {

        return this._waveData

    }

    public setLayoutOptions(layout: IWaveLayoutOptions): void {

        // the next draw compares the options with the ones of the latest
        // painting, and repaints if at least one of them is different
        Object.assign(this._waveLayoutOptions, layout)

        this._colorReader?.reset()

    }

    public getLayoutOptions(): IWaveLayoutOptions {

        return this._waveLayoutOptions

    }

    public setWaveformClickCallback(waveformClickCallback: IWaveClickCallback): void {

        this._waveClickCallback = waveformClickCallback

    }

    public getWaveformClickCallback(): IWaveClickCallback | null {

        return this._waveClickCallback

    }

    public setDragToSeek(isEnabled: boolean): void {

        this._dragToSeek = isEnabled
        this._seeking?.setDragToSeek(isEnabled)

    }

    public getDragToSeek(): boolean {

        return this._dragToSeek

    }

    public setSlider(slider: IWaveSliderOptions | null): void {

        this._slider = slider
        this._seeking?.setSlider(slider)

    }

    public getSlider(): IWaveSliderOptions | null {

        return this._slider

    }

    /**
     * 
     * @param range 
     */
    public draw(range: number = 0, force = false): void {

        if (this._canvasElement === undefined) {
            // nothing to draw on
            console.warn('can not draw, no canvas element set')
            return
        }

        if (toChannels(this._waveData).top.length === 0) {
            // nothing to draw
            console.warn('can not draw, peaks array (waveData) is empty')
            return
        }

        if (range < 0 || range > 100) {
            console.warn('range value must be >= 0 and <= 100')
            return
        }

        // a range that is not a number is a range of 0: the progress of a song
        // is NaN as long as its duration is not known
        // (javascript code can pass it as a string)
        this._range = Number(range) || 0

        if (force) {
            this._painted = null
            this._colorReader!.reset()
        }

        this._watchPage()

        // the user decides during a drag, the player gets its turn afterwards
        if (!this._seeking?.isDragging()) {
            this._showPosition(this._range)
        }

    }

    protected _reportPosition(positionInPercent: number): void {

        // from now on this is where the player is, it may be paused and not
        // call draw()
        if (this._range !== null) {
            this._range = positionInPercent
        }

        this._waveClickCallback!(positionInPercent)

    }

    protected _showPosition(positionInPercent: number): void {

        this._position = positionInPercent
        this._seeking?.updateSlider()

        // the host decides about the first painting
        if (this._range !== null) {
            this._paint()
        }

    }

    // paints the current position, if that changes anything
    protected _paint(): void {

        const layout = this._waveLayoutOptions
        const canvasElement = this._canvasElement
        const channels = toChannels(this._waveData)

        if (channels.top.length === 0) {
            return
        }

        let availableWidth: number | null = null

        if (layout.fitContainer) {

            const container = getContainer(canvasElement)

            if (container === null) {
                console.warn('can not draw, the canvas element has no parent element to fit into')
                return
            }

            availableWidth = getContentWidth(container)

        }

        const pixelRatio = canvasElement.ownerDocument.defaultView?.devicePixelRatio ?? 1
        const geometry = getGeometry(layout, channels.top.length, availableWidth, pixelRatio)
        const { peaksAmount, canvasWidth, canvasHeight, ratio } = geometry

        if (peaksAmount < 1) {
            // the container is not displayed (or too narrow). The canvas
            // already gets its height, the page must not move when the
            // container shows up
            if (canvasElement.height !== Math.floor(canvasHeight)) {
                canvasElement.height = canvasHeight
                this._setDisplayedSize({ height: canvasHeight / ratio })
            }
            this._painted = null
            return
        }

        const playedPeaksAmount = Math.round(this._position * (peaksAmount / 100))
        const colors = this._readColors()

        const painted = [playedPeaksAmount, peaksAmount, ratio, ...Object.values(layout), ...Object.values(colors)]

        if (this._painted !== null && painted.every((value, index) => { return Object.is(value, this._painted![index]) })) {
            return
        }

        this._painted = painted
        this._setDisplayedSize({ height: canvasHeight / ratio, width: canvasWidth / ratio })

        paint(canvasElement, this._canvasContext, {
            channels: { top: fitPeaks(channels.top, peaksAmount), bottom: fitPeaks(channels.bottom, peaksAmount) },
            playedPeaksAmount: playedPeaksAmount,
            geometry: geometry,
            colors: colors,
            opacity: layout.peakOpacityPercentage! / 100,
        })

    }

    // a sharp canvas has more pixels than it is displayed with, and css of the
    // page (like a width of 100%) must not stretch a waveform that fits
    protected _setDisplayedSize(size: Record<string, number>): void {

        const displayedSize = getDisplayedSize(this._canvasElement)

        if (!this._waveLayoutOptions.sharp && !this._waveLayoutOptions.fitContainer) {
            displayedSize.undo()
            return
        }

        Object.entries(size).forEach(([name, pixels]) => {
            displayedSize.setStyle(name, `${pixels}px`)
        })

    }

    protected _readColors(): IWaveColors {

        const layout = this._waveLayoutOptions
        const colorReader = this._colorReader!

        const read = (color: IWaveLayoutOptions['peakTopFillStyle'], defaultColor: string) => {
            return colorReader.read(color || defaultColor, defaultColor)
        }

        return {
            background: read(layout.waveBackgroundFillStyle, DEFAULT_COLORS.background),
            top: read(layout.peakTopFillStyle, DEFAULT_COLORS.top),
            bottom: read(layout.peakBottomFillStyle, DEFAULT_COLORS.bottom),
            topProgress: read(layout.peakTopProgressFillStyle, DEFAULT_COLORS.topProgress),
            bottomProgress: read(layout.peakBottomProgressFillStyle, DEFAULT_COLORS.bottomProgress),
        }

    }

    // starts (or stops) to watch what the waveform depends on
    protected _watchPage(): void {

        const layout = this._waveLayoutOptions
        const canvasElement = this._canvasElement
        const view = canvasElement.ownerDocument.defaultView

        // a document without a window never changes
        if (this._isDestroyed || view === null) {
            return
        }

        const paintAgain = () => { this._paint() }

        const container = layout.fitContainer ? getContainer(canvasElement) : null

        this._watch('size', container, (element) => { return watchSize(element, paintAgain) })
        this._watch('pixel ratio', layout.sharp ? view : null, (window) => { return watchPixelRatio(window, paintAgain) })

        const usesPageColors = Object.values(layout).some(dependsOnPage)

        this._watch('theme', usesPageColors ? canvasElement : null, (element) => {
            return watchTheme(element, () => {
                this._colorReader!.reset()
                this._paint()
            })
        })

    }

    // subject: what gets watched, null to stop
    protected _watch<T extends object>(name: string, subject: T | null, start: (subject: T) => () => void): void {

        const watcher = this._watchers.get(name)

        if (watcher?.subject === subject) {
            return
        }

        watcher?.stop()
        this._watchers.delete(name)

        if (subject !== null) {
            this._watchers.set(name, { subject: subject, stop: start(subject) })
        }

    }

    public destroy(): void {

        this._isDestroyed = true

        this._seeking?.stop()
        this._seeking = null
        this._watchers.forEach((watcher) => { watcher.stop() })
        this._watchers.clear()

    }

}
