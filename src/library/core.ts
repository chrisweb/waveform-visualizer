import { Canvas } from './canvas.js'
import { ColorReader, dependsOnPage, watchTheme } from './colors.js'
import type { IWaveColors } from './painting.js'
import { paint } from './painting.js'
import { hasChannels, toChannels } from './peaks.js'
import { Seeking } from './seeking.js'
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
    protected _stopWatchingTheme: (() => void) | null = null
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
        const channels = toChannels(this._waveData)
        const peaksAmount = channels.top.length

        if (peaksAmount === 0) {
            return
        }

        const playedPeaksAmount = Math.round(this._range! * (peaksAmount / 100))
        const colors = this._readColors()

        const painted = [playedPeaksAmount, ...Object.values(layout), ...Object.values(colors)]

        if (this._painted !== null && painted.every((value, index) => { return Object.is(value, this._painted![index]) })) {
            return
        }

        this._painted = painted

        // javascript code can pass the widths as strings
        const peakWidth = Number(layout.peakWidthInPixel)
        const spaceWidth = Number(layout.spaceWidthInPixel)

        paint(this._canvasElement, this._canvasContext, {
            channels: channels,
            playedPeaksAmount: playedPeaksAmount,
            // the canvas width is the width of all the peaks, plus the width of
            // all the spaces, the amount of spaces is equal to the amount of
            // peaks minus one
            canvasWidth: (peaksAmount * peakWidth) + ((peaksAmount - 1) * spaceWidth),
            canvasHeight: layout.waveHeightInPixel!,
            peakWidth: peakWidth,
            spaceWidth: spaceWidth,
            topPercentage: layout.waveTopPercentage!,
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

        const usesPageColors = Object.values(this._waveLayoutOptions).some(dependsOnPage)

        if (usesPageColors && this._stopWatchingTheme === null) {
            this._stopWatchingTheme = watchTheme(this._canvasElement, () => {
                this._colorReader!.reset()
                this._paint()
            })
        } else if (!usesPageColors) {
            this._stopWatchingPage()
        }

    }

    protected _stopWatchingPage(): void {

        this._stopWatchingTheme?.()
        this._stopWatchingTheme = null

    }

    public destroy(): void {

        this._isDestroyed = true

        this._seeking?.stop()
        this._stopWatchingPage()

    }

}
