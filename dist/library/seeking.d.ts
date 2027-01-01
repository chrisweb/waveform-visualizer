import { ElementChanges } from './changes.js';
import type { IWaveSliderOptions } from './options.js';
export interface ISeekingHost {
    canReport: () => boolean;
    report: (positionInPercent: number) => void;
    getPosition: () => number;
    showPosition: (positionInPercent: number) => void;
    showPlayerPosition: () => void;
}
export declare class Seeking {
    protected _canvasElement: HTMLCanvasElement;
    protected _host: ISeekingHost;
    protected _press: {
        pointerId: number;
        clientX: number;
        state: 'pressed' | 'dragging' | 'cancelled';
    } | null;
    protected _slider: IWaveSliderOptions | null;
    protected _dragChanges: ElementChanges;
    protected _sliderChanges: ElementChanges;
    constructor(canvasElement: HTMLCanvasElement, host: ISeekingHost);
    isDragging(): boolean;
    setDragToSeek(isEnabled: boolean): void;
    setSlider(slider: IWaveSliderOptions | null): void;
    updateSlider(): void;
    stop(): void;
    protected _onClick: (event: MouseEvent) => void;
    protected _onPointerDown: (event: PointerEvent) => void;
    protected _onPointerMove: (event: PointerEvent) => void;
    protected _onPointerUp: (event: PointerEvent) => void;
    protected _onPointerCancel: (event: PointerEvent) => void;
    protected _onKeyDownDuringPress: (event: KeyboardEvent) => void;
    protected _cancelDrag(): void;
    protected _endPress(): void;
    protected _onKeyDown: (event: KeyboardEvent) => void;
    protected _getKeyDistance(key: string): number | null;
    protected _getPositionOf(event: MouseEvent): number | null;
}
