import { Seeking } from './seeking.js';
import type { IWaveClickCallback, IWaveCoreOptions, IWaveData, IWaveLayoutOptions } from './options.js';
export declare class Waveform {
    static layoutOptions: IWaveLayoutOptions;
    protected _canvasContext: CanvasRenderingContext2D;
    protected _canvasElement: HTMLCanvasElement;
    protected _waveData: IWaveData;
    protected _waveLayoutOptions: IWaveLayoutOptions;
    protected _latestRange: number | null;
    protected _latestLayoutOptions: IWaveLayoutOptions;
    protected _waveClickCallback: IWaveClickCallback | null;
    protected _seeking: Seeking | null;
    constructor(waveCoreOptions?: IWaveCoreOptions);
    setCanvasElement(canvasElement: HTMLCanvasElement): void;
    getCanvasElement(): HTMLCanvasElement;
    setWaveData(data: IWaveData): void;
    getWaveData(): IWaveData;
    setLayoutOptions(layout: IWaveLayoutOptions): void;
    getLayoutOptions(): IWaveLayoutOptions;
    setWaveformClickCallback(waveformClickCallback: IWaveClickCallback): void;
    getWaveformClickCallback(): IWaveClickCallback | null;
    protected _didLayoutChange(): boolean;
    /**
     *
     * @param range
     */
    draw(range?: number, force?: boolean): void;
    destroy(): void;
}
