import type { IWaveChannels } from './peaks.js';
import type { IWaveGeometry } from './sizing.js';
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
    geometry: IWaveGeometry;
    colors: IWaveColors;
    opacity: number;
}
export declare function paint(canvasElement: HTMLCanvasElement, context: CanvasRenderingContext2D, painting: IPainting): void;
