import { ElementChanges } from './changes.js';
import type { IWaveLayoutOptions } from './options.js';
export interface IWaveGeometry {
    peaksAmount: number;
    canvasWidth: number;
    canvasHeight: number;
    line: number;
    ratio: number;
    getPeak: (index: number) => {
        left: number;
        width: number;
    };
}
export declare function getGeometry(layout: IWaveLayoutOptions, dataPeaksAmount: number, availableWidth: number | null, pixelRatio: number): IWaveGeometry;
export declare function getContainer(canvasElement: HTMLCanvasElement): HTMLElement | null;
export declare function getContentWidth(element: HTMLElement): number;
export declare function watchSize(element: HTMLElement, onChange: () => void): () => void;
export declare function watchPixelRatio(view: Window, onChange: () => void): () => void;
export declare function getDisplayedSize(canvasElement: HTMLCanvasElement): ElementChanges;
