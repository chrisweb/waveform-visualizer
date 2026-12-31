import { Canvas } from './canvas.js'

export interface IWaveCoreOptions {
    canvasElement?: HTMLCanvasElement;
    data?: number[];
    layout?: IWaveLayoutOptions;
    waveformClickCallback?: IWaveClickCallback;
}

export interface IWaveLayoutOptions {
    readonly waveHeightInPixel?: number;
    readonly waveBackgroundFillStyle?: string | CanvasGradient | CanvasPattern;
    readonly peakWidthInPixel?: number;
    readonly spaceWidthInPixel?: number;
    readonly waveTopPercentage?: number;
    readonly peakTopFillStyle?: string | CanvasGradient | CanvasPattern;
    readonly peakBottomFillStyle?: string | CanvasGradient | CanvasPattern;
    readonly peakTopProgressFillStyle?: string | CanvasGradient | CanvasPattern;
    readonly peakBottomProgressFillStyle?: string | CanvasGradient | CanvasPattern;
}

export interface IWaveClickCallback {
    (clickHorizontalPositionInPercent: number): void;
}

export class Waveform {

    static layoutOptions: IWaveLayoutOptions = {
        waveHeightInPixel: 100,
        waveBackgroundFillStyle: 'transparent',
        peakWidthInPixel: 2,
        spaceWidthInPixel: 1,
        waveTopPercentage: 50,
        peakTopFillStyle: '#f222ff',
        peakBottomFillStyle: '#ff2975',
        peakTopProgressFillStyle: '#ffd319',
        peakBottomProgressFillStyle: '#ff901f'
    }

    protected _canvasContext!: CanvasRenderingContext2D
    protected _canvasElement!: HTMLCanvasElement
    protected _waveData: number[] = []
    // every waveform has its own copy of the default layout options, the
    // options of one waveform must not change the others (or the defaults)
    protected _waveLayoutOptions: IWaveLayoutOptions = { ...Waveform.layoutOptions }
    protected _latestRange: number | null = null
    // the layout options of the latest drawing
    protected _latestLayoutOptions: IWaveLayoutOptions = {}
    protected _waveClickCallback: IWaveClickCallback | null = null
    protected _boundCanvasElementClick: ((event: MouseEvent) => void) | null = null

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

        // the click listener of the canvas element that gets replaced
        this._removeClickWaveListener()

        this._canvasElement = canvasElement
        this._canvasContext = canvasContext

        // reset the _latestRange, the next draw has to paint
        // the new canvas even if the range did not change
        this._latestRange = null

        this._addClickWaveListener()

    }

    public getCanvasElement(): HTMLCanvasElement {

        return this._canvasElement

    }

    public setWaveData(data: number[]): void {

        // reset the _latestRange to allow a new
        // draw even if the range did not change
        this._latestRange = null

        // no data (for example a song that has no peaks) is the same as empty data
        this._waveData = data ?? []

    }

    public getWaveData(): number[] {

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

    protected _addClickWaveListener(): void {

        // the listener gets kept: removeEventListener only removes a listener
        // when it gets the same function that addEventListener got, and
        // every call of bind() creates a new function
        this._boundCanvasElementClick = this._canvasElementClick.bind(this)

        this._canvasElement.addEventListener('click', this._boundCanvasElementClick)

    }

    protected _removeClickWaveListener(): void {

        if (this._boundCanvasElementClick === null) {
            // no listener got added (yet), or it already got removed
            return
        }

        this._canvasElement.removeEventListener('click', this._boundCanvasElementClick)

        this._boundCanvasElementClick = null

    }

    protected _canvasElementClick(event: MouseEvent): void {

        if (this._waveClickCallback === null) {
            return
        }

        // the position of a click is measured in the pixels of the page (css
        // pixels), so it has to be compared with the width the canvas is
        // displayed with, which is not canvas.width (the amount of pixels
        // that got drawn) when the canvas is scaled with css, for example
        // with a width of 100%
        const displayedWidthInPixel = this._canvasElement.getBoundingClientRect().width

        if (displayedWidthInPixel === 0) {
            // the canvas is not displayed
            return
        }

        event.preventDefault()

        const canvasHorizontalPositionInPixel = this._getMouseHorizontalPosition(event)
        const clickHorizontalPositionInPercent = (canvasHorizontalPositionInPixel / displayedWidthInPixel) * 100

        // the position can be outside of the canvas: a click triggered by a
        // script has the position 0 in the page, and the edges of the canvas
        // can be between two pixels
        this._waveClickCallback(Math.min(100, Math.max(0, clickHorizontalPositionInPercent)))

    }

    protected _getMouseHorizontalPosition(event: MouseEvent): number {

        const boundingClientRectangle = this._canvasElement.getBoundingClientRect()
        const position = event.clientX - boundingClientRectangle.left

        return position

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

        // measure fps
        //this.fps();

        if (this._canvasElement === undefined) {
            // nothing to draw on
            console.warn('can not draw, no canvas element set')
            return
        }

        const peaksLength = this._waveData.length

        if (peaksLength === 0) {
            // nothing to draw
            console.warn('can not draw, peaks array (waveData) is empty')
            return
        }

        if (range < 0 || range > 100) {
            console.warn('range value must be >= 0 and <= 100')
            return
        }

        // the canvas width is the width of all the peaks, plus the width of
        // all the spaces, the amount of spaces is equal to the amount of peaks
        // minus one
        const canvasWidth = (peaksLength * this._waveLayoutOptions.peakWidthInPixel!) + ((peaksLength - 1) * this._waveLayoutOptions.spaceWidthInPixel!)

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

        const canvasHeight = this._waveLayoutOptions.waveHeightInPixel!

        // canvas dimensions
        this._canvasElement.height = canvasHeight
        this._canvasElement.width = canvasWidth

        // each peak is the line and the line width is the peak width
        this._canvasContext.lineWidth = this._waveLayoutOptions.peakWidthInPixel!

        // the max height of the top peaks
        const topPeakMaxHeightInPixel = this._waveLayoutOptions.waveHeightInPixel! * (this._waveLayoutOptions.waveTopPercentage! / 100)

        // the max height of the bottom peaks
        const bottomPeakMaxHeightInPixel = this._waveLayoutOptions.waveHeightInPixel! * ((100 - this._waveLayoutOptions.waveTopPercentage!) / 100)

        // canvas background fill style
        this._canvasContext.fillStyle = this._waveLayoutOptions.waveBackgroundFillStyle || 'transparent'
        this._canvasContext.fillRect(0, 0, canvasWidth, canvasHeight)

        let i

        for (i = 0; i < peaksLength; i++) {

            let topStrokeFillStyle
            let bottomStrokeFillStyle

            if (i < peaksRange) {

                topStrokeFillStyle = this._waveLayoutOptions.peakTopProgressFillStyle || '#ffd319'
                bottomStrokeFillStyle = this._waveLayoutOptions.peakBottomProgressFillStyle || '#ff901f'

            } else {

                topStrokeFillStyle = this._waveLayoutOptions.peakTopFillStyle || '#f222ff'
                bottomStrokeFillStyle = this._waveLayoutOptions.peakBottomFillStyle || '#ff2975'

            }

            const peakHeightInPercent = this._waveData[i]

            // the horizontal position of the middle of a peak: a peak is a
            // line, and a line gets drawn half of its width to the left and
            // half of its width to the right of its position
            // (the two widths never get added to each other: javascript
            // code can pass them as strings, which only multiplications
            // and divisions turn into numbers)
            const peakHorizontalPosition = (i * this._waveLayoutOptions.peakWidthInPixel!) + (i * this._waveLayoutOptions.spaceWidthInPixel!) + (this._waveLayoutOptions.peakWidthInPixel! / 2)

            // waveform top
            this._canvasContext.beginPath()
            this._canvasContext.moveTo(peakHorizontalPosition, topPeakMaxHeightInPixel)
            this._canvasContext.lineTo(peakHorizontalPosition, topPeakMaxHeightInPixel - (topPeakMaxHeightInPixel * (peakHeightInPercent / 100)))
            this._canvasContext.strokeStyle = topStrokeFillStyle
            this._canvasContext.stroke()

            // waveform bottom
            this._canvasContext.beginPath()
            this._canvasContext.moveTo(peakHorizontalPosition, topPeakMaxHeightInPixel)
            this._canvasContext.lineTo(peakHorizontalPosition, topPeakMaxHeightInPixel + (bottomPeakMaxHeightInPixel * (peakHeightInPercent / 100)))
            this._canvasContext.strokeStyle = bottomStrokeFillStyle
            this._canvasContext.stroke()

        }
    }

    public destroy(): void {

        this._removeClickWaveListener()

    }
}