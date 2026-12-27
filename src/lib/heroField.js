import { AF_CORNER, AF_PATH } from './afMark';
import { INK, PAPER, RAMP, SCRAMBLE, SIGNAL, clamp, drawChars, makeField, noise } from './asciiField';

const THROUGH = .74; // scroll stages: nothing until START, the logo is open onto the photo at OPEN, and we are through it here
const HOLD_MS = 200; // a finger that rests this long before moving means to draw

const loadImage = (src) => new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = no;
    img.src = src;
});

function cover(ctx, img, W, H) {
    const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

/**
 * The landing page animation. A photo sits behind a field of characters: moving
 * develops it, clicking scatters the characters, scrolling flies through the logo.
 *
 * `track` is the tall scrolling element, `hero` the sticky screen inside it.
 * `photosFor(isWide)` returns the photos to rotate through, each with a `src`;
 * `onPhoto` hears which one is showing. Returns a function that stops everything.
 */
export function startHero({ track, hero, canvas, photo, nameEl, end, photosFor, onPhoto }) {
    const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d'), mark = new Path2D(AF_PATH);
    const TOUCH = matchMedia('(pointer: coarse)').matches;
    const START = TOUCH ? .06 : .015, OPEN = TOUCH ? .13 : .07; // fingers slip, so they get more slack
    const listeners = new AbortController(), { signal } = listeners;

    let f, base, ink, amber, scramble, n = 0, v, hold, free, loose, x, y, vx, vy, tone = null;
    let index = Math.floor(Math.random() * 20), job = 0, raf = 0, shown = false, dirty = true, wave = null, last = 0, lastInput = -1e9, scrollP = 0, mode = '';

    function sheet(chars, colour) {
        const s = document.createElement('canvas'); s.width = f.cw * 2 * chars.length; s.height = f.ch * 2;
        const c = s.getContext('2d'); c.font = f.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = colour;
        [...chars].forEach((g, i) => c.fillText(g, (i * 2 + 1) * f.cw, f.ch));
        return s;
    }
    const stamp = (s, g, px, py) => ctx.drawImage(s, g * f.cw * 2, 0, f.cw * 2, f.ch * 2, px - f.cw | 0, py - f.ch | 0, f.cw * 2, f.ch * 2);

    async function setPhoto() {
        const mine = ++job, set = photosFor(f.W > f.H), next = set[index % set.length];
        const img = await loadImage(next.src).catch(() => null);
        if (mine !== job || !img) return; // keep the previous photo if this one won't load
        onPhoto(next);
        photo.width = f.W; photo.height = f.H; cover(photo.getContext('2d'), img, f.W, f.H);
        const s = document.createElement('canvas'); s.width = f.cols; s.height = f.rows;
        const sc = s.getContext('2d', { willReadFrequently: true });
        sc.drawImage(photo, 0, 0, f.W, f.H, 0, 0, f.W / f.cw, f.H / f.ch);
        const px = sc.getImageData(0, 0, f.cols, f.rows).data;
        tone = Array.from({ length: n }, (_, i) => {
            const [r, g, b] = px.subarray(i * 4, i * 4 + 3), l = (r * .3 + g * .59 + b * .11) / 255;
            return [RAMP[Math.min(9, 1 + Math.floor((1 - l) * 9))], `rgb(${r * .7 | 0},${g * .7 | 0},${b * .7 | 0})`];
        });
        dirty = true;
    }

    function build() {
        f = makeField(hero, canvas, 11000); n = f.cols * f.rows;
        ink = sheet(RAMP, INK); amber = sheet(RAMP, SIGNAL); scramble = sheet(SCRAMBLE, SIGNAL);
        base = document.createElement('canvas'); base.width = f.W; base.height = f.H;
        const b = base.getContext('2d'); b.fillStyle = PAPER; b.fillRect(0, 0, f.W, f.H); drawChars(b, f);
        [v, x, y, vx, vy] = Array.from({ length: 5 }, () => new Float32Array(n));
        hold = new Float64Array(n); free = new Float64Array(n); loose = new Uint8Array(n);
        tone = null; wave = null; shown = false; dirty = true; mode = '';
        setPhoto();
    }

    const homeX = i => (i % f.cols + .5) * f.cw, homeY = i => (Math.floor(i / f.cols) + .5) * f.ch;

    function develop(cx, cy, radius, amount, now) {
        if (!tone) return;
        cx *= f.dpr; cy *= f.dpr; radius *= f.dpr;
        for (let r = Math.max(0, Math.floor((cy - radius) / f.ch)); r <= Math.min(f.rows - 1, (cy + radius) / f.ch); r++)
            for (let c = Math.max(0, Math.floor((cx - radius) / f.cw)); c <= Math.min(f.cols - 1, (cx + radius) / f.cw); c++) {
                const k = noise(r, c), d = Math.hypot((c + .5) * f.cw - cx, (r + .5) * f.ch - cy) / radius + (k - .5) * .4, i = r * f.cols + c;
                if (d < 1) { v[i] = Math.min(1, v[i] + (1 - d) * amount); hold[i] = Math.max(hold[i], now + 900 + k * 1300); }
            }
    }

    // Knock characters loose; they glide for a while, then head home.
    function push(cx, cy, radius, dx, dy, burst, now) {
        if (REDUCED) return;
        cx *= f.dpr; cy *= f.dpr; radius *= f.dpr;
        for (let i = 0; i < n; i++) {
            if (!f.char[i]) continue;
            const px = loose[i] ? x[i] : homeX(i), py = loose[i] ? y[i] : homeY(i), ax = px - cx, ay = py - cy, d = Math.hypot(ax, ay);
            if (d > radius) continue;
            const k = burst > 500 ? 1 - .45 * d / radius : (1 - d / radius) ** 1.3, spin = .5 + Math.random(), inv = 1 / (d || 1);
            if (!loose[i]) { loose[i] = 1; x[i] = px; y[i] = py; vx[i] = vy[i] = 0; }
            vx[i] += (dx + ax * inv * burst) * k * spin * f.dpr; vy[i] += (dy + ay * inv * burst) * k * spin * f.dpr;
            free[i] = now + (burst > 500 ? 1900 + Math.random() * 1500 : 200 + Math.random() * 700);
        }
    }

    function drawField(now, dt, settle) {
        if (!REDUCED && !wave && !settle && now - lastInput > 5500 && now % 15000 < 9500) { // a slow hand shows how it works
            const t = now / 1000;
            develop(f.W / f.dpr * (.5 + .36 * Math.sin(t * .55)), f.H / f.dpr * (.45 + .27 * Math.sin(t * .83 + 1)), 120, dt * 5, now);
        }
        if (wave) {
            const reach = REDUCED ? 1e9 : (now - wave.t) * 1.7 * f.dpr;
            for (let i = 0; i < n; i++) if (Math.hypot(homeX(i) - wave.x, homeY(i) - wave.y) < reach) {
                v[i] = Math.min(1, v[i] + dt * 3); hold[i] = wave.t + 3600 + noise(i, 3) * 1700;
            }
            if (settle || now - wave.t > 3400) wave = null;
        }

        let active = 0;
        ctx.drawImage(base, 0, 0);
        ctx.font = f.font; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
        for (let r = 0, i = 0; r < f.rows; r++) {
            let run = -1;
            const top = r * f.ch;
            const flush = c => { if (run >= 0) { const l = run * f.cw, w = (c - run) * f.cw; ctx.drawImage(photo, l, top, w, f.ch, l, top, w, f.ch); run = -1; } };
            for (let c = 0; c < f.cols; c++, i++) {
                if (v[i] > 0 && (settle || now > hold[i])) v[i] = Math.max(0, v[i] - dt * (settle ? 4 : .5));
                const k = v[i];
                if (k <= 0 && !loose[i]) { flush(c); continue; }
                active++;
                if (f.letter[i] || f.hole[i]) { flush(c); continue; }
                if (k >= .9) { if (run < 0) run = c; continue; }
                flush(c);
                const l = c * f.cw, mx = l + f.cw / 2, my = top + f.ch / 2;
                if (k < .04 && !loose[i]) continue;
                ctx.fillStyle = PAPER; ctx.fillRect(l, top, f.cw, f.ch);
                if (k > .55) { ctx.globalAlpha = Math.min(1, (k - .55) / .35); ctx.drawImage(photo, l, top, f.cw, f.ch, l, top, f.cw, f.ch); ctx.globalAlpha = 1; }
                if (loose[i] || k < .04 || k > .8) continue;
                if (k < .34) stamp(scramble, Math.floor(noise(i, now / 70 | 0) * SCRAMBLE.length), mx, my);
                else { ctx.fillStyle = tone[i][1]; ctx.fillText(tone[i][0], mx, my); }
            }
            flush(f.cols);
        }

        // The logo itself, crisp over whatever has developed behind it.
        ctx.setTransform(f.mark.u, 0, 0, f.mark.u, f.mark.x, f.mark.y); ctx.fillStyle = PAPER; ctx.fill(mark, 'evenodd'); ctx.setTransform(1, 0, 0, 1, 0, 0);

        for (let i = 0; i < n; i++) if (loose[i]) {
            const dx = homeX(i) - x[i], dy = homeY(i) - y[i], off = Math.abs(dx) + Math.abs(dy);
            const pull = settle ? 1 : clamp((now - free[i]) / 1300), spring = (settle ? 160 : 36) * pull * pull, drag = Math.exp(-(1.1 + (settle ? 22 : 9) * pull) * dt);
            if (pull > .3 && off < .8 * f.dpr) { loose[i] = 0; continue; }
            vx[i] = (vx[i] + dx * spring * dt) * drag; vy[i] = (vy[i] + dy * spring * dt) * drag;
            x[i] += vx[i] * dt; y[i] += vy[i] * dt;
            if (x[i] > -20 && x[i] < f.W + 20 && y[i] > -20 && y[i] < f.H + 20) stamp(off > 6 * f.dpr ? amber : ink, f.char[i], x[i], y[i]);
        }
        return active;
    }

    function drawZoom(go) {
        ctx.clearRect(0, 0, f.W, f.H);
        if (go >= 1) return;
        if (REDUCED) { ctx.globalAlpha = 1 - go; ctx.drawImage(base, 0, 0); ctx.globalAlpha = 1; return; }
        // Equal scrolling multiplies the size equally, until the solid corner is wider than the screen.
        const { u, x: mx, y: my } = f.mark, full = Math.hypot(f.W, f.H) / (28 * u), s = Math.exp(Math.log(full) * go ** 1.2);
        const ax = mx + AF_CORNER[0] * u, ay = my + AF_CORNER[1] * u, k = Math.min(1, go * 2.2);
        const tx = ax + (f.W / 2 - ax) * k - ax * s, ty = ay + (f.H / 2 - ay) * k - ay * s;
        ctx.fillStyle = PAPER; ctx.fillRect(0, 0, f.W, f.H);
        if (s < 1.6) ctx.drawImage(base, tx, ty, f.W * s, f.H * s);
        else { // closer in, redraw only the characters on screen so they stay sharp
            ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${f.cw / .6 * s}px "IBM Plex Mono", monospace`;
            const c0 = Math.max(0, Math.floor(-tx / s / f.cw)), c1 = Math.min(f.cols - 1, Math.ceil((f.W - tx) / s / f.cw));
            const r0 = Math.max(0, Math.floor(-ty / s / f.ch)), r1 = Math.min(f.rows - 1, Math.ceil((f.H - ty) / s / f.ch));
            for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
                const g = f.char[r * f.cols + c]; if (g) ctx.fillText(RAMP[g], (c + .5) * f.cw * s + tx, (r + .5) * f.ch * s + ty);
            }
        }
        punch(u * s, mx * s + tx, my * s + ty, 1);
    }
    function punch(u, tx, ty, alpha) { // cut the logo out of the page, so the photo behind shows through
        ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = alpha; ctx.fillStyle = '#000';
        ctx.setTransform(u, 0, 0, u, tx, ty); ctx.fill(mark, 'evenodd');
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    function frame(now) {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(.034, (now - last) / 1000); last = now;
        if (!f) return;
        const b = track.getBoundingClientRect();
        if (b.bottom < 0) return;
        const p = clamp(-b.top / (b.height - hero.clientHeight));
        scrollP += (p - scrollP) * (1 - Math.exp(-14 * dt));
        if (Math.abs(p - scrollP) < .0004) scrollP = p;
        nameEl.style.opacity = clamp(1 - (scrollP - START) / .085);
        end.style.opacity = clamp((scrollP - .77) / .11);

        if (scrollP > OPEN) {
            if (mode !== 'zoom') { v.fill(0); loose.fill(0); wave = null; shown = false; }
            const key = 'zoom' + scrollP;
            if (mode !== 'zoom' || key !== drawZoom.key || dirty) drawZoom(clamp((scrollP - OPEN) / (THROUGH - OPEN)));
            drawZoom.key = key; mode = 'zoom'; dirty = false;
            return;
        }
        mode = 'field';
        const active = drawField(now, dt, scrollP > START);
        if (scrollP > START) punch(f.mark.u, f.mark.x, f.mark.y, (scrollP - START) / (OPEN - START));
        if (active) shown = true;
        else if (shown && scrollP <= START) { shown = false; index++; setPhoto(); } // all faded: line up the next photo
    }

    let px = null, py = null, pt = 0;
    function move(e) {
        if (!f || scrollP > START) return;
        const b = hero.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top, now = performance.now();
        lastInput = now;
        if (px === null) develop(mx, my, 105, .3, now);
        else {
            const steps = Math.min(12, Math.max(1, Math.ceil(Math.hypot(mx - px, my - py) / 35)));
            for (let i = 1; i <= steps; i++) develop(px + (mx - px) * i / steps, py + (my - py) * i / steps, 105, .3, now);
            const s = 1000 / Math.max(8, now - pt), lim = q => clamp(q, -1500, 1500);
            push(mx, my, 80, lim((mx - px) * s) * .22, lim((my - py) * s) * .22, 25, now);
        }
        px = mx; py = my; pt = now;
    }
    hero.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') move(e); }, { signal });
    hero.addEventListener('pointerleave', () => { px = py = null; }, { signal });

    // A finger either draws or scrolls, never both. A quick swipe up or down scrolls. Moving
    // sideways, or resting a moment first, draws and holds the page still.
    let touch = null;
    hero.addEventListener('touchstart', e => {
        if (e.touches.length > 1) { touch = null; return; }
        const { clientX: x0, clientY: y0 } = e.touches[0];
        touch = { x0, y0, t: e.timeStamp, draws: null };
        clearTimeout(settling);
    }, { passive: true, signal });
    hero.addEventListener('touchmove', e => {
        if (!touch || e.touches.length > 1) return;
        const { clientX, clientY } = e.touches[0], dx = Math.abs(clientX - touch.x0), dy = Math.abs(clientY - touch.y0);
        if (touch.draws === null) {
            if (dx + dy < 3) return;
            touch.draws = e.cancelable && scrollP <= START && (e.timeStamp - touch.t > HOLD_MS || dy < dx * 1.5);
        }
        if (!touch.draws) return;
        if (e.cancelable) e.preventDefault();
        move(e.touches[0]);
    }, { passive: false, signal });
    const lift = () => { px = py = null; touch = null; settle(); };
    ['touchend', 'touchcancel'].forEach(type => hero.addEventListener(type, lift, { passive: true, signal }));

    // A scroll too short to have meant it goes back to the start.
    let settling;
    function settle() {
        clearTimeout(settling);
        if (!TOUCH) return;
        settling = setTimeout(() => {
            const b = track.getBoundingClientRect(), p = -b.top / (b.height - hero.clientHeight);
            if (!touch && p > 0 && p < OPEN) scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
        }, 160);
    }
    addEventListener('scroll', settle, { passive: true, signal });

    hero.addEventListener('click', e => {
        if (!tone || scrollP > START || e.target.closest('a')) return;
        const b = hero.getBoundingClientRect(), cx = e.clientX - b.left, cy = e.clientY - b.top, now = performance.now();
        lastInput = now; wave = { x: cx * f.dpr, y: cy * f.dpr, t: now };
        push(cx, cy, Math.hypot(b.width, b.height), 0, 0, Math.max(1100, b.width * 1.5), now);
    }, { signal });

    // Build once the fonts are in; rebuild on real size changes, not when a phone's address bar slides.
    let width = 0, height = 0, timer;
    const sizeUp = () => {
        const b = hero.getBoundingClientRect();
        if (signal.aborted || (b.width === width && Math.abs(b.height - height) < 120)) return;
        width = b.width; height = b.height;
        build();
    };
    const observer = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(sizeUp, 120); });
    const fonts = Promise.all([document.fonts.load('12px "IBM Plex Mono"'), document.fonts.load('48px "IBM Plex Serif"')]).catch(() => {});
    Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]).then(() => {
        if (signal.aborted) return;
        sizeUp();
        observer.observe(hero);
        raf = requestAnimationFrame(frame);
    });

    return () => {
        listeners.abort();
        observer.disconnect();
        clearTimeout(timer);
        clearTimeout(settling);
        cancelAnimationFrame(raf);
        job++;
    };
}
