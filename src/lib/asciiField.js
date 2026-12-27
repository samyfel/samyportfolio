import { AF_CENTER, AF_PATH, AF_SIZE } from './afMark';

// The AF mark as blank space in a field of characters.
export const PAPER = '#F7F7F4', INK = '#15171C', SIGNAL = '#B8752E';
export const RAMP = ' .:-=+*#%@', SCRAMBLE = '!<>-_/[]{}=+*^?#%&01';
export const noise = (r, c) => { const x = Math.sin(r * 127.1 + c * 311.7) * 43758.5453; return x - Math.floor(x); };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Size and centre of the logo, in canvas pixels, within what a phone shows with its bars out.
function placeMark(host, box, dpr) {
    const w = box.width, h = host.querySelector('[data-visible]').clientHeight, nav = 48;
    const fit = (tall, wide) => Math.min(tall / AF_SIZE[1], wide / AF_SIZE[0]) * dpr;
    if (w < 600) { // phone: between the menu and the button
        const floor = host.querySelector('[data-floor]').getBoundingClientRect().top - box.top;
        return { u: fit((floor - nav) * .74, w * .84), cx: w / 2 * dpr, cy: (nav + floor) / 2 * dpr };
    }
    if (h < 500) return { u: fit(h * .6, w * .4), cx: w * .7 * dpr, cy: (nav + h) / 2 * dpr }; // phone on its side: beside the name
    return { u: fit(h * .58, w * .84), cx: w / 2 * dpr, cy: h * .47 * dpr };
}

export function makeField(host, canvas, maxCells = 16000) {
    const box = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    let w = box.width < 600 ? 6.4 : 7.2;
    while (box.width / w * box.height / (w * 1.65) > maxCells) w *= 1.05;
    const cw = Math.round(w * dpr), ch = Math.round(w * 1.65 * dpr);
    const W = canvas.width = Math.round(box.width * dpr), H = canvas.height = Math.round(box.height * dpr);
    const cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
    const { u, cx, cy } = placeMark(host, box, dpr);
    const mark = { u, x: cx - AF_CENTER[0] * u, y: cy - AF_CENTER[1] * u };

    const m = document.createElement('canvas'); m.width = cols; m.height = rows;
    const mc = m.getContext('2d', { willReadFrequently: true });
    mc.setTransform(u / cw, 0, 0, u / ch, mark.x / cw, mark.y / ch); mc.fill(new Path2D(AF_PATH), 'evenodd');
    const alpha = mc.getImageData(0, 0, cols, rows).data;

    // Keep the characters away from any text laid over the field.
    const holes = [...host.querySelectorAll('[data-clear]')].map(e => {
        const b = e.getBoundingClientRect(), p = 12;
        return [(b.left - box.left - p) * dpr, (b.top - box.top - p) * dpr, (b.right - box.left + p) * dpr, (b.bottom - box.top + p) * dpr];
    });
    const letter = new Uint8Array(cols * rows), hole = new Uint8Array(cols * rows), char = new Uint8Array(cols * rows);
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        const x = (c + .5) * cw, y = (r + .5) * ch;
        letter[i] = alpha[i * 4 + 3] > 235 ? 1 : 0;
        hole[i] = holes.some(h => x > h[0] && x < h[2] && y > h[1] && y < h[3]) ? 1 : 0;
        // Dense around the mark, thinning to open paper at the edges.
        const d = Math.hypot((x - cx) / (u * 165), (y - cy) / (u * 125));
        const k = clamp(1.24 - d * .8 + (noise(r, c) - .5) * .85, 0, .999);
        char[i] = letter[i] || hole[i] ? 0 : Math.min(RAMP.length - 1, Math.floor(k * RAMP.length));
    }
    return { dpr, cw, ch, W, H, cols, rows, mark, letter, hole, char, font: `${cw / .6}px "IBM Plex Mono", monospace` };
}

export function drawChars(ctx, f, colour = INK) {
    ctx.font = f.font; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = colour;
    for (let r = 0, i = 0; r < f.rows; r++) for (let c = 0; c < f.cols; c++, i++)
        if (f.char[i]) ctx.fillText(RAMP[f.char[i]], (c + .5) * f.cw, (r + .5) * f.ch);
}
