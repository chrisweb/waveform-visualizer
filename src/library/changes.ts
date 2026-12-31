// changes the inline styles and the attributes of an element, and can give the
// element its own ones back
export class ElementChanges {

    protected _element: HTMLElement
    protected _undos = new Map<string, () => void>()

    constructor(element: HTMLElement) {

        this._element = element

    }

    public setStyle(name: string, value: string): void {

        const { style } = this._element
        const previousValue = style.getPropertyValue(name)
        const previousPriority = style.getPropertyPriority(name)

        this._remember(`style ${name}`, () => { style.setProperty(name, previousValue, previousPriority) })

        style.setProperty(name, value)

    }

    // null removes the attribute
    public setAttribute(name: string, value: string | null): void {

        const previousValue = this._element.getAttribute(name)

        this._remember(`attribute ${name}`, () => { this._writeAttribute(name, previousValue) })

        this._writeAttribute(name, value)

    }

    public undo(): void {

        if (this._undos.size === 0) {
            return
        }

        // backwards: two names can be the same style (like user-select and
        // -webkit-user-select), the first change knows its original value
        Array.from(this._undos.values()).reverse().forEach((undo) => { undo() })
        this._undos.clear()

        if (this._element.style.length === 0) {
            this._element.removeAttribute('style')
        }

    }

    // only the first change knows what the element had before
    protected _remember(name: string, undo: () => void): void {

        if (!this._undos.has(name)) {
            this._undos.set(name, undo)
        }

    }

    protected _writeAttribute(name: string, value: string | null): void {

        if (value === null) {
            this._element.removeAttribute(name)
        } else if (this._element.getAttribute(name) !== value) {
            this._element.setAttribute(name, value)
        }

    }

}
