import type { IWaveChannels } from './peaks.js'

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
    canvasWidth: number;
    canvasHeight: number;
    peakWidth: number;
    spaceWidth: number;
    // the height of the part above the line in percent of the whole height
    topPercentage: number;
    colors: IWaveColors;
    // of the peaks that did not get played yet, 1 is opaque
    opacity: number;
}

export function paint(canvasElement: HTMLCanvasElement, context: CanvasRenderingContext2D, painting: IPainting): void {

    const { channels, playedPeaksAmount, canvasWidth, canvasHeight, peakWidth, spaceWidth, topPercentage, colors, opacity } = painting

    // setting the dimensions also erases the canvas and resets its context
    canvasElement.height = canvasHeight
    canvasElement.width = canvasWidth

    // each peak is a line and the line width is the peak width
    context.lineWidth = peakWidth

    // the max height of the top peaks and of the bottom peaks
    const topMaxHeight = canvasHeight * (topPercentage / 100)
    const bottomMaxHeight = canvasHeight * ((100 - topPercentage) / 100)

    context.fillStyle = colors.background
    context.fillRect(0, 0, canvasWidth, canvasHeight)

    const paintLine = (horizontalPosition: number, height: number, color: IFillStyle) => {
        context.beginPath()
        context.moveTo(horizontalPosition, topMaxHeight)
        context.lineTo(horizontalPosition, topMaxHeight + height)
        context.strokeStyle = color
        context.stroke()
    }

    channels.top.forEach((topPeakInPercent, index) => {

        const isPlayed = index < playedPeaksAmount

        context.globalAlpha = isPlayed ? 1 : opacity

        // the horizontal position of the middle of a peak: a line gets drawn
        // half of its width to the left and half of its width to the right
        // of its position
        const horizontalPosition = (index * (peakWidth + spaceWidth)) + (peakWidth / 2)

        paintLine(horizontalPosition, -topMaxHeight * (topPeakInPercent / 100), isPlayed ? colors.topProgress : colors.top)
        paintLine(horizontalPosition, bottomMaxHeight * (channels.bottom[index] / 100), isPlayed ? colors.bottomProgress : colors.bottom)

    })

}
