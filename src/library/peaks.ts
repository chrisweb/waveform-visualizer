import type { IWaveData } from './options.js'

// the peaks above the line and the ones below, both lists have the same length
export interface IWaveChannels {
    top: number[];
    bottom: number[];
}

export function hasChannels(data: IWaveData): data is number[][] {

    // a list of numbers, or of numbers in a typed array
    return Array.isArray(data[0]) || ArrayBuffer.isView(data[0])

}

export function toChannels(data: IWaveData): IWaveChannels {

    if (!hasChannels(data)) {
        return { top: data, bottom: data }
    }

    const [top, bottom = top] = data
    const peaksAmount = Math.max(top.length, bottom.length)

    // a channel that is shorter ends with silence
    const fill = (peaks: number[]) => {

        if (peaks.length === peaksAmount) {
            return peaks
        }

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

        let loudest = 0

        for (let i = start; i < end; i++) {
            if (peaks[i] > loudest) {
                loudest = peaks[i]
            }
        }

        return loudest

    })

}
