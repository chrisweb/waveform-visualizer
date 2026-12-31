// changes the inline styles of an element, and can give the element its own
// ones back
export class ElementChanges {

    protected _element: HTMLElement
    protected _undos = new Map<string, () => void>()
    protected _hadStyleAttribute = false

    constructor(element: HTMLElement) {

        this._element = element

    }

    public setStyle(name: string, value: string): void {

        const { style } = this._element

        if (this._undos.size === 0) {
            this._hadStyleAttribute = this._element.hasAttribute('style')
        }

        if (!this._undos.has(name)) {

            const previousValue = style.getPropertyValue(name)
            const previousPriority = style.getPropertyPriority(name)

            this._undos.set(name, () => { style.setProperty(name, previousValue, previousPriority) })

        }

        style.setProperty(name, value)

    }

    public undo(): void {

        if (this._undos.size === 0) {
            return
        }

        this._undos.forEach((undo) => { undo() })
        this._undos.clear()

        if (!this._hadStyleAttribute) {
            this._element.removeAttribute('style')
        }

    }

}
