import { Canvas } from './canvas.js'
import { ColorReader, dependsOnPage, watchTheme } from './colors.js'
import type { IWaveColors } from './painting.js'
import { paint } from './painting.js'
import { fitPeaks, hasChannels, toChannels } from './peaks.js'
import { Seeking } from './seeking.js'
import { getContentWidth, getDisplayedSize, getGeometry, watchPixelRatio, watchSize } from './sizing.js'
import { DEFAULT_COLORS, DEFAULT_LAYOUT_OPTIONS } from './options.js'
import type { IWaveClickCallback, IWaveCoreOptions, IWaveData, IWaveLayoutOptions } from './options.js'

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

        }

    }

    public setCanvasElement(canvasElement: HTMLCanvasElement): void {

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

        this._seeking = new Seeking(canvasElement, () => { return this._waveClickCallback })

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
        this._range = range || 0

        if (force) {
            this._painted = null
            this._colorReader!.reset()
        }

        this._watchPage()
        this._paint()

    }

    // paints the latest range, if that changes anything
    protected _paint(): void {

        const layout = this._waveLayoutOptions
        const canvasElement = this._canvasElement
        const channels = toChannels(this._waveData)

        if (channels.top.length === 0) {
            return
        }

        let availableWidth: number | null = null

        if (layout.fitContainer) {

            if (canvasElement.parentElement === null) {
                console.warn('can not draw, the canvas element has no parent element to fit into')
                return
            }

            availableWidth = getContentWidth(canvasElement.parentElement)

        }

        const pixelRatio = canvasElement.ownerDocument.defaultView!.devicePixelRatio
        const geometry = getGeometry(layout, channels.top.length, availableWidth, pixelRatio)
        const { peaksAmount, canvasWidth, canvasHeight, ratio } = geometry
        const displayedSize = getDisplayedSize(canvasElement)

        if (layout.sharp) {
            displayedSize.setStyle('height', `${canvasHeight / ratio}px`)
        } else {
            displayedSize.undo()
        }

        if (peaksAmount < 1) {
            // the container is not displayed (or too narrow). The canvas
            // already gets its height, the page must not move when the
            // container shows up
            canvasElement.height = canvasHeight
            this._painted = null
            return
        }

        if (layout.sharp) {
            displayedSize.setStyle('width', `${canvasWidth / ratio}px`)
        }

        const playedPeaksAmount = Math.round(this._range! * (peaksAmount / 100))
        const colors = this._readColors()

        const painted = [playedPeaksAmount, peaksAmount, ratio, ...Object.values(layout), ...Object.values(colors)]

        if (this._painted !== null && painted.every((value, index) => { return Object.is(value, this._painted![index]) })) {
            return
        }

        this._painted = painted

        paint(canvasElement, this._canvasContext, {
            channels: { top: fitPeaks(channels.top, peaksAmount), bottom: fitPeaks(channels.bottom, peaksAmount) },
            playedPeaksAmount: playedPeaksAmount,
            geometry: geometry,
            colors: colors,
            opacity: layout.peakOpacityPercentage! / 100,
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

        if (this._isDestroyed) {
            return
        }

        const layout = this._waveLayoutOptions
        const canvasElement = this._canvasElement
        const view = canvasElement.ownerDocument.defaultView!
        const paintAgain = () => { this._paint() }

        const container = layout.fitContainer ? canvasElement.parentElement : null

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
        this._watchers.forEach((watcher) => { watcher.stop() })
        this._watchers.clear()

    }

}
