import { Canvas } from './canvas.js'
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
    protected _latestRange: number | null = null
    // the layout options of the latest drawing
    protected _latestLayoutOptions: IWaveLayoutOptions = {}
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
        this._seeking?.stop()

        this._canvasElement = canvasElement
        this._canvasContext = canvasContext

        // reset the _latestRange, the next draw has to paint
        // the new canvas even if the range did not change
        this._latestRange = null

        this._seeking = new Seeking(canvasElement, () => { return this._waveClickCallback })

    }

    public getCanvasElement(): HTMLCanvasElement {

        return this._canvasElement

    }

    public setWaveData(data: IWaveData): void {

        // reset the _latestRange to allow a new
        // draw even if the range did not change
        this._latestRange = null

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
        // drawing, and repaints if at least one of them is different
        Object.assign(this._waveLayoutOptions, layout)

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

    protected _didLayoutChange(): boolean {

        const optionNames = Object.keys(this._waveLayoutOptions) as (keyof IWaveLayoutOptions)[]

        return optionNames.some((optionName) => {
            return this._waveLayoutOptions[optionName] !== this._latestLayoutOptions[optionName]
        })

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

        const channels = toChannels(this._waveData)
        const peaksLength = channels.top.length

        if (peaksLength === 0) {
            // nothing to draw
            console.warn('can not draw, peaks array (waveData) is empty')
            return
        }

        if (range < 0 || range > 100) {
            console.warn('range value must be >= 0 and <= 100')
            return
        }

        const peaksPercentage = peaksLength / 100

        // a range that is not a number is a range of 0: the progress of a song
        // is NaN as long as its duration is not known
        const peaksRange = Math.round(range * peaksPercentage) || 0

        // if the range and the layout did not change since last draw don't
        // redraw except if force is true
        if (peaksRange === this._latestRange && !this._didLayoutChange() && !force) {
            return
        }

        this._latestRange = peaksRange
        this._latestLayoutOptions = { ...this._waveLayoutOptions }

        const layout = this._waveLayoutOptions

        // javascript code can pass the widths as strings
        const peakWidth = Number(layout.peakWidthInPixel)
        const spaceWidth = Number(layout.spaceWidthInPixel)

        paint(this._canvasElement, this._canvasContext, {
            channels: channels,
            playedPeaksAmount: peaksRange,
            // the canvas width is the width of all the peaks, plus the width of
            // all the spaces, the amount of spaces is equal to the amount of
            // peaks minus one
            canvasWidth: (peaksLength * peakWidth) + ((peaksLength - 1) * spaceWidth),
            canvasHeight: layout.waveHeightInPixel!,
            peakWidth: peakWidth,
            spaceWidth: spaceWidth,
            topPercentage: layout.waveTopPercentage!,
            colors: {
                background: layout.waveBackgroundFillStyle || DEFAULT_COLORS.background,
                top: layout.peakTopFillStyle || DEFAULT_COLORS.top,
                bottom: layout.peakBottomFillStyle || DEFAULT_COLORS.bottom,
                topProgress: layout.peakTopProgressFillStyle || DEFAULT_COLORS.topProgress,
                bottomProgress: layout.peakBottomProgressFillStyle || DEFAULT_COLORS.bottomProgress,
            },
        })

    }

    public destroy(): void {

        this._seeking?.stop()

    }
}
