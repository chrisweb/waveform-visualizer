const SAMPLE_RATE = 8000

// a WAV file (16 bit, mono) with a quiet tone, the song of the example test
export function makeWav(seconds) {
    const sampleCount = Math.floor(seconds * SAMPLE_RATE)
    const dataSize = sampleCount * 2
    const wav = Buffer.alloc(44 + dataSize)

    wav.write('RIFF', 0, 'ascii')
    wav.writeUInt32LE(36 + dataSize, 4)
    wav.write('WAVE', 8, 'ascii')
    wav.write('fmt ', 12, 'ascii')
    // size of the format chunk, PCM, 1 channel
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(SAMPLE_RATE, 24)
    // bytes per second, bytes per sample, bits per sample
    wav.writeUInt32LE(SAMPLE_RATE * 2, 28)
    wav.writeUInt16LE(2, 32)
    wav.writeUInt16LE(16, 34)
    wav.write('data', 36, 'ascii')
    wav.writeUInt32LE(dataSize, 40)

    for (let i = 0; i < sampleCount; i++) {
        const sample = Math.sin((2 * Math.PI * 440 * i) / SAMPLE_RATE) * 0.1
        wav.writeInt16LE(Math.round(sample * 32767), 44 + (i * 2))
    }

    return wav
}

// answers a request for the song like a server that supports range requests,
// which the audio element of a browser needs to be able to seek
export function fulfillWithAudio(route, audio) {
    const headers = {
        'Content-Type': 'audio/wav',
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
    }
    const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers()['range'] ?? '')

    if (range === null) {
        return route.fulfill({ status: 200, headers, body: audio })
    }

    const start = Number(range[1])
    const end = range[2] === '' ? audio.length - 1 : Math.min(Number(range[2]), audio.length - 1)

    return route.fulfill({
        status: 206,
        headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${audio.length}` },
        body: audio.subarray(start, end + 1),
    })
}
