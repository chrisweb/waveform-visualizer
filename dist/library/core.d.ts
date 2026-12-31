import { ColorReader } from './colors.js';
import type { IWaveColors } from './painting.js';
import { Seeking } from './seeking.js';
import type { IWaveClickCallback, IWaveCoreOptions, IWaveData, IWaveLayoutOptions, IWaveSliderOptions } from './options.js';
export declare class Waveform {
    static layoutOptions: IWaveLayoutOptions;
    protected _canvasContext: CanvasRenderingContext2D;
    protected _canvasElement: HTMLCanvasElement;
    protected _waveData: IWaveData;
    protected _waveLayoutOptions: IWaveLayoutOptions;
    protected _range: number | null;
    protected _position: number;
    protected _dragToSeek: boolean;
    protected _slider: IWaveSliderOptions | null;
    protected _painted: unknown[] | null;
    protected _colorReader: ColorReader | null;
    protected _watchers: Map<string, {
        subject: object;
        stop: () => void;
    }>;
    protected _isDestroyed: boolean;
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
    setDragToSeek(isEnabled: boolean): void;
    getDragToSeek(): boolean;
    setSlider(slider: IWaveSliderOptions | null): void;
    getSlider(): IWaveSliderOptions | null;
    /**
     *
     * @param range
     */
    draw(range?: number, force?: boolean): void;
    protected _reportPosition(positionInPercent: number): void;
    protected _showPosition(positionInPercent: number): void;
    protected _paint(): void;
    protected _setDisplayedSize(size: Record<string, number>): void;
    protected _readColors(): IWaveColors;
    protected _watchPage(): void;
    protected _watch<T extends object>(name: string, subject: T | null, start: (subject: T) => () => void): void;
    destroy(): void;
}
