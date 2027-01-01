// A coin rubbing in metal leaf on black paper: where you rub, the raised parts of the coin below take the colour.
// RUBBING.sheet(canvas) gives a sheet of paper: lay a coin under it, then rub.

const RUBBING = (function () {
    const SIZE = 840, COIN = 690; // the sheet, and how wide the coin lies under it
    const METALS = {
        gold: [[92, 58, 16], [214, 164, 74], [255, 236, 176]],
        silver: [[70, 74, 80], [176, 182, 190], [248, 250, 255]],
        copper: [[88, 36, 18], [206, 110, 66], [255, 205, 168]]
    };
    const clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
    const step = function (a, b, x) { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

    // Blur by three passes of a running mean.
    function blur(from, n, r) {
        let a = Float32Array.from(from), b = new Float32Array(a.length);
        for (let pass = 0; pass < 6; pass++) { // along the rows, written out as columns: every second pass is upright again
            for (let y = 0; y < n; y++) {
                let sum = 0;
                for (let x = -r; x <= r; x++) sum += a[y * n + Math.max(0, Math.min(n - 1, x))];
                for (let x = 0; x < n; x++) {
                    b[x * n + y] = sum / (2 * r + 1);
                    sum += a[y * n + Math.min(n - 1, x + r + 1)] - a[y * n + Math.max(0, x - r)];
                }
            }
            const c = a; a = b; b = c;
        }
        return a;
    }

    // How raised the coin is at each point, read from the light and shade in its photo.
    function relief(image) {
        const n = SIZE, c = document.createElement("canvas"), pen = c.getContext("2d", { willReadFrequently: true });
        c.width = c.height = n;
        const scale = COIN / Math.max(image.naturalWidth, image.naturalHeight), w = image.naturalWidth * scale, h = image.naturalHeight * scale;
        pen.imageSmoothingQuality = "high";
        pen.drawImage(image, (n - w) / 2, (n - h) / 2, w, h);
        const data = pen.getImageData(0, 0, n, n).data, light = new Float32Array(n * n), inside = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) { inside[i] = data[4 * i + 3] / 255; light[i] = inside[i] * (0.3 * data[4 * i] + 0.59 * data[4 * i + 1] + 0.11 * data[4 * i + 2]) / 255; }
        const mean = function (v, r) {
            const top = blur(v, n, r), part = blur(inside, n, r), out = new Float32Array(n * n);
            for (let i = 0; i < n * n; i++) out[i] = part[i] > 0.02 ? top[i] / part[i] : 0;
            return out;
        };
        const fine = mean(light, 2), wide = mean(light, 15), square = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) { const d = fine[i] - wide[i]; square[i] = inside[i] * d * d; }
        const spread = mean(square, 26), body = blur(inside, n, 2), deep = blur(inside, n, 7), out = new Float32Array(n * n);
        for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) {
            const i = y * n + x, unit = Math.sqrt(spread[i]) + 0.018;
            const up = (fine[i] - wide[i]) / unit, slope = Math.hypot(fine[i + 2] - fine[i - 2], fine[i + 2 * n] - fine[i - 2 * n]) / unit;
            const edge = step(0.9, 0.55, Math.abs(deep[i] - 0.72) * 4) * body[i]; // the rim always shows
            out[i] = Math.max(0.3 * step(-0.9, 0.5, up) + 0.7 * step(0.15, 1.7, up), 0.7 * step(0.9, 2.4, slope), 0.75 * edge) * step(0.3, 0.9, body[i]) + 0.1 * body[i];
        }
        return out;
    }

    // The tooth of the paper: some points take the colour more easily than others.
    let tooth = null;
    function paper() {
        if (tooth) return tooth;
        const v = new Float32Array(SIZE * SIZE);
        for (let i = 0; i < v.length; i++) v[i] = Math.random();
        const soft = blur(v, SIZE, 1);
        tooth = new Float32Array(v.length);
        for (let i = 0; i < v.length; i++) tooth[i] = clamp(0.5 + (soft[i] - 0.5) * 5) * 0.6 + v[i] * 0.4;
        return tooth;
    }

    function sheet(canvas) {
        const n = SIZE, grain = paper(), rubbed = new Float32Array(n * n);
        canvas.width = canvas.height = n;
        const pen = canvas.getContext("2d"), picture = pen.createImageData(n, n), px = picture.data;
        let raised = null, metal = METALS.gold;
        function paint(x0, y0, x1, y1) {
            x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(n, Math.ceil(x1)); y1 = Math.min(n, Math.ceil(y1));
            if (x1 <= x0 || y1 <= y0) return;
            for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
                const i = y * n + x, p = rubbed[i], j = 4 * i;
                if (!p || !raised) { px[j + 3] = 0; continue; }
                const take = raised[i] * 1.25 + 0.05, on = step(0.3, 1.12, p * take + (grain[i] - 0.5) * 0.62 * Math.min(1, p));
                // leaf glitters: lighter towards the top left, and at some grains of the paper
                const shine = clamp(0.46 + 0.3 * (1 - (x + y) / n) + (grain[i] - 0.5) * 0.55 + (raised[i] - 0.5) * 0.28);
                const a = shine < 0.5 ? metal[0] : metal[1], b = shine < 0.5 ? metal[1] : metal[2], k = shine < 0.5 ? shine * 2 : shine * 2 - 1;
                px[j] = a[0] + (b[0] - a[0]) * k; px[j + 1] = a[1] + (b[1] - a[1]) * k; px[j + 2] = a[2] + (b[2] - a[2]) * k;
                px[j + 3] = 255 * on;
            }
            pen.putImageData(picture, 0, 0, x0, y0, x1 - x0, y1 - y0);
        }
        // One stroke from a to b (in points of the sheet), as the side of a stick of wax would leave it.
        function rub(ax, ay, bx, by, press) {
            const r = 52, count = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 14));
            for (let k = 1; k <= count; k++) {
                const cx = ax + (bx - ax) * k / count, cy = ay + (by - ay) * k / count;
                for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(n, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(n, cx + r); x++) {
                    const d = Math.hypot(x - cx, y - cy) / r;
                    if (d < 1) { const i = y * n + x; rubbed[i] = Math.min(1.15, rubbed[i] + press * 0.25 * (1 - d * d)); }
                }
            }
            paint(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r);
        }
        return {
            lay: function (image) { raised = relief(image); rubbed.fill(0); paint(0, 0, n, n); },
            colour: function (name) { metal = METALS[name]; paint(0, 0, n, n); },
            clear: function () { rubbed.fill(0); paint(0, 0, n, n); },
            rub: rub,
            all: function (much) { rubbed.fill(much); paint(0, 0, n, n); },
            done: function () { // the share of the coin that has been rubbed well
                let hit = 0, of = 0;
                for (let i = 0; i < n * n; i += 37) if (raised && raised[i] >= 0.1) { of++; if (rubbed[i] > 0.6) hit++; }
                return of ? hit / of : 0;
            }
        };
    }
    return { sheet: sheet, SIZE: SIZE };
})();
