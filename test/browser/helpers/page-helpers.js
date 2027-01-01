// this function runs inside the browser page, before the code of a test
// (playwright's addInitScript): it defines the helpers that the functions
// passed to page.evaluate() use
export function installPageHelpers() {

    // every layout option, with colors that are easy to tell apart, the same
    // values as LAYOUT in test/unit/helpers.ts
    window.testLayout = (layout = {}) => {
        return {
            waveHeightInPixel: 100,
            waveBackgroundFillStyle: 'transparent',
            peakWidthInPixel: 2,
            spaceWidthInPixel: 1,
            waveTopPercentage: 50,
            peakTopFillStyle: '#ff0000',
            peakBottomFillStyle: '#00ff00',
            peakTopProgressFillStyle: '#0000ff',
            peakBottomProgressFillStyle: '#ffff00',
            peakOpacityPercentage: 100,
            fitContainer: false,
            sharp: false,
            ...layout,
        }
    }

    // adds a canvas to the page, cssWidth (for example '300px') scales it,
    // without it the canvas is displayed at its own size
    window.makeCanvas = (id = 'c', cssWidth = null) => {
        const canvas = document.createElement('canvas')
        canvas.id = id
        canvas.style.display = 'block'
        if (cssWidth !== null) {
            canvas.style.width = cssWidth
        }
        document.body.appendChild(canvas)
        return canvas
    }

    // the color of one pixel of the canvas: 'red,green,blue,alpha'
    window.pixel = (canvas, x, y) => {
        if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) {
            throw new Error(`the pixel ${x},${y} is outside of the canvas (${canvas.width} by ${canvas.height})`)
        }
        return Array.from(canvas.getContext('2d').getImageData(x, y, 1, 1).data).join(',')
    }

    // a column of the canvas that the peak with that index covers, with the
    // peak width (2) and the space width (1) of testLayout()
    window.peakColumn = (index) => {
        return (index * 3) + 1
    }

}
