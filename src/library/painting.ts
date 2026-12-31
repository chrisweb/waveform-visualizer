import type { IWaveChannels } from './peaks.js'
import type { IWaveGeometry } from './sizing.js'

export type IFillStyle = string | CanvasGradient | CanvasPattern

export interface IWaveColors {
    background: IFillStyle;
    top: IFillStyle;
    bottom: IFillStyle;
    topProgress: IFillStyle;
    bottomProgress: IFillStyle;
}

export interface IPainting {
    channels: IWaveChannels;
    // the amount of peaks (from the left) that got played
    playedPeaksAmount: number;
    geometry: IWaveGeometry;
    colors: IWaveColors;
    // of the peaks that did not get played yet, 1 is opaque
    opacity: number;
}

export function paint(canvasElement: HTMLCanvasElement, context: CanvasRenderingContext2D, painting: IPainting): void {

    const { channels, playedPeaksAmount, geometry, colors, opacity } = painting
    const { canvasWidth, canvasHeight, line, ratio, getPeak } = geometry

    // setting the dimensions also erases the canvas and resets its context
    canvasElement.height = canvasHeight
    canvasElement.width = canvasWidth

    // the rectangle is in pixels of the canvas (whole ones are sharp)
    const paintRectangle = (left: number, top: number, width: number, height: number, color: IFillStyle) => {

        if (typeof color === 'string') {
            context.fillStyle = color
            context.fillRect(left, top, width, height)
            return
        }

        // the coordinates of a gradient or a pattern are displayed pixels: it
        // looks the same on every screen
        context.beginPath()
        context.rect(left, top, width, height)
        context.save()
        context.scale(ratio, ratio)
        context.fillStyle = color
        context.fill()
        context.restore()

    }

    paintRectangle(0, 0, canvasWidth, canvasHeight, colors.background)

    channels.top.forEach((topPeakInPercent, index) => {

        const isPlayed = index < playedPeaksAmount
        const { left, width } = getPeak(index)

        context.globalAlpha = isPlayed ? 1 : opacity

        // both start at the line, the top peak goes up
        paintRectangle(left, line, width, -line * (topPeakInPercent / 100), isPlayed ? colors.topProgress : colors.top)
        paintRectangle(left, line, width, (canvasHeight - line) * (channels.bottom[index] / 100), isPlayed ? colors.bottomProgress : colors.bottom)

    })

}
