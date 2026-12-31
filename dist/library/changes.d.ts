export declare class ElementChanges {
    protected _element: HTMLElement;
    protected _undos: Map<string, () => void>;
    protected _hadStyleAttribute: boolean;
    constructor(element: HTMLElement);
    setStyle(name: string, value: string): void;
    undo(): void;
}
