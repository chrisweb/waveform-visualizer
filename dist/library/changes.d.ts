export declare class ElementChanges {
    protected _element: HTMLElement;
    protected _undos: Map<string, () => void>;
    constructor(element: HTMLElement);
    setStyle(name: string, value: string): void;
    setAttribute(name: string, value: string | null): void;
    undo(): void;
    protected _remember(name: string, undo: () => void): void;
    protected _writeAttribute(name: string, value: string | null): void;
}
