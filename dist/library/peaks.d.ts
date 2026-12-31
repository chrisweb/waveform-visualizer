import type { IWaveData } from './options.js';
export interface IWaveChannels {
    top: number[];
    bottom: number[];
}
export declare function hasChannels(data: IWaveData): data is number[][];
export declare function toChannels(data: IWaveData): IWaveChannels;
export declare function fitPeaks(peaks: number[], peaksAmount: number): number[];
