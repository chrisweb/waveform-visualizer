import type { IFillStyle } from './painting.js';
export declare function dependsOnPage(color: IFillStyle): boolean;
export declare class ColorReader {
    protected _canvasElement: HTMLCanvasElement;
    protected _colors: Map<string, string | null>;
    protected _reportedColors: Set<string>;
    constructor(canvasElement: HTMLCanvasElement);
    read(color: IFillStyle, defaultColor: string): IFillStyle;
    reset(): void;
    protected _compute(color: string): string | null;
}
export declare function watchTheme(canvasElement: HTMLCanvasElement, onChange: () => void): () => void;
