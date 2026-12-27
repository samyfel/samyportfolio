import { AF_PATH } from './afMark';
import { INK, PAPER, SIGNAL, clamp, noise } from './asciiField';
import { LETTERS, readPicture } from './rolePictures';

const ease = (t) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };
const NAV = 48;
const FADES = 7; // a branch gets fainter this many times on its way
const STEPS = FADES * 4; // pieces in each branch
const BLOOM_MS = 2600; // how long the last branches take to open

// The roads not taken. They come in families of eight that leave together, then part.
// `at` is the entry they leave from, 1.5 being halfway from the second to the third.
function makeBranches(last, families) {
    const branches = [], fans = 16;
    for (let f = 0; f < families; f++) {
        const fan = f < fans; // these open from today
        const at = fan ? last : f < families * .62 ? f % last + noise(f, 1) * .16 : noise(f, 2) * last * .97;
        const away = Math.floor(at + .1) % 2 ? 1 : -1; // the side without words
        const side = fan ? (f % 2 ? 1 : -1) : noise(f, 3) < .78 ? away : -away;
        for (let k = 0; k < 8; k++) branches.push({
            at, fan, side,
            long: (fan ? .5 : .55) + noise(f, 4) * (fan ? .2 : .55) + noise(f * 9 + k, 5) * .2,
            reach: fan ? (f / fans) ** 1.1 * .48 : .1 + noise(f, 6) * .42,
            late: noise(f * 9 + k, 7) * .35,
            part: [0, 1, 2].map((l) => (k >> (2 - l) & 1 ? 1 : -1) / 1.7 ** l * (.6 + .8 * noise(f * 8 + (k >> (2 - l)), l + 9))),
        });
    }
    return branches;
}

/**
 * The timeline: one amber line runs down the page as it scrolls, past every entry, while
 * branches fork off and fade. One set of characters makes the picture beside each entry,
 * flies on to make the next, and ends as the logo.
 *
 * `road` is the whole section, `lines` and `chars` the two canvases of the sticky screen in it.
 * `items` are the entries, the last being today, and `pictures` their drawings.
 * `onReach` hears how many entries the line has reached. Returns a function that stops everything.
 */
export function startCareer({ road, lines, chars, items, pictures, onReach }) {
    const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = lines.getContext('2d'), pen = chars.getContext('2d'), mark = new Path2D(AF_PATH);
    const listeners = new AbortController(), { signal } = listeners;
    const LAST = items.length - 1;

    let W = 0, H = 0, dpr = 1, phone = false, branches = [], xs = [], ys = [], turns = [];
    let head = 0, aim = 0, bloom = 0, reached = -1, mouse = null, seen = false, raf = 0, last = 0, stale = true;
    let size = 0, cell = 0, slots = [], shapes = [], parts = [], ink, amber, stop = 0, way = 0, drawn = '';

    // ---- the line and its branches, in pixels from the top left of the section

    const yAt = (at) => { const i = Math.min(LAST - 1, Math.floor(at)); return ys[i] + (ys[i + 1] - ys[i]) * (at - i); };
    function xAt(y) {
        if (y < ys[0]) return W / 2 + (xs[0] - W / 2) * ease(y / ys[0]);
        let i = 0;
        while (i < LAST - 1 && y >= ys[i + 1]) i++;
        if (phone) return xs[i] + (xs[i + 1] - xs[i]) * ease((y - turns[i][0]) / (turns[i][1] - turns[i][0]));
        const t = clamp((y - ys[i]) / (ys[i + 1] - ys[i])), sway = Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI);
        return xs[i] + (xs[i + 1] - xs[i]) * ease(t) + sway * W * .045 * (i % 2 ? 1 : -1);
    }
    function branchAt(b, d, y0, x0) {
        const y = y0 + d * b.long * H, m = ease(d * 1.25);
        let x = xAt(Math.min(y, ys[LAST])) * (1 - m) + (x0 + b.side * b.reach * W) * m;
        for (let l = 0; l < 3; l++) x += b.part[l] * W * (phone ? .075 : .05) * ease((d - .12 - l * .13) / .5);
        return [x, y];
    }
    const dot = (x, y, r, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

    function drawLines(off) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.translate(0, -off);
        ctx.lineJoin = 'round';

        // Branches, grouped by how faded they are so that each group is one stroke.
        const fades = Array.from({ length: FADES }, () => new Path2D()), step = STEPS / FADES;
        let nearest = 18, picked = null;
        for (const b of branches) {
            if (b.y0 > head || b.y0 > off + H || b.y0 + b.long * H < off) continue;
            const grown = b.fan ? ease((bloom - b.late) / .65) : clamp((head - b.y0) * 1.7 / (b.long * H));
            if (!grown) continue;
            const { points } = b;
            for (let i = 0; i < FADES && i * step < grown * STEPS; i++) {
                const from = i * step, to = Math.min((i + 1) * step, grown * STEPS), done = to === (i + 1) * step;
                if (points[from * 2 + 1] > off + H) break;
                if (points[Math.ceil(to) * 2 + 1] < off) continue;
                if (done && b.pieces[i]) { fades[i].addPath(b.pieces[i]); continue; }
                const piece = done ? (b.pieces[i] = new Path2D()) : fades[i];
                piece.moveTo(points[from * 2], points[from * 2 + 1]);
                for (let j = from + 1; j <= to; j++) piece.lineTo(points[j * 2], points[j * 2 + 1]);
                if (done) { fades[i].addPath(piece); continue; }
                const j = Math.floor(to), t = to - j; // the growing tip
                piece.lineTo(points[j * 2] + (points[j * 2 + 2] - points[j * 2]) * t, points[j * 2 + 1] + (points[j * 2 + 3] - points[j * 2 + 1]) * t);
            }
            if (mouse && grown === 1) for (let j = 7; j < STEPS - 4; j++) {
                const gap = Math.hypot(points[j * 2] - mouse[0], (points[j * 2 + 1] - off - mouse[1]) * .6);
                if (gap < nearest) { nearest = gap; picked = points; }
            }
        }
        ctx.strokeStyle = INK; ctx.lineWidth = .8;
        fades.forEach((path, i) => { ctx.globalAlpha = .4 * (1 - i / FADES) ** 1.25; ctx.stroke(path); });
        ctx.globalAlpha = 1;
        if (picked) { // the one under the pointer
            ctx.lineWidth = 1.4; ctx.beginPath();
            for (let j = 0; j <= STEPS; j++) ctx.lineTo(picked[j * 2], picked[j * 2 + 1]);
            ctx.stroke(); dot(picked[STEPS * 2], picked[STEPS * 2 + 1], 3, INK);
        }

        // Clear a little room for the picture.
        [[stop, 1 - way], [stop + 1, way]].forEach(([i, alpha]) => {
            if (!i || !alpha) return;
            const { x, y } = slots[i], g = ctx.createRadialGradient(x, y, size * .45, x, y, size * .85);
            g.addColorStop(0, PAPER); g.addColorStop(1, `${PAPER}00`);
            ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(x - size, y - size, size * 2, size * 2); ctx.globalAlpha = 1;
        });

        const from = Math.max(0, off - 20), to = Math.min(head, off + H + 20);
        if (to > from) {
            ctx.strokeStyle = SIGNAL; ctx.lineWidth = phone ? 2.5 : 3; ctx.beginPath();
            for (let y = from; y < to; y += 6) ctx.lineTo(xAt(y), y);
            ctx.lineTo(xAt(to), to); ctx.stroke();
        }
        ys.forEach((y, i) => { if (y <= head) { dot(xs[i], y, 7, PAPER); dot(xs[i], y, 5, i === LAST ? SIGNAL : INK); } });
        if (head < ys[LAST]) dot(xAt(head), head, 5, SIGNAL);

        // It sets off from the logo.
        ctx.save(); ctx.translate(W / 2 - 22, 30); ctx.scale(.22, .22); ctx.translate(-10, 0);
        ctx.fillStyle = PAPER; ctx.fillRect(-60, -160, 320, 380);
        ctx.fillStyle = INK; ctx.fill(mark, 'evenodd'); ctx.restore();
    }

    // ---- the pictures

    function sheet(colour) {
        const s = document.createElement('canvas'), q = Math.ceil(cell * 1.6 * dpr); s.width = q * LETTERS.length; s.height = q;
        const c = s.getContext('2d'); c.font = `${cell * 1.32 * dpr}px "IBM Plex Mono", monospace`;
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = colour;
        [...LETTERS].forEach((g, i) => c.fillText(g, (i + .5) * q, q / 2));
        return s;
    }

    function buildPictures() {
        size = phone ? 150 : clamp(W * .2, 170, 270);
        const columns = Math.round(size / (phone ? 5.6 : 6.6)); cell = size / columns;
        // Across the line from the words when there is room, above them on a phone.
        slots = [{ x: W / 2, y: 44 }, ...ys.map((y, i) => (phone
            ? { x: i % 2 ? 16 + size / 2 : W * .3 + size / 2, y: y - 42 - size / 2 }
            : { x: W * (i % 2 ? .75 : .25), y: y + 62 }))];
        const read = pictures.map((name) => readPicture(name, columns)), count = Math.max(...read.map((r) => r.length));
        const start = read[LAST].map((c) => ({ ...c, x: c.x * .15, y: c.y * .15, alpha: 0 })); // hidden in the small logo
        shapes = [start, ...read].map((cells, n) => {
            const all = cells.map((c) => ({ alpha: 1, ...c }));
            while (all.length < count) all.push({ ...cells[Math.floor(noise(all.length, n) * cells.length)], alpha: 0 }); // spares wait unseen
            // Neighbours stay roughly together on the way to the next picture.
            return all.map((c, i) => [c.x * .8 + c.y * .5 + noise(i, n + 9) * .35, c]).sort((a, b) => a[0] - b[0])
                .map(([, c]) => ({ ...c, x: slots[n].x + c.x * size, y: slots[n].y + c.y * size }));
        });
        ink = sheet('#000'); amber = sheet('#A8651F');
        if (parts.length !== count) parts = Array.from({ length: count }, (_, i) => (
            { x: W / 2, y: 44, vx: 0, vy: 0, late: noise(i, 73) * .35, bend: (noise(i, 74) - .5) * .5 }));
        drawn = '';
    }

    function drawPictures(now, off) {
        const from = shapes[stop], to = shapes[stop + 1], q = cell * 1.6, tick = Math.floor(now / 70);
        let speed = 0;
        for (let k = 0; k < parts.length; k++) {
            const p = parts[k], a = from[k], b = to[k], m = p.m = REDUCED ? +(way > .5) : ease((way - p.late) / .65);
            const arc = Math.sin(m * Math.PI) * p.bend, dx = b.x - a.x, dy = b.y - a.y, tx = a.x + dx * m - dy * arc, ty = a.y + dy * m + dx * arc;
            if (REDUCED || Math.abs(ty - p.y) > H * 1.5) { p.x = tx; p.y = ty; p.vx = p.vy = 0; continue; }
            if (mouse) {
                const mx = p.x - mouse[0], my = p.y - mouse[1] - off, d = Math.hypot(mx, my) || 1;
                if (d < 48) { const f = (1 - d / 48) * 3 / d; p.vx += mx * f; p.vy += my * f; }
            }
            p.vx = (p.vx + (tx - p.x) * .06) * .74; p.vy = (p.vy + (ty - p.y) * .06) * .74;
            p.x += p.vx; p.y += p.vy;
            speed = Math.max(speed, Math.abs(p.vx) + Math.abs(p.vy));
        }
        // Nothing has moved since the last drawing: leave it, and let the device rest.
        const key = `${off}/${stop}/${way}/${way > 0 && way < 1 ? tick : tick >> 4}`;
        if (key === drawn && speed < .03) return;
        drawn = key;

        pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H); pen.translate(0, -off);
        let level = 1;
        for (let k = 0; k < parts.length; k++) {
            const p = parts[k], a = from[k], b = to[k], { m } = p, alpha = a.alpha + (b.alpha - a.alpha) * m;
            if (alpha < .02 || p.y < off - q || p.y > off + H + q) continue;
            const near = m < .5 ? a : b;
            const glyph = m > .04 && m < .96 ? Math.floor(noise(k, tick) * LETTERS.length) // changing
                : !REDUCED && noise(k, tick >> 4) > .985 ? 1 + Math.floor(noise(k, tick >> 4) * 1e4) % 8 : near.glyph; // a few flicker
            const glyphs = near.amber ? amber : ink, w = glyphs.height;
            if (alpha !== level) pen.globalAlpha = level = alpha;
            pen.drawImage(glyphs, glyph * w, 0, w, w, p.x - q / 2, p.y - q / 2, q, q);
        }
        pen.globalAlpha = 1;
    }

    // ---- keeping up with the page

    function measure() {
        W = lines.clientWidth; H = lines.clientHeight;
        if (!W || !H) return;
        phone = W < 768; dpr = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2);
        [lines, chars].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
        const top = road.getBoundingClientRect().top;
        ys = items.map((el) => el.getBoundingClientRect().top - top + 26);
        xs = items.map((_, i) => W * (phone ? (i % 2 ? .87 : .13) : i === LAST ? .5 : i % 2 ? .56 : .44));
        buildPictures();
        // On a phone the line changes sides below one entry's words and above the next one's picture.
        turns = items.slice(0, LAST).map((el, i) => [el.firstElementChild.getBoundingClientRect().bottom - top + 4, ys[i + 1] - size - 50]);
        branches = makeBranches(LAST, phone ? 60 : 84);
        for (const b of branches) {
            b.y0 = yAt(b.at); b.pieces = [];
            const x0 = xAt(b.y0); b.points = new Float32Array((STEPS + 2) * 2);
            for (let j = 0; j <= STEPS + 1; j++) b.points.set(branchAt(b, Math.min(1, j / STEPS), b.y0, x0), j * 2);
        }
        follow();
    }

    function follow() {
        if (!ys.length) return;
        const down = NAV + H * .68 - road.getBoundingClientRect().top, eye = down + H * .12;
        aim = clamp(down, 0, ys[LAST]);
        // A picture breaks up while it is still well in view, and the next is ready as its entry comes up.
        const marks = [ys[0] - H * .5, ...ys];
        const leave = phone ? .3 : .5;
        stop = 0;
        while (stop < LAST && eye >= marks[stop + 1]) stop++;
        way = clamp(((eye - marks[stop]) / (marks[stop + 1] - marks[stop]) - leave) / (1 - leave));
        const now = ys.filter((y) => y < aim + 4).length;
        if (now !== reached) { reached = now; onReach(now); }
        stale = true;
    }

    function frame(now) {
        raf = seen ? requestAnimationFrame(frame) : 0;
        const dt = Math.min(50, now - last); last = now;
        if (!ys.length) return;
        const off = lines.getBoundingClientRect().top - road.getBoundingClientRect().top; // what is at the top of the screen
        if (head !== aim) {
            head = REDUCED || Math.abs(aim - head) < .5 ? aim : head + (aim - head) * (1 - Math.exp(-dt / 110));
            stale = true;
        }
        const open = head >= ys[LAST] ? 1 : 0;
        if (bloom !== open) {
            bloom = REDUCED ? open : clamp(bloom + (open ? dt / BLOOM_MS : -dt / 500));
            stale = true;
        }
        if (stale) { stale = false; drawLines(off); }
        drawPictures(now, off);
    }

    addEventListener('scroll', follow, { signal, passive: true });
    road.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const b = lines.getBoundingClientRect(); mouse = [e.clientX - b.left, e.clientY - b.top]; stale = true;
    }, { signal });
    road.addEventListener('pointerleave', () => { mouse = null; stale = true; }, { signal });
    const sized = new ResizeObserver(measure);
    sized.observe(road); sized.observe(lines);
    const watched = new IntersectionObserver(([entry]) => {
        seen = entry.isIntersecting;
        if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    });
    watched.observe(road);
    document.fonts.load('600 20px "IBM Plex Mono"').then(() => { if (!signal.aborted) measure(); }, () => {});

    return () => { listeners.abort(); sized.disconnect(); watched.disconnect(); cancelAnimationFrame(raf); raf = 0; seen = false; };
}
