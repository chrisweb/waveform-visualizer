// the peaks: one list of numbers, or one list per channel (left, right)
export type IWaveData = number[] | number[][]

export interface IWaveCoreOptions {
    canvasElement?: HTMLCanvasElement;
    data?: IWaveData;
    layout?: IWaveLayoutOptions;
    waveformClickCallback?: IWaveClickCallback;
    // the user can drag the position of the player
    dragToSeek?: boolean;
    // makes the canvas a slider for the keyboard and for screen readers
    slider?: IWaveSliderOptions | null;
}

export interface IWaveSliderOptions {
    // what a screen reader calls the slider, in the language of the page
    readonly label: string;
    // how far an arrow key moves the position (default: 5)
    readonly stepInPercent?: number;
    // what a screen reader says instead of the percentage, for example
    // '1:23 of 3:45'
    readonly valueText?: (positionInPercent: number) => string;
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
    // the opacity of the peaks that did not get played yet
    readonly peakOpacityPercentage?: number;
    // draws as many peaks as fit into the parent element of the canvas
    readonly fitContainer?: boolean;
    // draws in the pixels of the screen
    readonly sharp?: boolean;
}

export interface IWaveClickCallback {
    (clickHorizontalPositionInPercent: number): void;
}

// the colors that get used when a color option is not set
export const DEFAULT_COLORS = {
    background: 'transparent',
    top: '#f222ff',
    bottom: '#ff2975',
    topProgress: '#ffd319',
    bottomProgress: '#ff901f',
}

export const DEFAULT_LAYOUT_OPTIONS: IWaveLayoutOptions = {
    waveHeightInPixel: 100,
    waveBackgroundFillStyle: DEFAULT_COLORS.background,
    peakWidthInPixel: 2,
    spaceWidthInPixel: 1,
    waveTopPercentage: 50,
    peakTopFillStyle: DEFAULT_COLORS.top,
    peakBottomFillStyle: DEFAULT_COLORS.bottom,
    peakTopProgressFillStyle: DEFAULT_COLORS.topProgress,
    peakBottomProgressFillStyle: DEFAULT_COLORS.bottomProgress,
    peakOpacityPercentage: 100,
    fitContainer: false,
    sharp: false,
}
