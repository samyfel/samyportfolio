import { AF_CORNER, AF_PATH } from './afMark';
import { INK, PAPER, RAMP, SCRAMBLE, SIGNAL, clamp, drawChars, makeField, noise } from './asciiField';

// Stages of the way in, from 0 to 1: the logo is open onto the photo at OPEN, and we are through it at THROUGH.
const OPEN = .1, THROUGH = .74;
const WAY_IN = [[600, OPEN], [2800, THROUGH], [1100, 1]]; // how many ms each stage takes, and where it ends
const REVEALED = .07; // the button comes up once this much of the photo is showing,
const PATIENCE = 7000; // or after this long, so nobody gets stuck

const smooth = (t) => t * t * (3 - 2 * t);
function progress(ms) {
    let from = 0;
    for (const [length, to] of WAY_IN) {
        if (ms < length) return from + (to - from) * smooth(ms / length);
        ms -= length; from = to;
    }
    return 1;
}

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
 * develops it, clicking scatters the characters. The page is locked until the visitor
 * presses the button, which flies them through the logo.
 *
 * `hero` is the screen everything sits in. `photosFor(isWide)` returns the photos to
 * rotate through, each with a `src`; `onPhoto` hears which one is showing. `onStage`
 * hears 'ready' when the button should show, 'leaving' when it is pressed and 'through'
 * at the end. With `intoWhite` the photo stays around the logo and the way in ends on
 * paper; without it the logo opens onto the photo. Returns `{ enter, stop }`.
 */
export function startHero({ hero, canvas, photo, nameEl, end, photosFor, onPhoto, onStage, intoWhite = false }) {
    const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d'), mark = new Path2D(AF_PATH);
    const listeners = new AbortController(), { signal } = listeners;

    let f, base, ink, amber, scramble, n = 0, v, hold, free, loose, x, y, vx, vy, tone = null;
    let index = Math.floor(Math.random() * 20), job = 0, raf = 0, shown = false, dirty = true, wave = null, last = 0, lastInput = -1e9, mode = '';
    let stage = 'locked', entered = 0, at = 0; // `at` is how far in we are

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
        if (go >= 1) { if (intoWhite) { ctx.fillStyle = PAPER; ctx.fillRect(0, 0, f.W, f.H); } return; }
        if (REDUCED) {
            if (intoWhite) { drawAround(1, 1, f.mark.x, f.mark.y); ctx.fillStyle = PAPER; }
            ctx.globalAlpha = intoWhite ? go : 1 - go;
            if (intoWhite) ctx.fillRect(0, 0, f.W, f.H); else ctx.drawImage(base, 0, 0);
            ctx.globalAlpha = 1;
            return;
        }
        // Equal scrolling multiplies the size equally, until the solid corner is wider than the screen.
        const { u, x: mx, y: my } = f.mark, full = Math.hypot(f.W, f.H) / (28 * u), s = Math.exp(Math.log(full) * go ** 1.2);
        const ax = mx + AF_CORNER[0] * u, ay = my + AF_CORNER[1] * u, k = Math.min(1, go * 2.2);
        const tx = ax + (f.W / 2 - ax) * k - ax * s, ty = ay + (f.H / 2 - ay) * k - ay * s;
        if (intoWhite) { drawAround(s, 1, mx * s + tx, my * s + ty); return; }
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
    function drawAround(s, alpha, tx, ty) { // the photo with the blank logo in front, which comes closer faster
        const k = s ** .3;
        ctx.globalAlpha = alpha;
        ctx.drawImage(photo, (f.W - f.W * k) / 2, (f.H - f.H * k) / 2, f.W * k, f.H * k);
        ctx.setTransform(f.mark.u * s, 0, 0, f.mark.u * s, tx, ty); ctx.fillStyle = PAPER; ctx.fill(mark, 'evenodd');
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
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
        if (stage === 'through' && !dirty) return; // the last picture stays
        if (stage === 'leaving') at = progress(now - entered);
        nameEl.style.opacity = clamp(1 - at / OPEN);
        end.style.opacity = clamp((at - .77) / .2);
        if (at === 1 && stage === 'leaving') { unlock(); setStage('through'); }

        if (at > OPEN) {
            if (mode !== 'zoom') { v.fill(0); loose.fill(0); wave = null; shown = false; }
            drawZoom(clamp((at - OPEN) / (THROUGH - OPEN)));
            mode = 'zoom'; dirty = false;
            return;
        }
        mode = 'field';
        const leaving = stage === 'leaving', active = drawField(now, dt, leaving && !intoWhite);
        if (leaving && intoWhite) drawAround(1, at / OPEN, f.mark.x, f.mark.y);
        else if (leaving) punch(f.mark.u, f.mark.x, f.mark.y, at / OPEN);
        if (stage === 'locked' && ((active > n * REVEALED && lastInput > 0) || now - born > PATIENCE)) setStage('ready');
        if (active) shown = true;
        else if (shown && !leaving) { shown = false; index++; setPhoto(); } // all faded: line up the next photo
    }

    const born = performance.now();
    const setStage = (next) => { stage = next; onStage(next); };
    const root = document.documentElement;
    const lock = () => { root.style.overflow = 'hidden'; hero.style.touchAction = canvas.style.touchAction = 'none'; };
    const unlock = () => { root.style.overflow = ''; hero.style.touchAction = canvas.style.touchAction = ''; };
    const held = () => stage === 'locked' || stage === 'ready';
    function enter() {
        if (!held()) return;
        entered = performance.now();
        setStage('leaving');
    }
    lock();
    // Trying to scroll brings the button up, and a jump further down the page (the menu's `contact`) opens the lock.
    addEventListener('wheel', e => {
        if (!held() || e.ctrlKey || !hero.contains(e.target)) return;
        e.preventDefault();
        if (stage === 'locked') setStage('ready');
    }, { passive: false, signal });
    addEventListener('keydown', e => {
        if (!held() || !['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) || e.target.closest('input, button, a, [role="dialog"]')) return;
        e.preventDefault();
        if (stage === 'locked') setStage('ready');
    }, { signal });
    addEventListener('scroll', () => {
        if (stage !== 'through' && scrollY > hero.clientHeight / 2) { at = 1; end.style.opacity = 1; dirty = true; mode = ''; unlock(); setStage('through'); }
    }, { passive: true, signal });

    let px = null, py = null, pt = 0;
    function move(e) {
        if (!f || !held()) return;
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

    hero.addEventListener('touchmove', e => {
        if (!held() || e.touches.length > 1) return;
        if (e.cancelable) e.preventDefault(); // the finger draws; the page stays where it is
        move(e.touches[0]);
    }, { passive: false, signal });
    ['touchend', 'touchcancel'].forEach(type => hero.addEventListener(type, () => { px = py = null; }, { passive: true, signal }));

    hero.addEventListener('click', e => {
        if (!tone || !held() || e.target.closest('a, button')) return;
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

    const stop = () => {
        listeners.abort();
        unlock();
        observer.disconnect();
        clearTimeout(timer);
        cancelAnimationFrame(raf);
        job++;
    };
    return { enter, stop };
}
