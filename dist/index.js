class Canvas {
    getContext(element) {
        // undefined: for example a react ref that was created without a value
        if (element === null || element === undefined) {
            throw new Error('No element to get context from');
        }
        const canvasContext = element.getContext('2d');
        if (canvasContext === null) {
            throw new Error('No context found');
        }
        return canvasContext;
    }
}

function paint(canvasElement, context, painting) {
    const { channels, playedPeaksAmount, canvasWidth, canvasHeight, peakWidth, spaceWidth, topPercentage, colors } = painting;
    // setting the dimensions also erases the canvas and resets its context
    canvasElement.height = canvasHeight;
    canvasElement.width = canvasWidth;
    // each peak is a line and the line width is the peak width
    context.lineWidth = peakWidth;
    // the max height of the top peaks and of the bottom peaks
    const topMaxHeight = canvasHeight * (topPercentage / 100);
    const bottomMaxHeight = canvasHeight * ((100 - topPercentage) / 100);
    context.fillStyle = colors.background;
    context.fillRect(0, 0, canvasWidth, canvasHeight);
    const paintLine = (horizontalPosition, height, color) => {
        context.beginPath();
        context.moveTo(horizontalPosition, topMaxHeight);
        context.lineTo(horizontalPosition, topMaxHeight + height);
        context.strokeStyle = color;
        context.stroke();
    };
    channels.top.forEach((topPeakInPercent, index) => {
        const isPlayed = index < playedPeaksAmount;
        // the horizontal position of the middle of a peak: a line gets drawn
        // half of its width to the left and half of its width to the right
        // of its position
        const horizontalPosition = (index * (peakWidth + spaceWidth)) + (peakWidth / 2);
        paintLine(horizontalPosition, -topMaxHeight * (topPeakInPercent / 100), isPlayed ? colors.topProgress : colors.top);
        paintLine(horizontalPosition, bottomMaxHeight * (channels.bottom[index] / 100), isPlayed ? colors.bottomProgress : colors.bottom);
    });
}

function hasChannels(data) {
    return Array.isArray(data[0]);
}
function toChannels(data) {
    if (!hasChannels(data)) {
        return { top: data, bottom: data };
    }
    const [top, bottom = top] = data;
    const peaksAmount = Math.max(top.length, bottom.length);
    // a channel that is shorter ends with silence
    const fill = (peaks) => {
        return Array.from({ length: peaksAmount }, (_, index) => { return peaks[index] ?? 0; });
    };
    return { top: fill(top), bottom: fill(bottom) };
}

// what the user does with the waveform to change the position of the player
class Seeking {
    constructor(canvasElement, getCallback) {
        this._onClick = (event) => {
            const callback = this._getCallback();
            if (callback === null) {
                return;
            }
            const positionInPercent = this._getPositionInPercent(event);
            if (positionInPercent === null) {
                return;
            }
            event.preventDefault();
            callback(positionInPercent);
        };
        this._canvasElement = canvasElement;
        this._getCallback = getCallback;
        this._canvasElement.addEventListener('click', this._onClick);
    }
    stop() {
        this._canvasElement.removeEventListener('click', this._onClick);
    }
    // null if the canvas is not displayed
    _getPositionInPercent(event) {
        // the position of a click is measured in the pixels of the page (css
        // pixels), so it has to be compared with the width the canvas is
        // displayed with, which is not canvas.width (the amount of pixels
        // that got drawn) when the canvas is scaled with css, for example
        // with a width of 100%
        const rectangle = this._canvasElement.getBoundingClientRect();
        if (rectangle.width === 0) {
            return null;
        }
        const positionInPercent = ((event.clientX - rectangle.left) / rectangle.width) * 100;
        // the position can be outside of the canvas: a click triggered by a
        // script has the position 0 in the page, and the edges of the canvas
        // can be between two pixels
        return Math.min(100, Math.max(0, positionInPercent));
    }
}

// the colors that get used when a color option is not set
const DEFAULT_COLORS = {
    background: 'transparent',
    top: '#f222ff',
    bottom: '#ff2975',
    topProgress: '#ffd319',
    bottomProgress: '#ff901f',
};
const DEFAULT_LAYOUT_OPTIONS = {
    waveHeightInPixel: 100,
    waveBackgroundFillStyle: DEFAULT_COLORS.background,
    peakWidthInPixel: 2,
    spaceWidthInPixel: 1,
    waveTopPercentage: 50,
    peakTopFillStyle: DEFAULT_COLORS.top,
    peakBottomFillStyle: DEFAULT_COLORS.bottom,
    peakTopProgressFillStyle: DEFAULT_COLORS.topProgress,
    peakBottomProgressFillStyle: DEFAULT_COLORS.bottomProgress,
};

class Waveform {
    constructor(waveCoreOptions) {
        this._waveData = [];
        // every waveform has its own copy of the default layout options, the
        // options of one waveform must not change the others (or the defaults)
        this._waveLayoutOptions = { ...Waveform.layoutOptions };
        this._latestRange = null;
        // the layout options of the latest drawing
        this._latestLayoutOptions = {};
        this._waveClickCallback = null;
        this._seeking = null;
        if (waveCoreOptions !== undefined) {
            if (waveCoreOptions.canvasElement !== undefined) {
                this.setCanvasElement(waveCoreOptions.canvasElement);
            }
            if (waveCoreOptions.data !== undefined) {
                this.setWaveData(waveCoreOptions.data);
            }
            if (waveCoreOptions.layout !== undefined) {
                this.setLayoutOptions(waveCoreOptions.layout);
            }
            if (waveCoreOptions.waveformClickCallback !== undefined) {
                this.setWaveformClickCallback(waveCoreOptions.waveformClickCallback);
            }
        }
    }
    setCanvasElement(canvasElement) {
        const canvas = new Canvas();
        // this throws if the element can not be used, the current canvas
        // element (if there is one) then stays
        const canvasContext = canvas.getContext(canvasElement);
        // the listeners of the canvas element that gets replaced
        this._seeking?.stop();
        this._canvasElement = canvasElement;
        this._canvasContext = canvasContext;
        // reset the _latestRange, the next draw has to paint
        // the new canvas even if the range did not change
        this._latestRange = null;
        this._seeking = new Seeking(canvasElement, () => { return this._waveClickCallback; });
    }
    getCanvasElement() {
        return this._canvasElement;
    }
    setWaveData(data) {
        // reset the _latestRange to allow a new
        // draw even if the range did not change
        this._latestRange = null;
        // no data (for example a song that has no peaks) is the same as empty data
        this._waveData = data ?? [];
        if (hasChannels(this._waveData) && this._waveData.length > 2) {
            console.warn(`only the first two channels get drawn, the wave data has ${this._waveData.length}`);
        }
    }
    getWaveData() {
        return this._waveData;
    }
    setLayoutOptions(layout) {
        // the next draw compares the options with the ones of the latest
        // drawing, and repaints if at least one of them is different
        Object.assign(this._waveLayoutOptions, layout);
    }
    getLayoutOptions() {
        return this._waveLayoutOptions;
    }
    setWaveformClickCallback(waveformClickCallback) {
        this._waveClickCallback = waveformClickCallback;
    }
    getWaveformClickCallback() {
        return this._waveClickCallback;
    }
    _didLayoutChange() {
        const optionNames = Object.keys(this._waveLayoutOptions);
        return optionNames.some((optionName) => {
            return this._waveLayoutOptions[optionName] !== this._latestLayoutOptions[optionName];
        });
    }
    /**
     *
     * @param range
     */
    draw(range = 0, force = false) {
        if (this._canvasElement === undefined) {
            // nothing to draw on
            console.warn('can not draw, no canvas element set');
            return;
        }
        const channels = toChannels(this._waveData);
        const peaksLength = channels.top.length;
        if (peaksLength === 0) {
            // nothing to draw
            console.warn('can not draw, peaks array (waveData) is empty');
            return;
        }
        if (range < 0 || range > 100) {
            console.warn('range value must be >= 0 and <= 100');
            return;
        }
        const peaksPercentage = peaksLength / 100;
        // a range that is not a number is a range of 0: the progress of a song
        // is NaN as long as its duration is not known
        const peaksRange = Math.round(range * peaksPercentage) || 0;
        // if the range and the layout did not change since last draw don't
        // redraw except if force is true
        if (peaksRange === this._latestRange && !this._didLayoutChange() && !force) {
            return;
        }
        this._latestRange = peaksRange;
        this._latestLayoutOptions = { ...this._waveLayoutOptions };
        const layout = this._waveLayoutOptions;
        // javascript code can pass the widths as strings
        const peakWidth = Number(layout.peakWidthInPixel);
        const spaceWidth = Number(layout.spaceWidthInPixel);
        paint(this._canvasElement, this._canvasContext, {
            channels: channels,
            playedPeaksAmount: peaksRange,
            // the canvas width is the width of all the peaks, plus the width of
            // all the spaces, the amount of spaces is equal to the amount of
            // peaks minus one
            canvasWidth: (peaksLength * peakWidth) + ((peaksLength - 1) * spaceWidth),
            canvasHeight: layout.waveHeightInPixel,
            peakWidth: peakWidth,
            spaceWidth: spaceWidth,
            topPercentage: layout.waveTopPercentage,
            colors: {
                background: layout.waveBackgroundFillStyle || DEFAULT_COLORS.background,
                top: layout.peakTopFillStyle || DEFAULT_COLORS.top,
                bottom: layout.peakBottomFillStyle || DEFAULT_COLORS.bottom,
                topProgress: layout.peakTopProgressFillStyle || DEFAULT_COLORS.topProgress,
                bottomProgress: layout.peakBottomProgressFillStyle || DEFAULT_COLORS.bottomProgress,
            },
        });
    }
    destroy() {
        this._seeking?.stop();
    }
}
// the default values, every waveform starts with a copy of them
Waveform.layoutOptions = { ...DEFAULT_LAYOUT_OPTIONS };

export { Waveform };
//# sourceMappingURL=index.js.map
