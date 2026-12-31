import type { IWaveData } from './options.js'

// the peaks above the line and the ones below, both lists have the same length
export interface IWaveChannels {
    top: number[];
    bottom: number[];
}

export function hasChannels(data: IWaveData): data is number[][] {

    return Array.isArray(data[0])

}

export function toChannels(data: IWaveData): IWaveChannels {

    if (!hasChannels(data)) {
        return { top: data, bottom: data }
    }

    const [top, bottom = top] = data
    const peaksAmount = Math.max(top.length, bottom.length)

    // a channel that is shorter ends with silence
    const fill = (peaks: number[]) => {
        return Array.from({ length: peaksAmount }, (_, index) => { return peaks[index] ?? 0 })
    }

    return { top: fill(top), bottom: fill(bottom) }

}

// every peak stands for a part of the peaks and is the loudest one of them, if
// there are not enough peaks then they get repeated
export function fitPeaks(peaks: number[], peaksAmount: number): number[] {

    if (peaks.length === peaksAmount) {
        return peaks
    }

    return Array.from({ length: peaksAmount }, (_, index) => {

        const start = Math.floor(index * peaks.length / peaksAmount)
        const end = Math.max(start + 1, Math.ceil((index + 1) * peaks.length / peaksAmount))

        return Math.max(...peaks.slice(start, end))

    })

}
