// Homepage background: the life of a black hole, told as the page scrolls.
//   top of the page   a close-up of the hole, its glowing disk, and the sky behind it, all with their light bent
//   the swing         the view draws back and rises over the disk
//   in the margin     the disk falls in; the bare hole shrinks and evaporates into light; from the Page time on,
//                     the late light is entangled with the early light
// Scrolling is explained in stage.js; which drawing is shown, in pick.js.
(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, PI = Math.PI;
    const R_IN = 3, R_OUT = 12, NR = 28, NG = 150, SHADOW = 1.5 * Math.sqrt(3);

    // b(r, g) on a grid, from tracing rays backwards from the eye.
    const table = (function build() {
        const radii = [], bs = [];
        for (let i = 0; i <= NR; i++) radii.push(R_IN + ((R_OUT - R_IN) * i) / NR);
        for (let b = 0.03; b < 14.5; b += 0.025) bs.push(b);
        for (let e = 1e-6; e < 0.4; e *= 1.35) bs.push(SHADOW + e);
        bs.sort(function (a, b) { return a - b; });
        const going = radii.map(function () { return [[0, 0]]; }), coming = radii.map(function () { return []; });
        const force = function (w) { return -w + 1.5 * w * w; }, H = 0.02;
        bs.forEach(function (b) {
            let w = 0, v = 1 / b;
            for (let g = 0; g < 6.6; g += H) {
                const k1 = force(w), m1 = v, k2 = force(w + H * m1 / 2), m2 = v + H * k1 / 2, k3 = force(w + H * m2 / 2), m3 = v + H * k2 / 2, k4 = force(w + H * m3), m4 = v + H * k3;
                const nw = w + (H * (m1 + 2 * m2 + 2 * m3 + m4)) / 6;
                v += (H * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
                for (let i = 0; i <= NR; i++) {
                    const target = 1 / radii[i];
                    if ((w - target) * (nw - target) < 0) (nw > w ? going : coming)[i].push([g + (H * (target - w)) / (nw - w), b]);
                }
                w = nw;
                if (w > 1 || w < 0) break;
            }
        });
        const rows = radii.map(function (r, i) { // angle grows as b rises on the way in, then falls on the way out
            const curve = going[i].concat(coming[i].reverse()).sort(function (a, b) { return a[0] - b[0]; }), row = [];
            for (let j = 0, k = 1; j <= NG; j++) {
                const g = (2 * PI * j) / NG;
                while (k < curve.length - 1 && curve[k][0] < g) k++;
                const a = curve[k - 1], c = curve[k], f = Math.min(1, Math.max(0, (g - a[0]) / ((c[0] - a[0]) || 1)));
                row.push(S.mix(a[1], c[1], f));
            }
            return row;
        });
        return rows;
    })();
    function seenAt(r, g) {
        const x = Math.min(NR - 1e-6, Math.max(0, ((r - R_IN) / (R_OUT - R_IN)) * NR)), y = Math.min(NG - 1e-6, (g / (2 * PI)) * NG);
        const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j;
        return S.mix(S.mix(table[i][j], table[i][j + 1], h), S.mix(table[i + 1][j], table[i + 1][j + 1], h), f);
    }

    const SPOTS = [[3.9, 0.4], [5.6, 2.9], [8.2, 4.6]];


    // The disk. o: unit (pixels for one radius of the hole), lift (how far above the disk the eye is),
    // strength, detail (1 = the full net, 0 = half the spirals), framed (fades the edges of the picture),
    // eaten (how much of the disk has fallen in, from the outside inwards), flow (how many rings have streamed in).
    function disk(ctx, view, clock, colours, o) {
        const ce = Math.cos(o.lift), se = Math.sin(o.lift), cr = Math.cos(-0.2), sr = Math.sin(-0.2), pace = 5.5, eaten = o.eaten || 0, outer = S.mix(R_OUT, R_IN, eaten), slip = (o.flow || 0) % 1;
        function see(r, angle, second) { // where matter at (r, angle) appears; second = its light looping under the hole
            const c = Math.cos(angle), s = Math.sin(angle), g = Math.acos(Math.max(-1, Math.min(1, -s * ce))), n = Math.sin(g) || 1e-6;
            const b = seenAt(r, second ? 2 * PI - g : g) * (second ? -1 : 1), x = (b * c) / n, y = (b * s * se) / n;
            return [view.cx + o.unit * (x * cr - y * sr), view.cy - o.unit * (x * sr + y * cr), 0, 1, x];
        }
        function light(r, x) { // heat of the disk, times how much its motion boosts the light
            const g = Math.sqrt(1 - 1.5 / r) / (1 + Math.sqrt(0.5 / (r * r * r)) * x * ce);
            return 204 * Math.pow(r, -3) * (1.02 - Math.sqrt(R_IN / r)) * Math.pow(g, 4);
        }
        function image(second) {
            const ink = S.inker(ctx), RINGS = second ? 9 : 20, ARMS = second ? 30 : 60, STEPS = second ? 36 : view.phone ? 60 : 140;
            function lit(r, angle) {
                const q = see(r, angle, second);
                q[3] = Math.min(1, 0.2 + 1.1 * Math.pow(light(r, q[4]), 0.6)) * S.smooth((outer - r) / S.mix(4.5, 1.5, eaten)) * o.strength;
                return o.framed(q);
            }
            for (let i = 0; i <= RINGS; i++) {
                const r = R_IN + (R_OUT - R_IN) * Math.pow(Math.max(0, i && i - slip) / RINGS, 1.25), pts = [];
                if (r > outer) break;
                const ROUND = view.phone ? 130 : 200;
                for (let k = 0; k <= ROUND; k++) { const a = (2 * PI * k) / ROUND; pts.push(lit(r, Math.atan2(Math.sin(a), Math.max(0.02, se) * Math.cos(a)))); }
                ink.line(pts, colours.ink, i ? 0.8 : 1.4, i ? 0.7 : 1);
            }
            [1, -1].forEach(function (way) {
                for (let j = 0; j < ARMS; j++) {
                    const tone = 0.5 * (j % 2 ? o.detail : 1), pts = [];
                    if (tone < 0.02) continue;
                    for (let k = 0; k <= STEPS; k++) {
                        const r = R_IN * Math.pow(R_OUT / R_IN, k / STEPS);
                        pts.push(lit(r, (2 * PI * j) / ARMS + way * 1.1 * Math.log(r / R_IN) + 0.16 * clock));
                    }
                    ink.line(pts, colours.ink, 0.7, tone);
                }
            });
            ink.flush();
            SPOTS.forEach(function (s) { // hot spots, with a wake
                const spin = Math.sqrt(0.5 / (s[0] ** 3)) * pace, now = s[1] + spin * clock + 9 * eaten, at = S.mix(s[0], R_IN, eaten), pts = [];
                for (let k = 24; k >= 0; k--) { const q = see(at, now - (0.9 * k) / 24, second); q[3] = Math.pow(1 - k / 24, 1.5) * o.strength * (1 - S.smooth((eaten - 0.7) / 0.3)); pts.push(o.framed(q)); }
                ink.line(pts, colours.accent, second ? 1 : 1.8, second ? 0.6 : 0.95);
                ink.flush();
                ctx.fillStyle = colours.accent;
                S.glow(ctx, pts[24], second ? 1.6 : 3, (second ? 0.7 : 1) * pts[24][3]);
            });
        }
        const rim = [], edge = S.inker(ctx);
        for (let k = 0; k <= 180; k++) rim.push(o.framed([view.cx + SHADOW * o.unit * Math.cos((2 * PI * k) / 180), view.cy + SHADOW * o.unit * Math.sin((2 * PI * k) / 180), 0, 1]));
        edge.line(rim, colours.ink, 1.6, o.strength);
        edge.flush();
        if (eaten > 0.999) return;
        image(true);
        image(false);
        ctx.globalAlpha = 1;
    }

    // The sky behind the hole: far galaxies drifting past, their light bent on its way to us. A ray that would pass the
    // hole at distance b is turned by the exact angle for a black hole, bend(b), so a galaxy that is really at distance
    // d from the hole's centre is seen where b - FAR * bend(b) = d, and once more on the other side, at -d. Close
    // behind the hole it is drawn out into arcs, and right behind it into a full ring. Lengths are in radii of the hole.
    const FAR = 6.5, SKY = 22, lens = (function () { // pairs [d, b], b growing
        const rows = [];
        for (let i = 0; i <= 400; i++) {
            const u0 = (2 / 3) * (1 - 1e-4) * Math.pow(1 - i / 400, 1.5) + 0.02, u = Math.min(u0, 0.66659); // u = 1 / (closest approach)
            let sum = 0;
            for (let k = 0; k < 200; k++) { const s = (k + 0.5) / 200, v = u * (1 - s * s); sum += 1 / Math.sqrt(u + v - (u * u + u * v + v * v)); }
            const b = 1 / (u * Math.sqrt(1 - u)), bend = (4 * Math.sqrt(u) * sum) / 200 - PI;
            rows.push([b - FAR * bend, b]);
        }
        return rows;
    })();
    function seenFrom(d) {
        let lo = 0, hi = lens.length - 1;
        if (d <= lens[0][0]) return lens[0][1];
        if (d >= lens[hi][0]) return d + (2 * FAR) / d;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lens[m][0] <= d) lo = m; else hi = m; }
        return S.mix(lens[lo][1], lens[hi][1], (d - lens[lo][0]) / (lens[hi][0] - lens[lo][0] || 1));
    }
    // Each galaxy: [where it starts, its height, size, flatness, slant]. The first few pass close behind the hole.
    const GALAXIES = [[2.2, 0.3, 0.75, 0.6, 0.5], [11, -0.7, 0.6, 0.6, -0.4], [-9, 1, 0.65, 0.7, 1.1], [19, 0.1, 0.7, 0.6, 0.2], [-16, -1.2, 0.6, 0.6, 0.9]];
    const chance = function (n) { const x = 43758.5453 * Math.sin(12.9898 * n + 4.1); return x - Math.floor(x); }; // scattered, but the same on every visit
    for (let n = 0; n < 80; n++) {
        const side = chance(n + 300) < 0.5 ? 1 : -1;
        GALAXIES.push([((n * 0.618034) % 1) * 2 * SKY - SKY, side * (1.5 + 7 * chance(n)), 0.17 + 0.4 * Math.pow(chance(n + 100), 1.5), 0.35 + 0.5 * ((n * 0.3247) % 1), n * 2.4]);
    }
    // What each galaxy looks like: a list of strokes, each [its path for s from 0 to 1, in a disk of radius 1, and tone].
    const SHAPES = GALAXIES.map(function (g, n) {
        const c = function (k) { return chance(1000 + 17 * n + k); }, hand = c(1) < 0.5 ? 1 : -1, strokes = [];
        const loop = function (r, tone, lumps) {
            strokes.push([function (s) {
                const a = 2 * PI * s, q = r * (1 + (lumps || 0) * (Math.sin(2 * a + 6 * c(2)) + 0.8 * Math.sin(3 * a + 6 * c(3)) + 0.5 * Math.sin(5 * a + 6 * c(4))));
                return [q * Math.cos(a), q * Math.sin(a)];
            }, tone]);
        };
        const arms = function (count, wind, start) {
            for (let k = 0; k < count; k++) {
                const long = 1 - 0.35 * c(10 + k), turn = (2 * PI * k) / count + (count > 2 ? 0.5 * c(20 + k) : 0);
                strokes.push([function (s) { const r = start + (long - start) * s, a = hand * (turn + wind * Math.pow(s, 0.8)); return [r * Math.cos(a), r * Math.sin(a)]; }, 1]);
            }
        };
        const kind = n < 5 ? ["spiral", "ring", "barred", "spiral", "round"][n] : ["spiral", "round", "edge", "barred", "lumpy", "spiral", "edge", "ring"][Math.floor(8 * c(0))];
        if (kind === "spiral") { arms(2 + Math.floor(3 * c(5)), 1.8 + 3.6 * c(6), 0.16); loop(0.13, 1); }
        if (kind === "barred") { strokes.push([function (s) { return [0.9 * s - 0.45, 0]; }, 1]); arms(2, 1.6 + 1.6 * c(6), 0.45); }
        if (kind === "round") { loop(0.9, 0.45); loop(0.55, 0.7); loop(0.22, 1); }
        if (kind === "ring") { loop(0.95, 1, 0.02); loop(0.8, 0.6, 0.03); loop(0.2, 1); }
        if (kind === "edge") { g[3] = 0.14 + 0.08 * c(7); g[2] *= 1.25; loop(1, 0.8); strokes.push([function (s) { return [2 * s - 1, 0]; }, 1]); strokes.push([function (s) { const a = 2 * PI * s; return [0.25 * Math.cos(a), (0.2 / g[3]) * Math.sin(a)]; }, 0.8]); }
        if (kind === "lumpy") { loop(0.75, 0.9, 0.16); loop(0.35, 0.8, 0.22); }
        const steps = n < 5 ? 40 : 24; // worked out once: each stroke as points [x, y] around the galaxy
        return strokes.map(function (stroke) {
            const cs = Math.cos(g[4]), sn = Math.sin(g[4]), pts = [];
            for (let k = 0; k <= steps; k++) { const at = stroke[0](k / steps), x = g[2] * at[0], y = g[2] * g[3] * at[1]; pts.push([x * cs - y * sn, g[1] + x * sn + y * cs]); }
            return [pts, stroke[1]];
        });
    });
    const STARS = []; // [where it starts, its height, brightness]
    for (let n = 0; n < 150; n++) STARS.push([((n * 0.618034) % 1) * 2 * SKY - SKY, 22 * chance(n + 500) - 11, 0.25 + 0.6 * ((n * 0.56984) % 1)]);
    function sky(ctx, view, clock, colours, o) { // o: unit (pixels for one radius of the hole), strength, framed
        const ink = S.inker(ctx), drift = function (x) { return ((((x - 0.4 * clock + SKY) % (2 * SKY)) + 2 * SKY) % (2 * SKY)) - SKY; };
        ctx.fillStyle = colours.ink;
        STARS.forEach(function (s) {
            const X = drift(s[0]), d = Math.hypot(X, s[1]) || 1e-6, shown = o.strength * s[2] * S.smooth((SKY - Math.abs(X)) / 4);
            [1, -1].forEach(function (way) {
                if (way < 0 && d > 6) return;
                const b = (way * seenFrom(way * d) * o.unit) / d, q = o.framed([view.cx + b * X, view.cy - b * s[1], 0, shown * (way < 0 ? 0.6 : 1)]);
                if (q[3] < 0.03) return;
                ctx.globalAlpha = q[3];
                S.dot(ctx, q[0], q[1], 0.7 + 0.5 * s[2]);
            });
        });
        GALAXIES.forEach(function (g, n) {
            const X = drift(g[0]), close = n < 5, shown = o.strength * S.smooth((SKY - Math.abs(X)) / 4);
            if (shown < 0.02 || (view.phone && n > 30)) return;
            const d0 = Math.hypot(X, g[1]) || 1e-6, b0 = (seenFrom(d0) * o.unit) / d0, spare = 2.5 * o.unit, x0 = view.cx + b0 * X, y0 = view.cy - b0 * g[1];
            const away = d0 > 3 && (x0 < -spare || x0 > view.w + spare || y0 < -spare || y0 > view.h + spare); // off the screen
            SHAPES[n].forEach(function (stroke) {
                [1, -1].forEach(function (way) { // the direct image, and the one round the other side
                    if (way < 0 ? d0 > 7 : away) return;
                    const pts = [];
                    let last = null, before = 0;
                    stroke[0].forEach(function (p) {
                        const here = [X + p[0], p[1]], turn = Math.atan2(here[1], here[0]);
                        let jump = last ? turn - before : 0;
                        jump -= 2 * PI * Math.round(jump / (2 * PI));
                        const parts = Math.min(24, 1 + Math.floor(Math.abs(jump) / 0.06)); // finer where it is drawn out
                        for (let i = 1; i <= parts; i++) {
                            const x = last ? S.mix(last[0], here[0], i / parts) : here[0], y = last ? S.mix(last[1], here[1], i / parts) : here[1];
                            const d = Math.hypot(x, y) || 1e-6, b = (way * seenFrom(way * d) * o.unit) / d;
                            pts.push(o.framed([view.cx + b * x, view.cy - b * y, 0, shown]));
                        }
                        last = here;
                        before = turn;
                    });
                    ink.line(pts, close ? colours.accent : colours.ink, close ? 1.2 : 0.8, (close ? 0.95 : 0.7) * stroke[1]);
                });
            });
        });
        ink.flush();
        ctx.globalAlpha = 1;
    }

    // Hawking radiation. The hole's mass falls as (1 - time)^(1/3), slowly at first and then in a rush. Light is born
    // in pairs at its edge: one half falls in, the other flies away at a steady speed, with a wavelength about the size
    // of the hole; so long waves early, short ones at the end. The light carries off the hole's entropy, which goes as
    // mass squared, in equal parts. Once half of it is gone (the Page time, 0.65 of the hole's life), each new photon
    // is entangled with an early one, and a thin line joins the two: that is how what fell in comes out again.
    const PAIRS = 72, SPEED = 0.4, SWIRL = 1.1, APART = -1.9; // the light winds out the way the disk turned; APART: angle between partners, so that their lines wind the other way
    function mass(time) { return Math.pow(Math.max(0, 1 - time), 1 / 3); }
    function born(turn) { return 1 - Math.pow(1 - (turn + 0.5) / (2 * PAIRS), 1.5); }
    function radiation(ctx, view, clock, colours, o) { // o: time (1 = the hole is gone), size (its radius at first, in pixels), framed
        const ink = S.inker(ctx), now = o.size * mass(o.time);
        const at = function (r, angle, tone) {
            const a = angle - (SWIRL * r) / view.R + 0.03 * clock;
            return o.framed([view.cx + r * Math.cos(a), view.cy + r * Math.sin(a), 0, tone]);
        };
        function photon(turn, angle) { // draws it, and gives its distance from the middle, or null before it is born
            const age = o.time - born(turn);
            if (age <= 0) return null;
            const m = mass(born(turn)), wave = view.R * S.mix(0.022, 0.1, m), middle = o.size * m + SPEED * view.R * age;
            function packet(middle, long, colour, width, tone) {
                const pts = [];
                for (let k = 0; k <= 32; k++) {
                    const x = (k / 32 - 0.5) * long, r = Math.max(1, middle + x), y = 0.15 * wave * Math.sin((2 * PI * x) / wave - 2.5 * clock) * Math.cos((PI * x) / long);
                    // each half stays on its side of the edge
                    pts.push((r < now) !== (middle < now) ? null : at(r, angle + y / r, Math.cos((PI * x) / long)));
                }
                ink.line(pts, colour, width, tone);
            }
            packet(middle, 3 * wave, colours.accent, 1, 0.9 * S.smooth(age / 0.1));
            if (age < 0.22 && now > 0.08 * view.R) packet(now * (1 - 3.2 * age), 2 * wave, colours.ink, 0.8, 0.6 * S.smooth(age / 0.04) * (1 - S.smooth(age / 0.22)));
            return middle;
        }
        for (let n = 0; n < PAIRS; n++) {
            const angle = n * 2.39996, last = 2 * PAIRS - 1 - n, early = photon(n, angle), late = photon(last, angle + APART);
            if (late === null) continue;
            const drawn = S.smooth((o.time - born(last) - 0.03) / 0.22), pts = []; // the line grows from the late photon to the early one
            for (let k = 0; k <= 28; k++) {
                const s = (drawn * k) / 28, r = S.mix(late, early, s);
                pts.push(r < now ? null : at(r, angle + APART * (1 - s), 1));
            }
            ink.line(pts, colours.ink, 0.85, 0.6 * drawn);
        }
        ink.flush();
        ctx.globalAlpha = 1;
    }

    // The view narrows to a round window beside the text.
    function windowed(view) {
        const port = view.R * S.mix(5, 1.15, S.smooth(view.u * 2.2));
        return function (q) { q[3] *= S.smooth((port - Math.hypot(q[0] - view.cx, q[1] - view.cy)) / (0.3 * port)); return q; };
    }

    function draw(ctx, view, clock, colours) {
        canvas.style.opacity = view.opacity.toFixed(3);
        // p: how far the story is, from the middle of the swing to the bottom of the page. The disk is gone at 0.5.
        const u = view.u, p = 0.3 * Math.max(0, (u - 0.4) / 0.6) + 0.7 * view.p, zoom = S.smooth(u / 0.9), framed = windowed(view);
        const eaten = Math.min(1, Math.pow(p / 0.5, 1.3)), time = Math.max(0, (p - 0.36) / 0.44);
        const unit = view.R * Math.pow(0.32, 1 - zoom) * Math.pow(S.mix(0.105, 0.2, S.smooth((p - 0.2) / 0.3)), zoom), far = 1 - S.smooth(u / 0.6);
        if (far > 0.01) sky(ctx, view, clock, colours, { unit: unit, strength: far, framed: framed });
        if (time < 1) disk(ctx, view, clock, colours, {
            unit: unit * mass(time), lift: S.mix(0.13, 0.3, S.smooth(u)) + S.smooth(p / 0.5), strength: 1, detail: 1 - zoom, framed: framed, eaten: eaten, flow: 0.25 * clock + 10 * eaten,
        });
        if (time > 0) radiation(ctx, view, clock, colours, { time: time, size: unit * SHADOW, framed: framed });
    }

    S.run(canvas, draw, { clearText: true });
})();
