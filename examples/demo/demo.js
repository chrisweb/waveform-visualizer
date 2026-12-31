import { Waveform } from './dist/index.js'
import { DURATION_IN_SECONDS, left, right } from './song.js'

const find = (id) => document.getElementById(id)

const settings = find('settings')
const container = find('container')
const playButton = find('play')

const song = find('song')

const SONG_URL = './synthwave_vibe_meydan.mp3'

// one waveform for both channels
const mono = left.map((peak, index) => Math.max(peak, right[index]))

const COLORS = {
    variables: {
        peakTopFillStyle: 'var(--upcoming-top)',
        peakBottomFillStyle: 'var(--upcoming-bottom)',
        peakTopProgressFillStyle: 'var(--played-top)',
        peakBottomProgressFillStyle: 'var(--played-bottom)',
    },
    text: {
        peakTopFillStyle: 'currentColor',
        peakBottomFillStyle: 'currentColor',
        peakTopProgressFillStyle: 'currentColor',
        peakBottomProgressFillStyle: 'currentColor',
    },
    mix: {
        peakTopFillStyle: 'color-mix(in srgb, currentColor 45%, transparent)',
        peakBottomFillStyle: 'color-mix(in srgb, currentColor 45%, transparent)',
        peakTopProgressFillStyle: 'currentColor',
        peakBottomProgressFillStyle: 'currentColor',
    },
}

function readColors() {

    const source = settings.elements.colors.value

    if (source === 'own') {
        const played = settings.elements.played.value
        const upcoming = settings.elements.upcoming.value
        return { peakTopFillStyle: upcoming, peakBottomFillStyle: upcoming, peakTopProgressFillStyle: played, peakBottomProgressFillStyle: played }
    }

    if (source === 'defaults') {
        return Object.fromEntries(Object.keys(COLORS.text).map((name) => [name, Waveform.layoutOptions[name]]))
    }

    return COLORS[source]

}

function readLayout() {

    const { elements } = settings
    const number = (name) => Number(elements[name].value)

    return {
        waveHeightInPixel: number('waveHeightInPixel'),
        peakWidthInPixel: number('peakWidthInPixel'),
        spaceWidthInPixel: number('spaceWidthInPixel'),
        waveTopPercentage: number('waveTopPercentage'),
        ...readColors(),
        peakOpacityPercentage: number('peakOpacityPercentage'),
        fitContainer: elements.fitContainer.checked,
        sharp: elements.sharp.checked,
    }

}

function formatTime(seconds) {

    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

}

// the player: the position is known before the song is, it only gets loaded when
// somebody plays it

let seconds = DURATION_IN_SECONDS * 0.37
let isLoaded = false
let frameRequest = 0

const waveform = new Waveform({
    canvasElement: find('waveform'),
    data: mono,
    waveformClickCallback: (percent) => {
        find('reported').textContent = `${percent.toFixed(1)}%`
        seek(DURATION_IN_SECONDS * percent / 100)
    },
})

function showProgress() {

    find('time').textContent = formatTime(seconds)
    waveform.draw(seconds / DURATION_IN_SECONDS * 100)

}

function seek(newSeconds) {

    seconds = newSeconds

    if (isLoaded) {
        song.currentTime = seconds
    }

    showProgress()

}

function followSong() {

    // while the song seeks it can still report the previous position
    if (isLoaded && !song.seeking) {
        seconds = Math.min(DURATION_IN_SECONDS, song.currentTime)
        showProgress()
    }

    if (!song.paused) {
        frameRequest = requestAnimationFrame(followSong)
    }

}

playButton.addEventListener('click', () => {

    if (!song.paused) {
        song.pause()
        return
    }

    if (seconds >= DURATION_IN_SECONDS) {
        seek(0)
    }

    // not in the html: safari can load the song without being asked to
    if (!song.hasAttribute('src') || song.error !== null) {
        song.src = SONG_URL
    }

    find('song-error').textContent = ''
    // the error event tells when it does not work
    song.play().catch(() => { /* also when it gets paused before it is loaded */ })

})

song.addEventListener('loadedmetadata', () => {
    isLoaded = true
    song.currentTime = seconds
})

song.addEventListener('play', () => {
    playButton.textContent = 'Pause'
    cancelAnimationFrame(frameRequest)
    frameRequest = requestAnimationFrame(followSong)
})

song.addEventListener('pause', () => {
    playButton.textContent = 'Play'
})

// not when it gets played again: safari stops a song that starts while it is
// still on its way back from the end
song.addEventListener('ended', () => {
    seek(0)
})

song.addEventListener('error', () => {
    isLoaded = false
    song.pause()
    find('song-error').textContent = 'The song could not be loaded, press Play to try it again.'
})

// the code for the settings, options that have their default value are left out

function writeCode(layout) {

    const { elements } = settings

    const layoutLines = Object.entries(layout)
        .filter(([name, value]) => value !== Waveform.layoutOptions[name])
        .map(([name, value]) => `        ${name}: ${typeof value === 'string' ? `'${value}'` : value},`)

    find('code').textContent = [
        'import { Waveform } from \'waveform-visualizer\'',
        '',
        'const waveform = new Waveform({',
        '    canvasElement: document.querySelector(\'canvas\'),',
        elements.channels.value === 'stereo' ? '    data: [leftPeaks, rightPeaks],' : '    data: peaks,',
        ...(layoutLines.length > 0 ? ['    layout: {', ...layoutLines, '    },'] : []),
        ...(elements.dragToSeek.checked ? ['    dragToSeek: true,'] : []),
        ...(elements.slider.checked ? ['    slider: { label: \'Seek\' },'] : []),
        '    waveformClickCallback: (percent) => {',
        '        player.currentTime = player.duration * percent / 100',
        '    },',
        '})',
        '',
        '// each time the player reports its progress',
        'waveform.draw(player.currentTime / player.duration * 100)',
    ].join('\n')

}

const systemTheme = matchMedia('(prefers-color-scheme: dark)')

function applyTheme() {

    document.documentElement.dataset.theme = settings.elements.theme.value || (systemTheme.matches ? 'dark' : 'light')

}

function applySettings() {

    const { elements } = settings
    const layout = readLayout()

    settings.querySelectorAll('input[type="range"]').forEach((input) => {
        input.parentElement.querySelector('output').textContent = `${input.value}${input.dataset.unit}`
    })

    applyTheme()
    find('own-colors').hidden = elements.colors.value !== 'own'
    container.style.width = `${elements.containerWidth.value}%`
    document.documentElement.style.setProperty('--horizon', `${layout.waveTopPercentage}%`)

    waveform.setWaveData(elements.channels.value === 'stereo' ? [left, right] : mono)
    waveform.setLayoutOptions(layout)
    waveform.setDragToSeek(elements.dragToSeek.checked)
    waveform.setSlider(elements.slider.checked ? {
        label: 'Seek',
        valueText: (percent) => `${formatTime(DURATION_IN_SECONDS * percent / 100)} of ${formatTime(DURATION_IN_SECONDS)}`,
    } : null)

    showProgress()
    writeCode(layout)

}

settings.elements.colors.addEventListener('change', () => {
    // one color for everything: the opacity shows what got played
    settings.elements.peakOpacityPercentage.value = settings.elements.colors.value === 'text' ? 45 : 100
    applySettings()
})

settings.addEventListener('input', applySettings)
settings.addEventListener('submit', (event) => { event.preventDefault() })
systemTheme.addEventListener('change', applyTheme)

find('copy').addEventListener('click', async () => {

    const button = find('copy')

    try {
        await navigator.clipboard.writeText(find('code').textContent)
        button.textContent = 'Copied'
    } catch {
        // the browser does not allow it: select the code instead
        getSelection().selectAllChildren(find('code'))
        button.textContent = 'Selected, copy it now'
    }

    setTimeout(() => { button.textContent = 'Copy code' }, 2000)

})

find('duration').textContent = formatTime(DURATION_IN_SECONDS)
applySettings()
