export type IWaveData = number[] | number[][];
export interface IWaveCoreOptions {
    canvasElement?: HTMLCanvasElement;
    data?: IWaveData;
    layout?: IWaveLayoutOptions;
    waveformClickCallback?: IWaveClickCallback;
    dragToSeek?: boolean;
    slider?: IWaveSliderOptions | null;
}
export interface IWaveSliderOptions {
    readonly label: string;
    readonly stepInPercent?: number;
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
    readonly peakOpacityPercentage?: number;
    readonly fitContainer?: boolean;
    readonly sharp?: boolean;
}
export interface IWaveClickCallback {
    (clickHorizontalPositionInPercent: number): void;
}
export declare const DEFAULT_COLORS: {
    background: string;
    top: string;
    bottom: string;
    topProgress: string;
    bottomProgress: string;
};
export declare const DEFAULT_LAYOUT_OPTIONS: IWaveLayoutOptions;
