import { AF_PATH } from './afMark';
import { clamp, noise } from './asciiField';

// The small pictures beside the timeline. Each is drawn in a 100 x 100 square and then
// read back as characters. Red marks the part that shows in amber.
const RED = '#f00', BLACK = '#000';
const line = (c, points, width, colour = BLACK) => {
    c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); points.forEach((p) => c.lineTo(...p)); c.stroke();
};
const box = (c, x, y, w, h, colour = BLACK, r = 2) => {
    c.fillStyle = colour; c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
    c.fill();
};
const disc = (c, x, y, r, colour = BLACK) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

const DRAW = {
    logo(c) { c.save(); c.translate(3, 9); c.scale(.49, .49); c.translate(-14, -10); c.fill(new Path2D(AF_PATH), 'evenodd'); c.restore(); },
    return(c) { // coming back, twice the retention
        c.lineWidth = 11; c.lineCap = 'butt'; c.beginPath(); c.arc(50, 52, 37, -.95, 4.1); c.stroke();
        c.beginPath(); c.moveTo(19, 5); c.lineTo(45, 14); c.lineTo(24, 35); c.fill();
        c.fillStyle = RED; c.font = '600 40px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('2x', 50, 53);
    },
    chart(c) { // the price chart
        [[58, 76, 64, 90], [52, 70, 48, 78], [56, 66, 50, 74], [40, 62, 34, 70], [44, 54, 38, 60], [28, 50, 20, 56], [6, 34, 0, 42]].forEach(([a, b, lo, hi], i) => {
            const x = 3 + i * 14, col = i === 6 ? RED : BLACK; line(c, [[x + 5, Math.min(lo, a)], [x + 5, hi]], 2.2, col); box(c, x, a, 10, b - a, col, 1);
        });
        line(c, [[2, 97], [98, 97]], 3);
    },
    tree(c) { // the taxonomy
        line(c, [[50, 16], [50, 32], [16, 32], [16, 46]], 2.6); line(c, [[50, 32], [50, 46]], 2.6); line(c, [[50, 16], [50, 32], [84, 32], [84, 46]], 2.6, RED);
        [16, 50, 84].forEach((x, i) => [-9, 9].forEach((d, j) => line(c, [[x, 54], [x, 68], [x + d, 68], [x + d, 82]], 2.4, i === 2 && j ? RED : BLACK)));
        box(c, 34, 4, 32, 16); [16, 50, 84].forEach((x, i) => { box(c, x - 12, 42, 24, 15, i === 2 ? RED : BLACK); [-9, 9].forEach((d, j) => box(c, x + d - 7, 79, 14, 14, i === 2 && j ? RED : BLACK)); });
    },
    lens(c) { // looking for the right company
        c.lineWidth = 9; c.beginPath(); c.arc(41, 41, 33, 0, 7); c.stroke(); line(c, [[67, 67], [92, 92]], 14);
        [[28, 28], [44, 25], [25, 43], [57, 35], [32, 57], [57, 53]].forEach(([x, y]) => disc(c, x, y, 3.6)); disc(c, 42, 42, 7, RED);
    },
    chat(c) { // the chatbot
        box(c, 4, 10, 92, 62, BLACK, 15); c.beginPath(); c.moveTo(20, 66); c.lineTo(20, 95); c.lineTo(50, 66); c.fill();
        c.globalCompositeOperation = 'destination-out'; [27, 50, 73].forEach((x) => disc(c, x, 41, 9.5)); c.globalCompositeOperation = 'source-over'; [27, 50, 73].forEach((x) => disc(c, x, 41, 6.5, RED));
    },
    cap(c) {
        c.beginPath(); c.moveTo(50, 14); c.lineTo(99, 37); c.lineTo(50, 60); c.lineTo(1, 37); c.fill();
        c.beginPath(); c.moveTo(22, 52); c.lineTo(50, 65.5); c.lineTo(78, 52); c.lineTo(78, 73); c.quadraticCurveTo(50, 92, 22, 73); c.fill();
        c.globalCompositeOperation = 'destination-out'; line(c, [[50, 37], [90, 44]], 6); c.globalCompositeOperation = 'source-over';
        line(c, [[50, 37], [90, 44], [90, 70]], 2.8, RED); box(c, 86, 68, 8, 18, RED, 2);
    },
};

// From light to dark, then the letters that flash by while a picture changes.
const RAMP = '.:-=+*#%@';
export const LETTERS = `${RAMP}AMORFATI`;

/** The picture as characters: places from -0.5 to 0.5, `glyph` in LETTERS, and whether it is amber. */
export function readPicture(name, columns) {
    const S = 4, sheet = document.createElement('canvas'); sheet.width = sheet.height = columns * S;
    const c = sheet.getContext('2d', { willReadFrequently: true });
    c.scale(sheet.width / 100, sheet.width / 100); c.strokeStyle = c.fillStyle = BLACK;
    DRAW[name](c);
    const px = c.getImageData(0, 0, sheet.width, sheet.height).data, cells = [];
    for (let y = 0; y < columns; y++) for (let x = 0; x < columns; x++) {
        let ink = 0, red = 0;
        for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
            const k = ((y * S + j) * sheet.width + x * S + i) * 4;
            ink += px[k + 3]; red += px[k] * px[k + 3] / 255;
        }
        const cover = ink / (S * S * 255);
        if (cover > .3) cells.push({
            x: (x + .5) / columns - .5, y: (y + .5) / columns - .5,
            glyph: clamp(Math.round(cover * 8 - noise(x, y) * 2.6), 1, 8), amber: red > ink * .5,
        });
    }
    return cells;
}
