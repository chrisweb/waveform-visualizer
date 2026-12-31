export class Canvas {

    public getContext(element: HTMLCanvasElement): CanvasRenderingContext2D {

        // undefined: for example a react ref that was created without a value
        if (element === null || element === undefined) {
            throw new Error('No element to get context from')
        }

        const canvasContext = element.getContext('2d')
        
        if (canvasContext === null) {
            throw new Error('No context found')
        }

        return canvasContext

    }

}