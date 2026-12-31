import type { IWaveChannels } from './peaks.js';
export type IFillStyle = string | CanvasGradient | CanvasPattern;
export interface IWaveColors {
    background: IFillStyle;
    top: IFillStyle;
    bottom: IFillStyle;
    topProgress: IFillStyle;
    bottomProgress: IFillStyle;
}
export interface IPainting {
    channels: IWaveChannels;
    playedPeaksAmount: number;
    canvasWidth: number;
    canvasHeight: number;
    peakWidth: number;
    spaceWidth: number;
    topPercentage: number;
    colors: IWaveColors;
    opacity: number;
}
export declare function paint(canvasElement: HTMLCanvasElement, context: CanvasRenderingContext2D, painting: IPainting): void;
