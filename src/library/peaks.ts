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
