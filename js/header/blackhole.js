// Homepage background: a fall into a black hole.
//
// Scrolling tells the story. A black hole with its glowing disk, as you would really see it. You move
// in until the dark fills the view, and fall down a tunnel. Then the eye leaves through the wall and
// draws back, and shows where you have been: a wormhole, joining one space to another. Your path is
// the red line.
//
// The wormhole is Ellis's, with a longer throat (as in James, von Tunzelmann, Franklin & Thorne, 2015):
// at distance l along it, the circle round it has radius 1 in the throat, |l| < HALF, and
// sqrt(1 + (|l| - HALF)^2) outside.
//
// ---- The disk ----
//
// A thin disk of glowing matter orbits the hole, and its light is bent on the way to us. Light from
// the far side is bent up over the top, so the back of the disk appears as an arch above the hole;
// light that loops underneath gives a second, thinner image hugging the shadow. (First drawn by
// J.-P. Luminet in 1979.)
//
// The bending is exact. A light ray obeys  w'' = -w + (3/2) w^2  with w = 1 / r, the hole having
// radius 1. A point of the disk at distance r, seen at angle g from the line of sight, appears at
// distance b(r, g) from the centre of the picture; its second image uses the angle 2 pi - g.
// Darker lines = brighter: matter coming towards us is brighter, matter moving away is fainter.
//
// Three hot spots (red) mark the orbits.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, PI = Math.PI;

    const R_IN = 3, R_OUT = 12, NR = 28, NG = 150, SHADOW = 1.5 * Math.sqrt(3);
    const WIDE = 7; // how far out the two spaces are drawn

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

    function draw(ctx, view, clock, colours) {
        const u = view.u, pace = 5.5;
        canvas.style.opacity = view.opacity.toFixed(3);
        const fall = S.smooth(u / 0.62), out = S.smooth((u - 0.56) / 0.42);
        // The eye: d behind the point `aim` on the axis, looking down the axis at first.
        const HALF = S.mix(5, 2.3, out), REACH = HALF + WIDE;   // half the length of the throat, shortened in the last view so it fits
        const height = S.mix(6.55, 1.2, fall);                  // of the eye, while it falls
        const d = S.mix(S.mix(5, 1.3, fall), 11.5, Math.pow(out, 1.4)), aim = S.mix(height - S.mix(5, 1.3, fall), 0, out), f = 1.6 * view.R;
        const tip = S.mix(Math.PI / 2, S.mix(0.36, 0.62, S.smooth(view.p)), out), turn = 0.06 * clock + 0.8 * out + 1.2 * view.p;
        const gap = Math.max(0.02, height - 5);           // distance left to the mouth of the tunnel
        const disk = (1 - out) * S.smooth((gap - 0.12) / 0.6);
        const port = view.R * S.mix(5, 1.12, S.smooth(u * 2.2)); // the view narrows to a round window beside the text
        const lift = S.mix(0.13, 0.42, fall);
        const ce = Math.cos(lift), se = Math.sin(lift);
        const roll = -0.2, cr = Math.cos(roll), sr = Math.sin(roll);
        const unit = f / gap / SHADOW;                        // so that the dark disc is just the mouth
        const cy = view.cy;
        function framed(q) {
            q[3] *= S.smooth((port - Math.hypot(q[0] - view.cx, q[1] - cy)) / (0.35 * port));
            return q;
        }

        // Where matter at (r, angle) appears; second = its image from light looping under the hole.
        function see(r, angle, second) {
            const c = Math.cos(angle), s = Math.sin(angle), g = Math.acos(Math.max(-1, Math.min(1, -s * ce))), n = Math.sin(g) || 1e-6;
            const b = seenAt(r, second ? 2 * PI - g : g) * (second ? -1 : 1);
            const x = (b * c) / n, y = (b * s * se) / n;
            return [view.cx + unit * (x * cr - y * sr), cy - unit * (x * sr + y * cr), 0, 1, x];
        }

        // Brightness: heat of the disk, times how much its motion boosts the light.
        function light(r, x) {
            const g = Math.sqrt(1 - 1.5 / r) / (1 + Math.sqrt(0.5 / (r * r * r)) * x * ce);
            return { g: g, amount: 34 * Math.pow(r, -3) * (1.02 - Math.sqrt(R_IN / r)) * Math.pow(g, 4) * 6 };
        }

        // One image of the disk: a net of circles and two families of spirals, drifting round with the
        // gas. Lines are darker where the disk looks brighter.
        function image(second) {
            const ink = S.inker(ctx), RINGS = second ? 9 : 20, ARMS = second ? 30 : 60, STEPS = second ? 50 : 150;
            function lit(r, angle) {
                const q = see(r, angle, second);
                q[3] = Math.min(1, 0.2 + 1.1 * Math.pow(light(r, q[4]).amount, 0.6)) * S.smooth((R_OUT - r) / 4.5) * disk;
                return framed(q);
            }
            for (let i = 0; i < RINGS; i++) {
                const r = R_IN + (R_OUT - R_IN) * Math.pow(i / RINGS, 1.25), pts = [];
                for (let k = 0; k <= 260; k++) {
                    const a = (2 * PI * k) / 260;
                    pts.push(lit(r, Math.atan2(Math.sin(a), Math.max(0.02, se) * Math.cos(a))));
                }
                ink.line(pts, colours.ink, i ? 0.8 : 1.4, i ? 0.7 : 1);
            }
            [1, -1].forEach(function (way) {
                for (let j = 0; j < ARMS; j++) {
                    const pts = [];
                    for (let k = 0; k <= STEPS; k++) {
                        const r = R_IN * Math.pow(R_OUT / R_IN, k / STEPS);
                        pts.push(lit(r, (2 * PI * j) / ARMS + way * 1.1 * Math.log(r / R_IN) + 0.16 * clock));
                    }
                    ink.line(pts, colours.ink, 0.7, 0.5);
                }
            });
            ink.flush();
            // hot spots, with a wake
            SPOTS.forEach(function (s) {
                const spin = Math.sqrt(0.5 / (s[0] ** 3)) * pace, now = s[1] + spin * clock, pts = [];
                for (let k = 24; k >= 0; k--) { const q = see(s[0], now - (0.9 * k) / 24, second); q[3] = Math.pow(1 - k / 24, 1.5) * disk; pts.push(framed(q)); }
                ink.line(pts, colours.accent, second ? 1 : 1.8, second ? 0.6 : 0.95);
                ink.flush();
                ctx.fillStyle = colours.accent;
                S.glow(ctx, pts[pts.length - 1], second ? 1.6 : 3, (second ? 0.7 : 1) * pts[pts.length - 1][3]);
            });
        }

        // ---- The tunnel and the two spaces it joins ----
        const ink = S.inker(ctx), st = Math.sin(tip), ct = Math.cos(tip), beads = [];
        function on(l, phi, strength) {
            const m = Math.max(0, Math.abs(l) - HALF), rho = Math.sqrt(1 + m * m), z = Math.sign(l) * (Math.min(HALF, Math.abs(l)) + Math.asinh(m));
            return place(rho, phi, z, strength * S.smooth((REACH - Math.abs(l)) / 3.5));
        }
        function place(rho, phi, height, strength) { // a point at distance rho from the axis
            const z = height - aim, x = rho * Math.cos(phi + turn), y = rho * Math.sin(phi + turn), near = -y * ct + z * st, depth = d - near;
            if (depth < 0.12) return null;
            const X = (f * x) / depth, Y = (f * (y * st + z * ct)) / depth, tilt = -0.2 * (1 - out) + 0.14 * out;
            const fog = S.mix(1 / (1 + 0.1 * depth), S.smooth(0.62 + 0.06 * near), out) * S.smooth((depth - 0.12) / 0.5);
            return framed([view.cx + X * Math.cos(tilt) - Y * Math.sin(tilt), cy - X * Math.sin(tilt) - Y * Math.cos(tilt), 0, strength * fog]);
        }
        const spaces = S.smooth(out / 0.5), drift = (0.35 * clock) % 1;
        function ring(l, strength, colour, width) {
            const pts = [];
            for (let k = 0; k <= 96; k++) pts.push(on(l, (2 * PI * k) / 96, 1));
            ink.line(pts, colour || colours.ink, width || 0.85, strength);
        }
        for (let i = 0; i < 28; i++) { // the throat; its rings drift the way you fall
            const l = HALF - (2 * HALF * (i + drift)) / 28;
            ring(l, 0.75);
        }
        [HALF, -HALF].forEach(function (l) { ring(l, S.mix(1, 0.75, out), colours.ink, 1.5); });
        if (spaces > 0) for (let i = 0; i < 17; i++) [1, -1].forEach(function (side) { ring(side * (HALF + (REACH - HALF) * Math.pow((i + 1) / 17, 1.25)), 0.55 * spaces); });
        [1, -1].forEach(function (way) { // two families of spirals, as in the disk
            for (let j = 0; j < 30; j++) {
                const wall = [], far = [[], []];
                for (let k = 0; k <= 60; k++) { const l = HALF * (1 - k / 30); wall.push(on(l, (2 * PI * j) / 30 + way * 0.3 * l, 1)); }
                ink.line(wall, colours.ink, 0.75, 0.5);
                if (spaces > 0) [1, -1].forEach(function (side, n) {
                    for (let k = 0; k <= 40; k++) { const m = ((REACH - HALF) * k) / 40, l = side * (HALF + m); far[n].push(on(l, (2 * PI * j) / 30 + way * side * (0.3 * HALF + 0.42 * Math.asinh(m)), 1)); }
                    ink.line(far[n], colours.ink, 0.7, 0.36 * spaces);
                });
            }
        });

        // The other space, seen through the far end: a grid drifting past, growing as you near it.
        const there = (1 - out) * S.smooth(fall / 0.5);
        if (there > 0) {
            const mouth = 1, step = mouth / 4.5, slip = (0.25 * clock) % 1;
            for (let i = -6; i <= 6; i++) [0, 1].forEach(function (across) {
                const pts = [];
                for (let k = -30; k <= 30; k++) {
                    let a = (i + (across ? 0 : slip)) * step, b = (k / 30) * mouth;
                    if (Math.hypot(a, b) > mouth) { pts.push(null); continue; }
                    const swell = 1 + 0.35 * (a * a + b * b) / (mouth * mouth); // bulges, like a wide view through a small window
                    a /= swell / 1.35; b /= swell / 1.35;
                    if (Math.hypot(a, b) > mouth) { pts.push(null); continue; }
                    pts.push(place(Math.hypot(a, b), across ? Math.atan2(a, b) : Math.atan2(b, a), -HALF, 1));
                }
                ink.line(pts, colours.accent, 0.9, 0.9 * there);
            });
        }

        // Your path, and travellers following it.
        const way = function (l) { return 0.9 + 0.55 * Math.max(-HALF, Math.min(HALF, l)) + Math.sign(l) * 0.9 * Math.atan(Math.max(0, Math.abs(l) - HALF)); };
        const path = [], ends = S.mix(HALF, REACH, spaces);
        for (let k = 0; k <= 260; k++) { const l = ends * (1 - k / 130); path.push(on(l, way(l), 1)); }
        ink.line(path, colours.accent, 2, 0.95);
        for (let n = 0; n < 3; n++) {
            const s = (clock / 9 + n / 3) % 1, trail = [];
            for (let k = 20; k >= 0; k--) { const l = ends * (1 - 2 * Math.max(0, s - 0.004 * k)), q = on(l, way(l), 1); if (q) q[3] *= 1 - k / 21; trail.push(q); }
            ink.line(trail, colours.accent, 3.2, 0.9);
            if (trail[20]) beads.push(trail[20]);
        }
        ink.flush();
        ctx.fillStyle = colours.accent;
        beads.forEach(function (q) { S.glow(ctx, q, 3, q[3]); });

        // The disk, and the edge of the dark.
        if (disk > 0) {
            const rim = [];
            for (let k = 0; k <= 180; k++) rim.push(framed([view.cx + SHADOW * unit * Math.cos((2 * PI * k) / 180), cy + SHADOW * unit * Math.sin((2 * PI * k) / 180), 0, 1]));
            ink.line(rim, colours.ink, 1.6, disk);
            ink.flush();
            image(true);
            image(false);
        }
        ctx.globalAlpha = 1;
    }

    S.run(canvas, draw, { clearText: true });
})();
