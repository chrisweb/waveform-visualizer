import { Waveform } from './dist/index.js'

const DURATION_IN_SECONDS = 200
const PEAKS_AMOUNT = 1000

const find = (id) => document.getElementById(id)

const settings = find('settings')
const container = find('container')
const playButton = find('play')

// a song that does not exist: how loud its parts are, and how many peaks there
// are between two beats
const PARTS = [
    { until: 0.08, loudness: 0.3, beat: 24 },
    { until: 0.3, loudness: 0.6, beat: 12 },
    { until: 0.48, loudness: 0.95, beat: 6 },
    { until: 0.56, loudness: 0.35, beat: 24 },
    { until: 0.72, loudness: 0.65, beat: 12 },
    { until: 0.93, loudness: 1, beat: 6 },
    { until: 1, loudness: 0.25, beat: 24 },
]

// the same numbers on every visit, the seed makes the two channels different
function createPeaks(seed) {

    let state = seed

    const random = () => {
        state = (state * 16807) % 2147483647
        return state / 2147483647
    }

    return Array.from({ length: PEAKS_AMOUNT }, (_, index) => {
        const { loudness, beat } = PARTS.find((part) => index / PEAKS_AMOUNT <= part.until)
        const distanceToBeat = (index % beat) / beat
        const pulse = 0.55 + (0.45 * Math.pow(1 - distanceToBeat, 2))
        return Math.round(100 * loudness * pulse * (0.7 + (0.3 * random())))
    })

}

const left = createPeaks(7)
const right = createPeaks(1984)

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

// the player: a clock instead of a song

let seconds = DURATION_IN_SECONDS * 0.37
let previousTime = null

const waveform = new Waveform({
    canvasElement: find('waveform'),
    data: left,
    waveformClickCallback: (percent) => {
        seconds = DURATION_IN_SECONDS * percent / 100
        find('reported').textContent = `${percent.toFixed(1)}%`
        showProgress()
    },
})

function showProgress() {

    find('time').textContent = formatTime(seconds)
    waveform.draw(seconds / DURATION_IN_SECONDS * 100)

}

function tick(time) {

    if (previousTime === null) {
        return
    }

    seconds = Math.min(DURATION_IN_SECONDS, seconds + (Math.max(0, time - previousTime) / 1000))
    previousTime = time
    showProgress()

    if (seconds === DURATION_IN_SECONDS) {
        pause()
    } else {
        requestAnimationFrame(tick)
    }

}

function play() {

    if (seconds === DURATION_IN_SECONDS) {
        seconds = 0
    }

    previousTime = performance.now()
    playButton.textContent = 'Pause'
    requestAnimationFrame(tick)

}

function pause() {

    previousTime = null
    playButton.textContent = 'Play'

}

playButton.addEventListener('click', () => {
    if (previousTime === null) {
        play()
    } else {
        pause()
    }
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

    waveform.setWaveData(elements.channels.value === 'stereo' ? [left, right] : left)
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
