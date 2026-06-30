import { Canvas } from './canvas'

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
    protected _waveLayoutOptions: IWaveLayoutOptions = Waveform.layoutOptions
    protected _firstDrawing = true
    protected _latestRange: number | null = null
    protected _plugins: [] = []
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

        this._canvasElement = canvasElement

        const canvas = new Canvas()

        this._canvasContext = canvas.getContext(canvasElement)

        this._addClickWaveListener()

    }

    public getCanvasElement(): HTMLCanvasElement {

        return this._canvasElement

    }

    public setWaveData(data: number[]): void {

        // reset the _latestRange to allow a new
        // draw even if the range did not change
        this._latestRange = null

        this._waveData = data

    }

    public getWaveData(): number[] {

        return this._waveData

    }

    public setLayoutOptions(layout: IWaveLayoutOptions): void {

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

        // store the bound handler so removeEventListener can reference the
        // exact same function; binding again on removal (as before) creates a
        // new function reference and the listener is never actually removed
        this._boundCanvasElementClick = this._canvasElementClick.bind(this)

        this._canvasElement.addEventListener('click', this._boundCanvasElementClick)

    }

    protected _removeClickWaveListener(): void {

        if (this._boundCanvasElementClick !== null) {

            this._canvasElement.removeEventListener('click', this._boundCanvasElementClick)

            this._boundCanvasElementClick = null

        }

    }

    protected _canvasElementClick(event: MouseEvent): void {

        if (this._waveClickCallback !== null) {

            event.preventDefault()

            const canvasHorizontalPositionInPixel = this._getMouseHorizontalPosition(event)

            // the click position must be relative to the rendered (CSS) width
            // of the canvas and not to canvas.width, which is the internal
            // pixel resolution set during draw(); when the canvas is scaled
            // via CSS (e.g. width: 100%) the two differ and dividing by
            // canvas.width makes the error grow towards the right edge
            const renderedWidth = this._canvasElement.getBoundingClientRect().width

            if (renderedWidth === 0) {
                return
            }

            const clickHorizontalPositionInPercent = (canvasHorizontalPositionInPixel / renderedWidth) * 100

            this._waveClickCallback(clickHorizontalPositionInPercent)

        }

    }

    protected _getMouseHorizontalPosition(event: MouseEvent): number {

        const boundingClientRectangle = this._canvasElement.getBoundingClientRect()
        const position = event.clientX - boundingClientRectangle.left

        return position

    }

    /**
     * 
     * @param range 
     */
    public draw(range: number = 0, force = false): void {

        // measure fps
        //this.fps();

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

        let peaksRange = 0

        const peaksPercentage = peaksLength / 100

        peaksRange = Math.round(range * peaksPercentage)

        // if the range did not change since last draw don't redraw
        // except if force is true
        if (peaksRange === this._latestRange && !force) {
            return
        }

        this._latestRange = peaksRange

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

            // the horizontal position of a peak
            const peakHorizontalPosition = ((i + 1) * this._waveLayoutOptions.peakWidthInPixel!) + (i * this._waveLayoutOptions.spaceWidthInPixel!)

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