// Homepage background: how much information fits in a box? (Bekenstein, Hawking, and Wheeler's
// picture of a black hole covered in 0s and 1s)
//
// Bits, 0s and 1s, are dropped into a round box. They weigh something, so space sinks under it. When
// the box is as full as it can be it collapses into a black hole, and what it holds is counted by its
// surface: one tile, one bit.
//
// Scrolling tells the story: a nearly empty box, close up; it fills, each stretch of scroll adding
// more than the last, and space sinks; packed full, it gives way and shrinks behind a red horizon;
// every bit moves out to its own tile. It ends as a black hole, with a disk of glowing gas round it,
// bent over the top because the hole bends light. Between scrolls one more bit keeps dropping in.
// Red: the bits that are arriving, the horizon, and the bits that are flipping.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, TAU = 2 * Math.PI;

    // The sphere's tiles: a soccer-ball-like net, from points spread evenly over the sphere. Each
    // tile is the set of directions closest to one point; its corners are found from its neighbours.
    const COUNT = 320, seeds = [];
    for (let i = 0; i < COUNT; i++) {
        const z = 1 - (2 * i + 1) / COUNT, a = i * Math.PI * (3 - Math.sqrt(5)), r = Math.sqrt(1 - z * z);
        seeds.push([r * Math.cos(a), r * Math.sin(a), z]);
    }
    function dotp(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function unit(a) { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
    const tiles = seeds.map(function (s, i) {
        const near = seeds.map(function (t, j) { return j; }).filter(function (j) { return j !== i; })
            .sort(function (a, b) { return dotp(seeds[b], s) - dotp(seeds[a], s); }).slice(0, 12);
        const corners = [];
        for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) {
            const A = seeds[near[a]], B = seeds[near[b]];
            let c = unit(cross([A[0] - s[0], A[1] - s[1], A[2] - s[2]], [B[0] - s[0], B[1] - s[1], B[2] - s[2]]));
            if (dotp(c, s) < 0) c = [-c[0], -c[1], -c[2]];
            const reach = dotp(c, s);
            if (near.every(function (k) { return dotp(seeds[k], c) <= reach + 1e-9; })) corners.push(c);
        }
        const e1 = unit(cross(Math.abs(s[2]) < 0.95 ? [0, 0, 1] : [1, 0, 0], s)), e2 = cross(s, e1);
        corners.sort(function (a, b) { return Math.atan2(dotp(a, e2), dotp(a, e1)) - Math.atan2(dotp(b, e2), dotp(b, e1)); });
        const chance = function (k) { return Math.abs(Math.sin(12.9898 * (i + 1) + 4.1 * k) * 43758.5453) % 1; };
        // Each bit: its tile on the surface, and before that its place inside, straight below the tile.
        return { middle: s, corners: corners, e1: e1, e2: e2, beat: chance(0), bit: chance(1) < 0.5 ? 0 : 1, deep: 0.86 * Math.cbrt(chance(2)), order: chance(3) };
    });
    // They drop in in a random order.
    tiles.slice().sort(function (a, b) { return a.order - b.order; }).forEach(function (tile, k) { tile.turn = k; });

    function draw(ctx, view, clock, colours) {
        const u = view.u, p = view.p, ink = S.inker(ctx);
        canvas.style.opacity = view.opacity.toFixed(3);
        // Each step of the scroll multiplies the number of bits, so the box gets dense faster and faster.
        const filled = 12 * Math.pow((COUNT + 32) / 12, Math.min(1, u / 0.56));
        const weight = Math.pow(Math.min(1, filled / COUNT), 0.7);
        const closing = S.smooth((u - 0.55) / 0.13);                 // the box collapses
        const spread = S.smooth((u - 0.64) / 0.28);                  // the bits move out to the surface
        const disk = S.smooth((u - 0.76) / 0.22);                    // gas gathers round the hole
        const size = S.mix(1, 0.5, closing);                         // how large the ball is: 1 = the box
        const scale = S.mix(1.22, 0.86, S.smooth(1.15 * u)) * view.R;
        const point = S.camera({
            cx: view.cx, cy: view.cy - S.mix(0.1, 0.16, u) * (1 - disk) * view.R, scale: scale, dist: S.mix(5, 7.5, u),
            elev: S.mix(0.3, 0.4, u) + 0.1 * p, yaw: 0.07 * clock + 0.7 * u + 0.7 * p, roll: 0,
        });
        const sink = 0.95 * weight + 0.5 * closing, ground = 1 - disk; // space under it leaves the picture as the disk comes

        // Space under the box.
        const EDGE = S.mix(2.6, 2.1, u);
        function floor(r, a) {
            const q = point(r * Math.cos(a), r * Math.sin(a), -1.05 - (0.75 * sink) / Math.sqrt(r * r + S.mix(0.35, 0.12, closing)) + S.mix(0.28, 0.5, closing) * sink);
            if (q) q[3] = S.smooth((EDGE - r) / 1.3);
            return q;
        }
        for (let i = 1; i <= 20; i++) { const ring = []; for (let j = 0; j <= 96; j++) ring.push(floor((EDGE * i) / 20, (j / 96) * TAU)); ink.line(ring, colours.ink, 0.75, 0.42 * ground); }
        for (let j = 0; j < 40; j++) { const pts = []; for (let i = 1; i <= 30; i++) pts.push(floor((EDGE * i) / 30, (j / 40) * TAU)); ink.line(pts, colours.ink, 0.7, 0.28 * ground); }

        // The box: a sphere drawn by a few circles.
        function ball(x, y, z, strength) {
            const q = point(size * x, size * y, size * z);
            if (q) q[3] = strength * S.mix(0.35, 1, S.smooth(0.5 + 0.6 * q[2]));
            return q;
        }
        const plain = 1 - spread;
        if (plain > 0) {
            for (let k = 1; k < 12; k++) {
                const b = (k / 12) * Math.PI, pts = [];
                for (let j = 0; j <= 72; j++) pts.push(ball(Math.sin(b) * Math.cos((j / 72) * TAU), Math.sin(b) * Math.sin((j / 72) * TAU), Math.cos(b), 1));
                ink.line(pts, colours.ink, 0.75, 0.34 * plain);
            }
            for (let k = 0; k < 12; k++) {
                const a = (k / 12) * Math.PI, pts = [];
                for (let j = 0; j <= 72; j++) { const b = (j / 72) * TAU; pts.push(ball(Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b), 1)); }
                ink.line(pts, colours.ink, 0.75, 0.34 * plain);
            }
        }

        // The bits. One that is dropping in comes from the upper left; "land" is how far it has come.
        const letters = [];
        function write(place, tile, digit, strength, red, flat) {
            const q = point(place[0], place[1], place[2]);
            if (!q || strength <= 0.02) return;
            // On the surface a digit lies in its tile: its own right and up, as the camera sees them.
            const d = 0.1, m = place, right = point(m[0] + d * tile.e1[0], m[1] + d * tile.e1[1], m[2] + d * tile.e1[2]), up = point(m[0] + d * tile.e2[0], m[1] + d * tile.e2[1], m[2] + d * tile.e2[2]);
            if (!right || !up) return;
            const facing = (right[0] - q[0]) * (up[1] - q[1]) - (right[1] - q[1]) * (up[0] - q[0]) < 0; // seen from outside
            const near = S.mix(0.35, 1, S.smooth(0.5 + 0.6 * q[2]));
            letters.push({ q: q, near: q[2], digit: digit, red: red, alpha: strength * S.mix(near, facing ? 1 : 0.05, flat),
                a: S.mix(1, (right[0] - q[0]) / (d * scale), flat), b: S.mix(0, (right[1] - q[1]) / (d * scale), flat),
                c: S.mix(0, -(up[0] - q[0]) / (d * scale), flat), d: S.mix(1, -(up[1] - q[1]) / (d * scale), flat), size: S.mix(S.mix(0.115, 0.085, weight), 0.115, flat) * S.mix(1, size, Math.max(flat, 0.5 * closing)) * scale });
        }
        function inside(tile, land) {
            const m = tile.middle, fall = 1 - land, r = tile.deep;
            // The bits drift a little; "above" is where a dropping bit starts, fixed on the screen's upper left.
            const turned = -(0.07 * clock + 0.7 * u + 0.7 * p), ax = -1.9, ay = -0.3;
            const above = [ax * Math.cos(turned) - ay * Math.sin(turned), ax * Math.sin(turned) + ay * Math.cos(turned), 1.5];
            const bob = 0.03 * Math.sin(1.1 * clock + TAU * tile.beat);
            return [0, 1, 2].map(function (k) { return S.mix(size * r * m[k], above[k], fall * fall) + (k === 2 ? bob + 0.9 * fall * land : 0); });
        }
        const drop = (clock / 2.2) % 1, next = Math.ceil(filled);
        tiles.forEach(function (tile) {
            const wait = 0.5 * tile.turn / COUNT, out = S.smooth((spread - wait) / 0.5); // 0 inside, 1 on its tile
            let land = Math.min(1, Math.max(0, (filled - tile.turn) / (4 + 0.07 * filled))), red = land < 1, strength = Math.min(1, 4 * land);
            if (tile.turn === next && filled < COUNT - 1) { // between scrolls: one more keeps dropping in
                land = S.smooth(drop / 0.75); red = true; strength = Math.min(1, 6 * drop) * (1 - S.smooth((drop - 0.8) / 0.2));
            }
            if (land <= 0) return;
            const flip = out > 0.98 && Math.sin(TAU * (0.07 * clock + tile.beat)) > 0.975;
            const from = inside(tile, land), place = from.map(function (x, k) { return S.mix(x, size * tile.middle[k], out); });
            const digit = flip ? 1 - tile.bit : tile.bit;
            write(place, tile, digit, strength * S.mix(0.95, 1, out), red || flip, out);
            if (out <= 0.5) return;
            const pts = tile.corners.map(function (c) {
                const m = tile.middle, x = unit([m[0] + 0.94 * (c[0] - m[0]), m[1] + 0.94 * (c[1] - m[1]), m[2] + 0.94 * (c[2] - m[2])]), q = point(size * x[0], size * x[1], size * x[2]);
                if (q) q[3] = S.smooth(2 * out - 1) * S.mix(0.04, 1, S.smooth(0.5 + 1.2 * q[2]));
                return q;
            });
            pts.push(pts[0]);
            ink.line(pts, flip ? colours.accent : colours.ink, flip ? 1.5 : 0.85, flip ? 0.9 : 0.55);
        });

        // The outline of the box, which turns red as it becomes a horizon.
        const c = point(0, 0, 0);
        if (c) {
            const pts = [], k = size * scale * 1.012;
            for (let j = 0; j <= 120; j++) pts.push([c[0] + k * Math.cos((j / 120) * TAU), c[1] + k * Math.sin((j / 120) * TAU)]);
            ink.line(pts, colours.ink, 1.3, 0.75 * (1 - closing));
            ink.line(pts, colours.accent, 2, 0.9 * closing);
        }
        // The disk. The hole we see is 2.6 times its true radius, because it bends light; so one true
        // radius is rim / 2.6. A ring at r seen at an angle psi from the line of sight appears at the distance
        // b with 1 - cos(alpha) = (1 - cos(psi))(1 - 1/r), b = r sin(alpha) / sqrt(1 - 1/r)  (Beloborodov 2002).
        // That lifts the far side of the disk up over the hole.
        if (disk > 0 && c) {
            const unitR = (size * scale * 1.012) / 2.6, tip = 0.2 + 0.12 * p, lean = -0.16, se = Math.sin(tip), ce = Math.cos(tip);
            const gas = function (r, phi) {
                const x = Math.cos(phi), y = Math.sin(phi) * se, cosPsi = -Math.sin(phi) * ce;
                const cosA = 1 - (1 - cosPsi) * (1 - 1 / r), b = (r * Math.sqrt(Math.max(0, 1 - cosA * cosA))) / Math.sqrt(1 - 1 / r), l = Math.hypot(x, y) || 1;
                const X = (unitR * b * x) / l, Y = (unitR * b * y) / l;
                // Brighter on the side that turns towards us, and fading out at both edges.
                const q = [c[0] + X * Math.cos(lean) - Y * Math.sin(lean), c[1] - X * Math.sin(lean) - Y * Math.cos(lean), 0, disk * (0.62 - 0.38 * x) * S.smooth((r - 2.9) / 0.3) * S.smooth((5.9 - r) / 1.6)];
                return q;
            };
            for (let i = 0; i <= 15; i++) { // rings of gas
                const r = 3.05 + 0.18 * i, pts = [];
                for (let j = 0; j <= 220; j++) pts.push(gas(r, (j / 220) * TAU));
                ink.line(pts, colours.ink, 0.8, 0.8);
            }
            for (let j = 0; j < 46; j++) { // streams winding in, turning with the gas
                const pts = [], start = (j / 46) * TAU - 0.35 * clock;
                for (let i = 0; i <= 26; i++) { const r = 2.95 + (2.9 * i) / 26; pts.push(gas(r, start + 5.2 / Math.sqrt(r))); }
                ink.line(pts, colours.ink, 0.7, 0.55);
            }
        }
        ink.flush();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        letters.sort(function (a, b) { return a.near - b.near; }).forEach(function (l) {
            ctx.save();
            ctx.transform(l.a, l.b, l.c, l.d, l.q[0], l.q[1]);
            ctx.font = l.size.toFixed(1) + "px 'Computer Modern Serif', serif";
            ctx.fillStyle = l.red ? colours.accent : colours.ink;
            ctx.globalAlpha = Math.min(1, l.alpha);
            ctx.fillText(String(l.digit), 0, 0);
            ctx.restore();
        });
        ctx.globalAlpha = 1;
    }

    S.run(canvas, draw, { clearText: true });
})();
