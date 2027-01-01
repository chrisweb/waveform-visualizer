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

// colors that a canvas can not work out itself, or only in some browsers, and
// the colors of the system, which are different in light and dark
const PAGE_COLOR = /currentcolor|var\(|light-dark\(|color-mix\(|\b(canvas|canvastext|linktext|visitedtext|activetext|buttonface|buttontext|buttonborder|field|fieldtext|highlight|highlighttext|selecteditem|selecteditemtext|mark|marktext|graytext|accentcolor|accentcolortext)\b/i;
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
        const { isConnected, ownerDocument } = this._canvasElement;
        if (!isConnected || ownerDocument.defaultView === null) {
            // css works out nothing outside of the document, or in a document
            // without a window (of a template, or of an iframe that got removed)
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
        // the page can have styles for this element
        probe.style.setProperty('color', 'inherit', 'important');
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
// if the element is one of those the node is in, also when the node is in a
// shadow root
function isAround(element, node) {
    let current = node;
    while (current !== undefined && !element.contains(current)) {
        current = current.getRootNode().host;
    }
    return current !== undefined;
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
        if (isAround(event.target, canvasElement)) {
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
    const { channels, playedPeaksAmount, geometry, colors, opacity } = painting;
    const { canvasWidth, canvasHeight, line, ratio, getPeak } = geometry;
    // setting the dimensions also erases the canvas and resets its context
    canvasElement.height = canvasHeight;
    canvasElement.width = canvasWidth;
    // the rectangle is in pixels of the canvas (whole ones are sharp)
    const paintRectangle = (left, top, width, height, color) => {
        if (typeof color === 'string') {
            context.fillStyle = color;
            context.fillRect(left, top, width, height);
            return;
        }
        // the coordinates of a gradient or a pattern are displayed pixels: it
        // looks the same on every screen
        context.beginPath();
        context.rect(left, top, width, height);
        context.save();
        context.scale(ratio, ratio);
        context.fillStyle = color;
        context.fill();
        context.restore();
    };
    paintRectangle(0, 0, canvasWidth, canvasHeight, colors.background);
    channels.top.forEach((topPeakInPercent, index) => {
        const isPlayed = index < playedPeaksAmount;
        const { left, width } = getPeak(index);
        context.globalAlpha = isPlayed ? 1 : opacity;
        // both start at the line, the top peak goes up
        paintRectangle(left, line, width, -line * (topPeakInPercent / 100), isPlayed ? colors.topProgress : colors.top);
        paintRectangle(left, line, width, (canvasHeight - line) * (channels.bottom[index] / 100), isPlayed ? colors.bottomProgress : colors.bottom);
    });
}

function hasChannels(data) {
    // a list of numbers, or of numbers in a typed array
    return Array.isArray(data[0]) || ArrayBuffer.isView(data[0]);
}
function toChannels(data) {
    if (!hasChannels(data)) {
        return { top: data, bottom: data };
    }
    const [top, bottom = top] = data;
    const peaksAmount = Math.max(top.length, bottom.length);
    // a channel that is shorter ends with silence
    const fill = (peaks) => {
        if (peaks.length === peaksAmount) {
            return peaks;
        }
        return Array.from({ length: peaksAmount }, (_, index) => { return peaks[index] ?? 0; });
    };
    return { top: fill(top), bottom: fill(bottom) };
}
// every peak stands for a part of the peaks and is the loudest one of them, if
// there are not enough peaks then they get repeated
function fitPeaks(peaks, peaksAmount) {
    if (peaks.length === peaksAmount) {
        return peaks;
    }
    return Array.from({ length: peaksAmount }, (_, index) => {
        const start = Math.floor(index * peaks.length / peaksAmount);
        const end = Math.max(start + 1, Math.ceil((index + 1) * peaks.length / peaksAmount));
        let loudest = 0;
        for (let i = start; i < end; i++) {
            if (peaks[i] > loudest) {
                loudest = peaks[i];
            }
        }
        return loudest;
    });
}

// changes the inline styles and the attributes of an element, and can give the
// element its own ones back
class ElementChanges {
    constructor(element) {
        this._undos = new Map();
        this._element = element;
    }
    setStyle(name, value) {
        const { style } = this._element;
        const previousValue = style.getPropertyValue(name);
        const previousPriority = style.getPropertyPriority(name);
        this._remember(`style ${name}`, () => { style.setProperty(name, previousValue, previousPriority); });
        style.setProperty(name, value);
    }
    // null removes the attribute
    setAttribute(name, value) {
        const previousValue = this._element.getAttribute(name);
        this._remember(`attribute ${name}`, () => { this._writeAttribute(name, previousValue); });
        this._writeAttribute(name, value);
    }
    undo() {
        if (this._undos.size === 0) {
            return;
        }
        // backwards: two names can be the same style (like user-select and
        // -webkit-user-select), the first change knows its original value
        Array.from(this._undos.values()).reverse().forEach((undo) => { undo(); });
        this._undos.clear();
        if (this._element.style.length === 0) {
            this._element.removeAttribute('style');
        }
    }
    // only the first change knows what the element had before
    _remember(name, undo) {
        if (!this._undos.has(name)) {
            this._undos.set(name, undo);
        }
    }
    _writeAttribute(name, value) {
        if (value === null) {
            this._element.removeAttribute(name);
        }
        else if (this._element.getAttribute(name) !== value) {
            this._element.setAttribute(name, value);
        }
    }
}

// a press that moves less than this (in css pixels) is a click
const DRAG_DISTANCE = 3;
const DEFAULT_STEP_IN_PERCENT = 5;
// the browser sends a click right after the release of a mouse button
const CLICK_DELAY_IN_MILLISECONDS = 500;
// when a drag ended. This belongs to the canvas: the callback can lead to a new
// waveform on the same canvas before the click arrives
const dragEnds = new WeakMap();
// what the user does with the waveform to change the position of the player:
// clicks, drags and keys
class Seeking {
    constructor(canvasElement, host) {
        this._press = null;
        this._slider = null;
        this._onClick = (event) => {
            // the click at the end of a drag, a click of a script or a screen
            // reader has no detail
            const dragEnd = dragEnds.get(this._canvasElement);
            if (dragEnd !== undefined && event.detail > 0 && event.timeStamp - dragEnd < CLICK_DELAY_IN_MILLISECONDS) {
                return;
            }
            if (!this._host.canReport()) {
                return;
            }
            const position = this._getPositionOf(event);
            if (position === null) {
                return;
            }
            event.preventDefault();
            this._host.report(position);
        };
        this._onPointerDown = (event) => {
            dragEnds.delete(this._canvasElement);
            if (event.button !== 0 || !event.isPrimary) {
                return;
            }
            if (!this._host.canReport() || this._getPositionOf(event) === null) {
                return;
            }
            this._press = { pointerId: event.pointerId, clientX: event.clientX, state: 'pressed' };
            // the canvas gets the events of the pointer until it is released, also
            // when it leaves the canvas
            this._canvasElement.setPointerCapture(event.pointerId);
            this._canvasElement.ownerDocument.addEventListener('keydown', this._onKeyDownDuringPress, true);
            // the document gets this event when the canvas is not in it any more
            this._canvasElement.ownerDocument.addEventListener('lostpointercapture', this._onPointerCancel);
        };
        this._onPointerMove = (event) => {
            if (this._press === null || this._press.pointerId !== event.pointerId) {
                return;
            }
            if (event.type === 'pointermove' && event.buttons === 0) {
                // it got released without telling the canvas
                this._onPointerCancel(event);
                return;
            }
            if (this._press.state === 'pressed' && Math.abs(event.clientX - this._press.clientX) >= DRAG_DISTANCE) {
                this._press.state = 'dragging';
            }
            const position = this._getPositionOf(event);
            if (this.isDragging() && position !== null) {
                this._host.showPosition(position);
            }
        };
        this._onPointerUp = (event) => {
            // the pointer can be released somewhere else than it moved last
            this._onPointerMove(event);
            if (this._press === null || this._press.pointerId !== event.pointerId) {
                return;
            }
            const { state } = this._press;
            this._endPress();
            if (state !== 'pressed') {
                dragEnds.set(this._canvasElement, event.timeStamp);
            }
            if (state === 'dragging') {
                this._host.report(this._host.getPosition());
            }
        };
        // the browser took over the pointer, for example to scroll the page
        this._onPointerCancel = (event) => {
            if (this._press !== null && this._press.pointerId === event.pointerId) {
                this._cancelDrag();
                this._endPress();
            }
        };
        this._onKeyDownDuringPress = (event) => {
            if (event.key === 'Escape' && this.isDragging()) {
                // not for the page, it could close the dialog the waveform is in
                event.preventDefault();
                event.stopPropagation();
                this._cancelDrag();
            }
        };
        this._onKeyDown = (event) => {
            if (!this._host.canReport() || this.isDragging() || event.altKey || event.ctrlKey || event.metaKey) {
                return;
            }
            const distance = this._getKeyDistance(event.key);
            if (distance === null) {
                return;
            }
            // these keys also scroll the page
            event.preventDefault();
            const previousPosition = this._host.getPosition();
            const position = Math.min(100, Math.max(0, previousPosition + distance));
            if (position !== previousPosition) {
                this._host.showPosition(position);
                this._host.report(position);
            }
        };
        this._canvasElement = canvasElement;
        this._host = host;
        this._dragChanges = new ElementChanges(canvasElement);
        this._sliderChanges = new ElementChanges(canvasElement);
        this._canvasElement.addEventListener('click', this._onClick);
    }
    isDragging() {
        return this._press?.state === 'dragging';
    }
    setDragToSeek(isEnabled) {
        const canvasElement = this._canvasElement;
        if (isEnabled) {
            canvasElement.addEventListener('pointerdown', this._onPointerDown);
            canvasElement.addEventListener('pointermove', this._onPointerMove);
            canvasElement.addEventListener('pointerup', this._onPointerUp);
            canvasElement.addEventListener('pointercancel', this._onPointerCancel);
            // a horizontal touch drags the position, a vertical one still
            // scrolls the page
            this._dragChanges.setStyle('touch-action', 'pan-y');
            // a drag must not select the text around the canvas
            this._dragChanges.setStyle('-webkit-user-select', 'none');
            this._dragChanges.setStyle('user-select', 'none');
        }
        else {
            canvasElement.removeEventListener('pointerdown', this._onPointerDown);
            canvasElement.removeEventListener('pointermove', this._onPointerMove);
            canvasElement.removeEventListener('pointerup', this._onPointerUp);
            canvasElement.removeEventListener('pointercancel', this._onPointerCancel);
            this._dragChanges.undo();
            this._cancelDrag();
            this._endPress();
        }
    }
    setSlider(slider) {
        this._slider = slider;
        if (slider === null) {
            this._canvasElement.removeEventListener('keydown', this._onKeyDown);
            this._sliderChanges.undo();
            return;
        }
        this._canvasElement.addEventListener('keydown', this._onKeyDown);
        this._sliderChanges.setAttribute('role', 'slider');
        this._sliderChanges.setAttribute('aria-label', slider.label);
        this._sliderChanges.setAttribute('aria-valuemin', '0');
        this._sliderChanges.setAttribute('aria-valuemax', '100');
        if (!this._canvasElement.hasAttribute('tabindex')) {
            this._sliderChanges.setAttribute('tabindex', '0');
        }
        this.updateSlider();
    }
    // tells screen readers the position that is displayed
    updateSlider() {
        if (this._slider === null) {
            return;
        }
        const position = this._host.getPosition();
        this._sliderChanges.setAttribute('aria-valuenow', String(Math.round(position)));
        this._sliderChanges.setAttribute('aria-valuetext', this._slider.valueText?.(position) ?? null);
    }
    stop() {
        this._canvasElement.removeEventListener('click', this._onClick);
        // the drawing stays the way it is
        this._endPress();
        this.setDragToSeek(false);
        this.setSlider(null);
    }
    _cancelDrag() {
        if (this._press !== null && this.isDragging()) {
            this._press.state = 'cancelled';
            this._host.showPlayerPosition();
        }
    }
    _endPress() {
        this._press = null;
        this._canvasElement.ownerDocument.removeEventListener('keydown', this._onKeyDownDuringPress, true);
        this._canvasElement.ownerDocument.removeEventListener('lostpointercapture', this._onPointerCancel);
    }
    // how far a key moves the position, null if it is not a key of a slider
    _getKeyDistance(key) {
        // javascript code can pass it as a string
        const step = Number(this._slider?.stepInPercent ?? DEFAULT_STEP_IN_PERCENT);
        switch (key) {
            case 'ArrowRight':
            case 'ArrowUp':
                return step;
            case 'ArrowLeft':
            case 'ArrowDown':
                return -step;
            case 'PageUp':
                return step * 2;
            case 'PageDown':
                return -step * 2;
            case 'Home':
                return -100;
            case 'End':
                return 100;
            default:
                return null;
        }
    }
    // the position of the event in percent, null if the canvas is not displayed
    _getPositionOf(event) {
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
        // script has the position 0 in the page, the edges of the canvas can
        // be between two pixels, and a drag can leave the canvas
        return Math.min(100, Math.max(0, positionInPercent));
    }
}

// availableWidth: null if the width of the waveform depends on the amount of
// peaks, else as many peaks as fit are used
function getGeometry(layout, dataPeaksAmount, availableWidth, pixelRatio) {
    // javascript code can pass numbers as strings
    const peakWidth = Number(layout.peakWidthInPixel);
    const spaceWidth = Number(layout.spaceWidthInPixel);
    const height = Number(layout.waveHeightInPixel);
    const line = height * (layout.waveTopPercentage / 100);
    const step = peakWidth + spaceWidth;
    let peaksAmount = dataPeaksAmount;
    if (availableWidth !== null) {
        // the last peak needs no space behind it
        peaksAmount = step > 0 ? Math.floor((availableWidth + spaceWidth) / step) : 0;
    }
    // the width of all the peaks, plus the width of all the spaces, the amount
    // of spaces is equal to the amount of peaks minus one
    const width = (peaksAmount * peakWidth) + ((peaksAmount - 1) * spaceWidth);
    if (!layout.sharp) {
        return {
            peaksAmount: peaksAmount,
            canvasWidth: width,
            canvasHeight: height,
            line: line,
            ratio: 1,
            getPeak: (index) => { return { left: index * step, width: peakWidth }; },
        };
    }
    // an edge between two pixels of the screen is blurred: every peak starts
    // on a whole pixel and has the same whole width, only the spaces can
    // differ by one pixel. Without a space every peak ends where the next one
    // starts
    const toPixels = (value) => { return Math.round(value * pixelRatio); };
    const sharpPeakWidth = Math.max(1, Math.floor(peakWidth * pixelRatio));
    return {
        peaksAmount: peaksAmount,
        canvasWidth: toPixels(width),
        canvasHeight: toPixels(height),
        line: toPixels(line),
        ratio: pixelRatio,
        getPeak: (index) => {
            const left = toPixels(index * step);
            return { left, width: spaceWidth > 0 ? sharpPeakWidth : toPixels((index + 1) * step) - left };
        },
    };
}
function getParent(element) {
    // the parent of the first elements in a shadow root is its host
    return element.parentElement ?? element.getRootNode().host ?? null;
}
// the element whose width the canvas can use: the closest one that has a width
// of its own, null if there is none
function getContainer(canvasElement) {
    const view = canvasElement.ownerDocument.defaultView;
    let container = getParent(canvasElement);
    while (view !== null && container !== null && /^(inline|contents)$/.test(view.getComputedStyle(container).display)) {
        container = getParent(container);
    }
    return container;
}
// the width inside of an element, 0 if it is not displayed
function getContentWidth(element) {
    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    // not a width in pixels, like auto: the element has no layout
    if (!style?.width.endsWith('px')) {
        return 0;
    }
    const width = parseFloat(style.width);
    if (style.boxSizing !== 'border-box') {
        return width;
    }
    const borders = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    const paddings = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const scrollbar = Math.max(0, element.offsetWidth - element.clientWidth - borders);
    return width - borders - paddings - scrollbar;
}
// calls back when the element gets another size, returns a function that stops
// watching
function watchSize(element, onChange) {
    const observer = new (element.ownerDocument.defaultView).ResizeObserver(onChange);
    observer.observe(element);
    return () => { observer.disconnect(); };
}
// calls back when the page moved to a screen with another pixel ratio, or got
// zoomed, returns a function that stops watching
function watchPixelRatio(view, onChange) {
    let ratio;
    let query;
    const watch = () => {
        ratio = view.devicePixelRatio;
        // it can only tell that the ratio is not this one any more
        query = view.matchMedia(`(resolution: ${ratio}dppx)`);
        query.addEventListener('change', check);
    };
    const stop = () => { query.removeEventListener('change', check); };
    const check = () => {
        if (view.devicePixelRatio !== ratio) {
            stop();
            watch();
            onChange();
        }
    };
    watch();
    // a zoom also changes the size of the window, some browsers do not report
    // every step of it to the media query
    view.addEventListener('resize', check);
    return () => {
        stop();
        view.removeEventListener('resize', check);
    };
}
// the sizes that waveforms gave to canvas elements. They stay when a waveform
// gets destroyed (its drawing is still there), the next waveform on the same
// canvas element has to know that they are not from the page
const displayedSizes = new WeakMap();
function getDisplayedSize(canvasElement) {
    let changes = displayedSizes.get(canvasElement);
    if (changes === undefined) {
        changes = new ElementChanges(canvasElement);
        displayedSizes.set(canvasElement, changes);
    }
    return changes;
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
    fitContainer: false,
    sharp: false,
};

class Waveform {
    constructor(waveCoreOptions) {
        this._waveData = [];
        // every waveform has its own copy of the default layout options, the
        // options of one waveform must not change the others (or the defaults)
        this._waveLayoutOptions = { ...Waveform.layoutOptions };
        // the range of the latest draw(), null before the first one
        this._range = null;
        // the position in percent that is displayed: the range, or where the user
        // moved it to
        this._position = 0;
        this._dragToSeek = false;
        this._slider = null;
        // everything the latest painting depends on, null if the next draw has to
        // paint in any case
        this._painted = null;
        this._colorReader = null;
        // what gets watched to know when to paint again, by name
        this._watchers = new Map();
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
            if (waveCoreOptions.dragToSeek !== undefined) {
                this.setDragToSeek(waveCoreOptions.dragToSeek);
            }
            if (waveCoreOptions.slider !== undefined) {
                this.setSlider(waveCoreOptions.slider);
            }
        }
    }
    setCanvasElement(canvasElement) {
        if (canvasElement !== undefined && canvasElement === this._canvasElement && !this._isDestroyed) {
            // the same canvas again (it may have the focus): only paint it again
            this._painted = null;
            return;
        }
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
        this._seeking = new Seeking(canvasElement, {
            canReport: () => { return this._waveClickCallback !== null; },
            report: (positionInPercent) => { this._reportPosition(positionInPercent); },
            getPosition: () => { return this._position; },
            showPosition: (positionInPercent) => { this._showPosition(positionInPercent); },
            showPlayerPosition: () => { this._showPosition(this._range ?? 0); },
        });
        this._seeking.setDragToSeek(this._dragToSeek);
        this._seeking.setSlider(this._slider);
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
    setDragToSeek(isEnabled) {
        this._dragToSeek = isEnabled;
        this._seeking?.setDragToSeek(isEnabled);
    }
    getDragToSeek() {
        return this._dragToSeek;
    }
    setSlider(slider) {
        this._slider = slider;
        this._seeking?.setSlider(slider);
    }
    getSlider() {
        return this._slider;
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
        // (javascript code can pass it as a string)
        this._range = Number(range) || 0;
        if (force) {
            this._painted = null;
            this._colorReader.reset();
        }
        this._watchPage();
        // the user decides during a drag, the player gets its turn afterwards
        if (!this._seeking?.isDragging()) {
            this._showPosition(this._range);
        }
    }
    _reportPosition(positionInPercent) {
        // from now on this is where the player is, it may be paused and not
        // call draw()
        if (this._range !== null) {
            this._range = positionInPercent;
        }
        this._waveClickCallback(positionInPercent);
    }
    _showPosition(positionInPercent) {
        this._position = positionInPercent;
        this._seeking?.updateSlider();
        // the host decides about the first painting
        if (this._range !== null) {
            this._paint();
        }
    }
    // paints the current position, if that changes anything
    _paint() {
        const layout = this._waveLayoutOptions;
        const canvasElement = this._canvasElement;
        const channels = toChannels(this._waveData);
        if (channels.top.length === 0) {
            return;
        }
        let availableWidth = null;
        if (layout.fitContainer) {
            const container = getContainer(canvasElement);
            if (container === null) {
                console.warn('can not draw, the canvas element has no parent element to fit into');
                return;
            }
            availableWidth = getContentWidth(container);
        }
        const pixelRatio = canvasElement.ownerDocument.defaultView?.devicePixelRatio ?? 1;
        const geometry = getGeometry(layout, channels.top.length, availableWidth, pixelRatio);
        const { peaksAmount, canvasWidth, canvasHeight, ratio } = geometry;
        if (peaksAmount < 1) {
            // the container is not displayed (or too narrow). The canvas
            // already gets its height, the page must not move when the
            // container shows up
            if (canvasElement.height !== Math.floor(canvasHeight)) {
                canvasElement.height = canvasHeight;
                this._setDisplayedSize({ height: canvasHeight / ratio });
            }
            this._painted = null;
            return;
        }
        const playedPeaksAmount = Math.round(this._position * (peaksAmount / 100));
        const colors = this._readColors();
        const painted = [playedPeaksAmount, peaksAmount, ratio, ...Object.values(layout), ...Object.values(colors)];
        if (this._painted !== null && painted.every((value, index) => { return Object.is(value, this._painted[index]); })) {
            return;
        }
        this._painted = painted;
        this._setDisplayedSize({ height: canvasHeight / ratio, width: canvasWidth / ratio });
        paint(canvasElement, this._canvasContext, {
            channels: { top: fitPeaks(channels.top, peaksAmount), bottom: fitPeaks(channels.bottom, peaksAmount) },
            playedPeaksAmount: playedPeaksAmount,
            geometry: geometry,
            colors: colors,
            opacity: layout.peakOpacityPercentage / 100,
        });
    }
    // a sharp canvas has more pixels than it is displayed with, and css of the
    // page (like a width of 100%) must not stretch a waveform that fits
    _setDisplayedSize(size) {
        const displayedSize = getDisplayedSize(this._canvasElement);
        if (!this._waveLayoutOptions.sharp && !this._waveLayoutOptions.fitContainer) {
            displayedSize.undo();
            return;
        }
        Object.entries(size).forEach(([name, pixels]) => {
            displayedSize.setStyle(name, `${pixels}px`);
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
        const layout = this._waveLayoutOptions;
        const canvasElement = this._canvasElement;
        const view = canvasElement.ownerDocument.defaultView;
        // a document without a window never changes
        if (this._isDestroyed || view === null) {
            return;
        }
        const paintAgain = () => { this._paint(); };
        const container = layout.fitContainer ? getContainer(canvasElement) : null;
        this._watch('size', container, (element) => { return watchSize(element, paintAgain); });
        this._watch('pixel ratio', layout.sharp ? view : null, (window) => { return watchPixelRatio(window, paintAgain); });
        const usesPageColors = Object.values(layout).some(dependsOnPage);
        this._watch('theme', usesPageColors ? canvasElement : null, (element) => {
            return watchTheme(element, () => {
                this._colorReader.reset();
                this._paint();
            });
        });
    }
    // subject: what gets watched, null to stop
    _watch(name, subject, start) {
        const watcher = this._watchers.get(name);
        if (watcher?.subject === subject) {
            return;
        }
        watcher?.stop();
        this._watchers.delete(name);
        if (subject !== null) {
            this._watchers.set(name, { subject: subject, stop: start(subject) });
        }
    }
    destroy() {
        this._isDestroyed = true;
        this._seeking?.stop();
        this._seeking = null;
        this._watchers.forEach((watcher) => { watcher.stop(); });
        this._watchers.clear();
    }
}
// the default values, every waveform starts with a copy of them
Waveform.layoutOptions = { ...DEFAULT_LAYOUT_OPTIONS };

export { Waveform };
//# sourceMappingURL=index.js.map
