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

// colors that a canvas can not work out itself, or only in some browsers
const PAGE_COLOR = /currentcolor|var\(|light-dark\(|color-mix\(/i;
const CURRENT_COLOR = /^\s*currentcolor\s*$/i;
// if the color can change when the page changes, for example its theme
function dependsOnPage(color) {
    return typeof color === 'string' && PAGE_COLOR.test(color);
}
// Lets css work out the colors, the canvas only gets the results. A canvas
// ignores a color it can not read and keeps painting with the previous one:
// Safari could use color-mix() in css long before it could use it in a canvas,
// no browser knows css variables in a canvas, and currentColor is black in
// some of them.
class ColorReader {
    constructor(canvasElement) {
        // null: css can not use the color either
        this._colors = new Map();
        this._reportedColors = new Set();
        this._canvasElement = canvasElement;
    }
    read(color, defaultColor) {
        if (typeof color !== 'string') {
            return color;
        }
        if (!this._canvasElement.isConnected) {
            // css works out nothing outside of the document
            return dependsOnPage(color) ? defaultColor : color;
        }
        let result = this._colors.get(color);
        if (result === undefined) {
            result = this._compute(color);
            this._colors.set(color, result);
        }
        if (result === null) {
            if (!this._reportedColors.has(color)) {
                this._reportedColors.add(color);
                console.warn(`the color "${color}" can not be used, the default color gets drawn instead`);
            }
            return defaultColor;
        }
        return result;
    }
    // the next read() asks the page again
    reset() {
        this._colors.clear();
    }
    _compute(color) {
        const view = this._canvasElement.ownerDocument.defaultView;
        if (CURRENT_COLOR.test(color)) {
            // in the high contrast mode of windows this is the color the
            // user really sees
            return view.getComputedStyle(this._canvasElement).color;
        }
        // an element inside of the canvas element is never visible, but it
        // gets the text color and the css variables of the canvas element
        // (without touching the styles of the canvas element, which could
        // start transitions)
        const probe = this._canvasElement.ownerDocument.createElement('span');
        // the high contrast mode must not replace the colors of the waveform
        probe.style.setProperty('forced-color-adjust', 'none', 'important');
        probe.style.setProperty('background-color', color, 'important');
        probe.style.setProperty('border-top-color', color, 'important');
        this._canvasElement.appendChild(probe);
        const { backgroundColor, borderTopColor } = view.getComputedStyle(probe);
        // a color this browser does not know does not get set at all. A css
        // variable always gets set, if it is missing or holds something this
        // browser does not know then the background gets transparent and the
        // border gets the text color
        const isUsable = probe.style.backgroundColor !== '' && backgroundColor === borderTopColor;
        probe.remove();
        return isUsable ? backgroundColor : null;
    }
}
// calls back when the colors of the page may have changed, returns a function
// that stops watching
function watchTheme(canvasElement, onChange) {
    const { ownerDocument } = canvasElement;
    const view = ownerDocument.defaultView;
    // the class or the attribute that switches the theme
    const observer = new view.MutationObserver(onChange);
    observer.observe(ownerDocument.documentElement, { attributes: true });
    observer.observe(ownerDocument.body, { attributes: true });
    const colorScheme = view.matchMedia('(prefers-color-scheme: dark)');
    colorScheme.addEventListener('change', onChange);
    // while a color fades, the page still reports the previous one
    const onTransitionEnd = (event) => {
        if (event.target.contains(canvasElement)) {
            onChange();
        }
    };
    ownerDocument.addEventListener('transitionend', onTransitionEnd);
    return () => {
        observer.disconnect();
        colorScheme.removeEventListener('change', onChange);
        ownerDocument.removeEventListener('transitionend', onTransitionEnd);
    };
}

function paint(canvasElement, context, painting) {
    const { channels, playedPeaksAmount, canvasWidth, canvasHeight, peakWidth, spaceWidth, topPercentage, colors, opacity } = painting;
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
        context.globalAlpha = isPlayed ? 1 : opacity;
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
    peakOpacityPercentage: 100,
};

class Waveform {
    constructor(waveCoreOptions) {
        this._waveData = [];
        // every waveform has its own copy of the default layout options, the
        // options of one waveform must not change the others (or the defaults)
        this._waveLayoutOptions = { ...Waveform.layoutOptions };
        // the range of the latest draw(), null before the first one
        this._range = null;
        // everything the latest painting depends on, null if the next draw has to
        // paint in any case
        this._painted = null;
        this._colorReader = null;
        this._stopWatchingTheme = null;
        this._isDestroyed = false;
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
        this.destroy();
        this._canvasElement = canvasElement;
        this._canvasContext = canvasContext;
        this._colorReader = new ColorReader(canvasElement);
        this._isDestroyed = false;
        // nothing got painted on the new canvas yet
        this._painted = null;
        this._seeking = new Seeking(canvasElement, () => { return this._waveClickCallback; });
    }
    getCanvasElement() {
        return this._canvasElement;
    }
    setWaveData(data) {
        // the next draw paints even if the range did not change
        this._painted = null;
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
        // painting, and repaints if at least one of them is different
        Object.assign(this._waveLayoutOptions, layout);
        this._colorReader?.reset();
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
        if (toChannels(this._waveData).top.length === 0) {
            // nothing to draw
            console.warn('can not draw, peaks array (waveData) is empty');
            return;
        }
        if (range < 0 || range > 100) {
            console.warn('range value must be >= 0 and <= 100');
            return;
        }
        // a range that is not a number is a range of 0: the progress of a song
        // is NaN as long as its duration is not known
        this._range = range || 0;
        if (force) {
            this._painted = null;
            this._colorReader.reset();
        }
        this._watchPage();
        this._paint();
    }
    // paints the latest range, if that changes anything
    _paint() {
        const layout = this._waveLayoutOptions;
        const channels = toChannels(this._waveData);
        const peaksAmount = channels.top.length;
        if (peaksAmount === 0) {
            return;
        }
        const playedPeaksAmount = Math.round(this._range * (peaksAmount / 100));
        const colors = this._readColors();
        const painted = [playedPeaksAmount, ...Object.values(layout), ...Object.values(colors)];
        if (this._painted !== null && painted.every((value, index) => { return Object.is(value, this._painted[index]); })) {
            return;
        }
        this._painted = painted;
        // javascript code can pass the widths as strings
        const peakWidth = Number(layout.peakWidthInPixel);
        const spaceWidth = Number(layout.spaceWidthInPixel);
        paint(this._canvasElement, this._canvasContext, {
            channels: channels,
            playedPeaksAmount: playedPeaksAmount,
            // the canvas width is the width of all the peaks, plus the width of
            // all the spaces, the amount of spaces is equal to the amount of
            // peaks minus one
            canvasWidth: (peaksAmount * peakWidth) + ((peaksAmount - 1) * spaceWidth),
            canvasHeight: layout.waveHeightInPixel,
            peakWidth: peakWidth,
            spaceWidth: spaceWidth,
            topPercentage: layout.waveTopPercentage,
            colors: colors,
            opacity: layout.peakOpacityPercentage / 100,
        });
    }
    _readColors() {
        const layout = this._waveLayoutOptions;
        const colorReader = this._colorReader;
        const read = (color, defaultColor) => {
            return colorReader.read(color || defaultColor, defaultColor);
        };
        return {
            background: read(layout.waveBackgroundFillStyle, DEFAULT_COLORS.background),
            top: read(layout.peakTopFillStyle, DEFAULT_COLORS.top),
            bottom: read(layout.peakBottomFillStyle, DEFAULT_COLORS.bottom),
            topProgress: read(layout.peakTopProgressFillStyle, DEFAULT_COLORS.topProgress),
            bottomProgress: read(layout.peakBottomProgressFillStyle, DEFAULT_COLORS.bottomProgress),
        };
    }
    // starts (or stops) to watch what the waveform depends on
    _watchPage() {
        if (this._isDestroyed) {
            return;
        }
        const usesPageColors = Object.values(this._waveLayoutOptions).some(dependsOnPage);
        if (usesPageColors && this._stopWatchingTheme === null) {
            this._stopWatchingTheme = watchTheme(this._canvasElement, () => {
                this._colorReader.reset();
                this._paint();
            });
        }
        else if (!usesPageColors) {
            this._stopWatchingPage();
        }
    }
    _stopWatchingPage() {
        this._stopWatchingTheme?.();
        this._stopWatchingTheme = null;
    }
    destroy() {
        this._isDestroyed = true;
        this._seeking?.stop();
        this._stopWatchingPage();
    }
}
// the default values, every waveform starts with a copy of them
Waveform.layoutOptions = { ...DEFAULT_LAYOUT_OPTIONS };

export { Waveform };
//# sourceMappingURL=index.js.map
