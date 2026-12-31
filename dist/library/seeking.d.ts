import type { IWaveClickCallback } from './options.js';
export declare class Seeking {
    protected _canvasElement: HTMLCanvasElement;
    protected _getCallback: () => IWaveClickCallback | null;
    constructor(canvasElement: HTMLCanvasElement, getCallback: () => IWaveClickCallback | null);
    stop(): void;
    protected _onClick: (event: MouseEvent) => void;
    protected _getPositionInPercent(event: MouseEvent): number | null;
}
