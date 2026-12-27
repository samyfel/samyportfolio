import { AF_PATH } from './afMark';
import { INK, SIGNAL, clamp } from './asciiField';

// One path that keeps splitting until there are 256, which then all find their way
// back to a single point.
export const PATH_COUNT = 256;
const LEVELS = 8; // 2 ** 8 paths
const STEPS = 120;
const TRAVEL_MS = 2600, REST_MS = 1400;

const hash = (a, b) => {
    const x = Math.sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5453;
    return x - Math.floor(x);
};
const ease = (t) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };

// How far path `id` sits from the middle at `s`, for a tree that splits as `s` grows.
// Timing and reach depend only on the choices made so far, so paths share a line until they part.
function branch(id, s, seed) {
    let y = 0;
    for (let k = 0; k < LEVELS; k++) {
        const node = id >> (LEVELS - k), child = id >> (LEVELS - 1 - k);
        const from = .03 + k * .043 + (hash(node + seed, k) - .5) * .035;
        const reach = .5 / 2 ** k * (.65 + .6 * hash(child + seed, k + 20));
        y += (child & 1 ? 1 : -1) * reach * ease((s - from) / (.2 - k * .009));
    }
    return y;
}

// offsets[path][step], from -1 to 1. The way back is a different tree, so paths cross in the middle.
function buildOffsets() {
    const back = new Array(PATH_COUNT);
    Array.from({ length: PATH_COUNT }, (_, i) => [i + (hash(i, 99) - .5) * 150, i])
        .sort((a, b) => a[0] - b[0])
        .forEach(([, i], rank) => { back[i] = rank; });
    let widest = 0;
    const offsets = Array.from({ length: PATH_COUNT }, (_, i) =>
        Float32Array.from({ length: STEPS + 1 }, (_, j) => {
            const s = j / STEPS, mix = ease((s - .3) / .4);
            const y = branch(i, s, 0) * (1 - mix) + branch(back[i], 1 - s, 500) * mix;
            widest = Math.max(widest, Math.abs(y));
            return y;
        }));
    offsets.forEach((row) => row.forEach((y, j) => { row[j] = y / widest; }));
    return offsets;
}

/**
 * Draws the paths in `canvas`: left to right when it is wide, top to bottom when it is tall.
 * They grow as the page scrolls. After that one path at a time is walked in amber, or the one
 * nearest the pointer. `onPick` hears which. Returns a function that stops everything.
 */
export function startPaths(canvas, onPick) {
    const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d'), mark = new Path2D(AF_PATH), offsets = buildOffsets();
    const listeners = new AbortController(), { signal } = listeners;
    let W = 0, H = 0, dpr = 1, wide = true, lines = null, raf = 0;
    let grown = 0, target = 0, picked = 0, pointed = false, since = 0, visible = false, drawn = '';

    // Screen position of path `i` at `s` along the way.
    const START = 26, END = 74, SIDE = 18;
    function point(i, s) {
        const at = clamp(s) * STEPS, j = Math.min(STEPS - 1, Math.floor(at)), row = offsets[i];
        const y = row[j] + (row[j + 1] - row[j]) * (at - j);
        const long = wide ? W : H, across = wide ? H : W;
        const a = START + (long - START - END) * clamp(s), b = across / 2 + y * (across / 2 - SIDE);
        return wide ? [a, b] : [b, a];
    }
    function trace(c, i, to = 1) {
        c.moveTo(...point(i, 0));
        for (let j = 1; j <= STEPS && j / STEPS < to; j++) c.lineTo(...point(i, j / STEPS));
        c.lineTo(...point(i, to));
    }
    const dot = (x, y, r, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

    function build() {
        const box = canvas.getBoundingClientRect();
        if (!box.width || (box.width === W && box.height === H)) return;
        W = box.width; H = box.height; wide = W > H; dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        lines = document.createElement('canvas'); lines.width = canvas.width; lines.height = canvas.height;
        const c = lines.getContext('2d'); c.scale(dpr, dpr);
        c.strokeStyle = INK; c.globalAlpha = wide ? .3 : .26; c.lineWidth = .75; c.lineJoin = 'round';
        for (let i = 0; i < PATH_COUNT; i++) { c.beginPath(); trace(c, i); c.stroke(); }
        drawn = '';
        measure();
    }

    // Fully grown by the time the drawing is centred on the screen, and it stays that way.
    function measure() {
        const box = canvas.getBoundingClientRect(), vh = innerHeight;
        target = REDUCED ? 1 : Math.max(target, clamp((vh * .9 - box.top) / (box.height * .5 + vh * .4)));
    }

    function pick(i, now) { picked = i; since = now; onPick(i + 1); }

    function frame(now) {
        raf = requestAnimationFrame(frame);
        if (!lines || !visible) return;
        grown += (target - grown) * .09;
        if (target - grown < .002) grown = target;
        const done = grown === 1;

        if (done && !since) pick(Math.floor(Math.random() * PATH_COUNT), now);
        if (done && !pointed && !REDUCED && now - since > TRAVEL_MS + REST_MS) pick(Math.floor(Math.random() * PATH_COUNT), now);
        const walked = !done ? 0 : pointed || REDUCED ? 1 : ease((now - since) / TRAVEL_MS);
        const key = `${grown}/${picked}/${walked}`;
        if (key === drawn) return;
        drawn = key;

        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
        const reach = Math.ceil((START + ((wide ? W : H) - START - END) * grown) * dpr);
        if (wide) ctx.drawImage(lines, 0, 0, reach, canvas.height, 0, 0, reach, canvas.height);
        else ctx.drawImage(lines, 0, 0, canvas.width, reach, 0, 0, canvas.width, reach);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (!done && grown > 0) for (let i = 0; i < PATH_COUNT; i++) dot(...point(i, grown), 1.6, SIGNAL);
        if (walked > 0) {
            ctx.strokeStyle = SIGNAL; ctx.lineWidth = 2.25; ctx.lineJoin = 'round';
            ctx.beginPath(); trace(ctx, picked, walked); ctx.stroke();
            dot(...point(picked, walked), 5, SIGNAL);
        }
        dot(...point(0, 0), 5, INK);

        // Every path ends at the logo.
        const [x, y] = point(0, 1), size = 40 / 191;
        dot(x, y, 5, walked === 1 ? SIGNAL : INK);
        ctx.translate(wide ? x + 14 : x - 20, wide ? y - 17 : y + 14); ctx.scale(size, size); ctx.translate(-15, -20);
        ctx.fillStyle = INK; ctx.fill(mark, 'evenodd');
    }

    function choose(e) {
        if (grown < 1) return;
        const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
        const s = clamp(((wide ? x : y) - START) / ((wide ? W : H) - START - END), .02, .98);
        let best = 0, near = Infinity;
        for (let i = 0; i < PATH_COUNT; i++) {
            const p = point(i, s), d = Math.abs(wide ? p[1] - y : p[0] - x);
            if (d < near) { near = d; best = i; }
        }
        pointed = true;
        if (best !== picked) pick(best, performance.now());
    }
    const release = () => { if (pointed) { pointed = false; since = performance.now() - TRAVEL_MS; } };

    canvas.addEventListener('pointerdown', choose, { signal });
    canvas.addEventListener('pointermove', choose, { signal });
    ['pointerleave', 'pointercancel'].forEach((type) => canvas.addEventListener(type, release, { signal }));
    addEventListener('scroll', measure, { signal, passive: true });
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    const sized = new ResizeObserver(build);
    seen.observe(canvas); sized.observe(canvas);
    raf = requestAnimationFrame(frame);

    return () => { listeners.abort(); seen.disconnect(); sized.disconnect(); cancelAnimationFrame(raf); };
}
