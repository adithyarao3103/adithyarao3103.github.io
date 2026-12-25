// Homepage background: a Calabi-Yau surface, the kind of shape string theory curls its extra
// dimensions into, with closed strings moving over it.
//
// This is the exact two-dimensional slice of the quintic Calabi-Yau (the drawing A. Hanson made famous):
//   z1^5 + z2^5 = 1,  z1 and z2 complex.
// It is solved by z1 = cosh(x + i t)^(2/5), z2 = (-i sinh(x + i t))^(2/5). For each of five choices of
// phase, t running from 0 to 5 pi goes once round one of the five openings, and x runs from the
// middle of the surface (0) out to its edge.
//
// Scrolling tells the story. Up close, one such shape. Pull back, and the same shape sits at every
// point of ordinary space (the grid). Pull back further and the shapes are too small to see: space
// looks smooth, and strings look like particles, which meet and scatter. Every meeting shakes space.
//
// The surface lives in four dimensions. The picture shows Re z1, Re z2 and a mixture of Im z1 and
// Im z2; turning that mixture is a rotation in the fourth dimension, and scrolling does it too.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, PI = Math.PI, N = 5, OUT = 1.05, ACROSS = 14, AROUND = 200, CYCLE = 7;
    const APART = 3.8, NEAR = 1.9, MIDDLE = 0.085, FAR = 0.03; // distance between shapes; the zoom at the top, after the swing, at the end

    // [Re z1, Im z1, Re z2, Im z2] on sheet k
    function place(k, x, t) {
        const q = Math.exp(-2 * x), c = Math.cos(2 * t), s = Math.sin(2 * t), grow = Math.exp(x) / 2;
        const r1 = Math.pow(grow * Math.hypot(1 + q * c, q * s), 2 / N), a1 = (2 / N) * (t + Math.atan2(-q * s, 1 + q * c));
        const r2 = Math.pow(grow * Math.hypot(1 - q * c, q * s), 2 / N), a2 = (2 / N) * (t - PI / 2 + Math.atan2(q * s, 1 - q * c)) + (2 * PI * k) / N;
        return [r1 * Math.cos(a1), r1 * Math.sin(a1), r2 * Math.cos(a2), r2 * Math.sin(a2)];
    }
    const mesh = [];
    for (let k = 0; k < N; k++) {
        const rows = [];
        for (let i = 0; i <= ACROSS; i++) {
            const row = [];
            for (let j = 0; j <= AROUND; j++) row.push(place(k, (OUT * i) / ACROSS, (N * PI * j) / AROUND));
            rows.push(row);
        }
        mesh.push(rows);
    }

    // Two particles in, two out. Each process is a list of lines [from, to, start, wavy]; a line starts
    // at time `start` and moves at a steady speed. Places are in units of the size of the visible space.
    // Only three lines ever meet at a point.
    const SPEED = 0.42, REST = 1.6;
    const PROCESSES = [
        { lines: [["a", "v"], ["b", "v"], ["v", "w"], ["w", "c"], ["w", "d"]], places: { a: [-0.8, -0.35], b: [-0.7, 0.5], v: [-0.16, 0], w: [0.18, 0.03], c: [0.72, 0.5], d: [0.8, -0.36] } },
        { lines: [["a", "v"], ["b", "w"], ["v", "w", "wavy"], ["v", "c"], ["w", "d"]], places: { a: [-0.72, 0.52], b: [-0.72, -0.52], v: [0, 0.2], w: [0, -0.2], c: [0.72, 0.52], d: [0.72, -0.52] } },
        { lines: [["a", "v"], ["b", "v"], ["v", "w", "wavy"], ["w", "c"], ["w", "d"]], places: { a: [0.25, -0.84], b: [-0.62, -0.6], v: [-0.1, -0.2], w: [0.06, 0.18], c: [-0.35, 0.8], d: [0.66, 0.56] } },
        { lines: [["a", "v"], ["b", "w"], ["v", "w"], ["v", "c"], ["w", "d"]], places: { a: [0.82, 0.3], b: [-0.82, 0.3], v: [0.2, 0.06], w: [-0.2, 0.06], c: [0.5, -0.7], d: [-0.5, -0.7] } },
    ];
    PROCESSES.forEach(function (s) { // when each line starts: once the lines it needs have arrived
        const ready = { a: 0, b: 0 }, far = function (l) { const p = s.places[l[0]], q = s.places[l[1]]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
        const meet = Math.max(far(s.lines[0]), far(s.lines[1])) / SPEED;
        s.lines.forEach(function (l, i) {
            const long = far(l) / SPEED;
            const start = i < 2 ? meet - long : ready[l[0]];
            l.start = start; l.takes = long;
            if (i >= 2 && l[2] && s.lines[1][1] === "w") l.takes = 0.35;      // an exchange between two passing particles
            ready[l[1]] = Math.max(ready[l[1]] || 0, start + l.takes);
        });
        s.hits = [["v", ready.v], ["w", s.lines[1][1] === "w" ? meet : ready.w]];
        s.length = Math.max(ready.c, ready.d) + REST;
    });

    function draw(ctx, view, clock, colours) {
        const u = view.u, p = view.p, ink = S.inker(ctx);
        canvas.style.opacity = view.opacity.toFixed(3);
        const mixing = 0.25 * PI + 0.12 * clock + 1.1 * PI * u + 1.2 * PI * p, cm = Math.cos(mixing), sm = Math.sin(mixing);
        const zoom = NEAR * Math.pow(MIDDLE / NEAR, S.smooth(u * 1.08)) * Math.pow(FAR / MIDDLE, S.smooth(p));
        const close = S.smooth((zoom - 0.16) / 0.3), dist = 4.2 + 3.2 * (1 / zoom - 1 / NEAR);
        const eye = { cx: view.cx, cy: view.cy, scale: zoom * view.R, dist: dist, yaw: 0.05 * clock + 1.2 * u + 0.5 * p, elev: S.mix(0.45 + 0.2 * Math.sin(0.11 * clock), 0.8, S.smooth(u * 1.3)), roll: 0.12 * u };
        const point = S.camera(eye);
        function show(z, edge) {
            const q = point(z[0], z[2], cm * z[1] + sm * z[3]);
            if (q) q[3] = S.mix(0.16, 1, S.smooth(0.5 + 0.55 * q[2])) * edge; // nearer lines are darker
            return q;
        }

        if (close < 1) space();
        if (close > 0) mesh.forEach(function (rows) {
            const seen = rows.map(function (row, i) {
                const edge = 1 - 0.6 * S.smooth((i / ACROSS - 0.55) / 0.45);
                return row.map(function (z) { return show(z, edge); });
            });
            seen.forEach(function (row, i) { ink.line(row, colours.ink, i ? 0.75 : 1.1, (i ? 0.5 : 0.8) * close); });
            for (let j = 0; j < AROUND; j += 4) {
                const seam = j % 20 === 0; // the straight seams, where t is a multiple of pi / 2
                ink.line(seen.map(function (row) { return row[j]; }), colours.ink, seam ? 1 : 0.7, (seam ? 0.75 : 0.42) * close);
            }
        });

        // Closed strings: each comes in from one opening, reaches the middle, and leaves by another.
        if (close > 0) [0, 0.5].forEach(function (late, which) {
            const time = clock / CYCLE + late, n = Math.floor(time), s = time - n, from = (2 * n + which) % N, to = (from + 1 + (n % 3)) % N;
            for (let g = 7; g >= 0; g--) {
                const at = s - 0.013 * g;
                if (at < 0) continue;
                const x = OUT * Math.abs(1 - 2 * at), k = at < 0.5 ? from : to, pts = [];
                const strength = S.smooth(at / 0.1) * S.smooth((1 - at) / 0.1) * (g ? 0.42 * (1 - g / 8) : 1);
                for (let j = 0; j <= AROUND; j++) pts.push(show(place(k, x, (N * PI * j) / AROUND), 1));
                ink.line(pts, colours.accent, g ? 0.9 : 2, strength * close);
            }
        });
        ink.flush();
        ctx.globalAlpha = 1;

        // Ordinary space: a grid, with one copy of the shape at every crossing.
        function space() {
            const reach = 1.02 / zoom, n = Math.min(24, Math.ceil(reach / APART)), open = 1 - close, swell = 0.05 / zoom;
            const total = PROCESSES.reduce(function (sum, s) { return sum + s.length; }, 0);
            let time = clock % total, which = 0;
            while (time > PROCESSES[which].length) time -= PROCESSES[which++].length;
            const event = PROCESSES[which], show = S.smooth((0.12 - zoom) / 0.04);
            const shake = function (x, y) { // rings running out from each meeting
                let sum = 0;
                event.hits.forEach(function (hit) {
                    const since = time - hit[1], p0 = event.places[hit[0]], behind = 0.55 * since - Math.hypot(x / reach - p0[0], y / reach - p0[1]);
                    if (since > 0 && behind > 0) sum += 0.055 * reach * S.smooth(behind / 0.05) * Math.exp(-7 * behind - 0.5 * since) * Math.sin(26 * behind);
                });
                return sum * show;
            };
            const height = function (x, y) { return shake(x, y) + swell * (Math.sin((2.6 * x) * zoom + 0.9 * clock) * Math.cos((2.1 * y) * zoom - 0.5 * clock)) * S.smooth(2 - 25 * zoom + 1); };
            const on = function (x, y) {
                const q = point(x, y, height(x, y));
                if (q) q[3] = S.smooth((reach - Math.hypot(x, y)) / (0.4 * reach));
                return q;
            };
            const smoothing = S.smooth(p * 1.2), finer = S.smooth((p - 0.3) / 0.6);
            for (let i = -2 * n; i <= 2 * n; i++) {
                const half = i % 2 !== 0;                          // further out, more lines fill in
                if (half && finer <= 0) continue;
                const a = (i / 2) * APART, across = [], along = [];
                for (let k = -40; k <= 40; k++) { const b = (k / 40) * reach; across.push(on(a, b)); along.push(on(b, a)); }
                const strength = 0.55 * open * (half ? finer : 1);
                ink.line(across, colours.ink, 0.75, strength);
                ink.line(along, colours.ink, 0.75, strength);
            }

            // One small drawing of the shape, stamped at each crossing.
            const small = S.camera({ cx: 0, cy: 0, scale: 1, dist: 1e6, yaw: eye.yaw, elev: eye.elev, roll: eye.roll }), stamps = [new Path2D(), new Path2D()];
            const add = function (list) {
                let pen = -1;
                for (let i = 1; i < list.length; i++) {
                    const side = list[i][2] > 0 ? 1 : 0;
                    if (side !== pen) stamps[side].moveTo(list[i - 1][0], list[i - 1][1]);
                    stamps[side].lineTo(list[i][0], list[i][1]);
                    pen = side;
                }
            };
            const flat = function (z) { return small(z[0], z[2], cm * z[1] + sm * z[3]); }, coarse = zoom < 0.05;
            mesh.forEach(function (rows) {
                (coarse ? [ACROSS] : [3, 6, 9, 12, ACROSS]).forEach(function (i) { add(rows[i].filter(function (z, j) { return j % (coarse ? 4 : 2) === 0; }).map(flat)); });
                for (let j = 0; j < AROUND; j += coarse ? 20 : 5) add([0, 2, 4, 7, 10, ACROSS].map(function (i) { return flat(rows[i][j]); }));
            });
            ctx.strokeStyle = colours.ink;
            const shrink = S.mix(1, 0.45, smoothing), seen = S.mix(1, 0.12, smoothing);
            for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
                const q = on(i * APART, j * APART);
                if (!q || q[3] < 0.02) continue;
                const k = shrink * (eye.scale * dist) / (dist - q[2]);
                if (q[0] < -2 * k || q[0] > view.w + 2 * k || q[1] < -2 * k || q[1] > view.h + 2 * k) continue;
                const strength = q[3] * seen * open * S.mix(0.5, 1, S.smooth((k - 8) / 30));
                ctx.save();
                ctx.translate(q[0], q[1]); ctx.scale(k, k); ctx.lineWidth = S.mix(0.35, 0.6, S.smooth((k - 6) / 30)) / k;
                ctx.globalAlpha = 0.25 * strength; ctx.stroke(stamps[0]);
                ctx.globalAlpha = 0.7 * strength; ctx.stroke(stamps[1]);
                ctx.restore();
            }
            ctx.globalAlpha = 1;

            // Strings seen from far away: particles. Two come in, meet, and two go out.
            if (show > 0) {
                const gone = 1 - S.smooth((time - event.length + REST) / (0.8 * REST)), heads = [];
                event.lines.forEach(function (l) {
                    const p0 = event.places[l[0]], p1 = event.places[l[1]], done = Math.min(1, (time - l.start) / l.takes), pts = [];
                    if (done <= 0) return;
                    const long = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), sx = -(p1[1] - p0[1]) / long, sy = (p1[0] - p0[0]) / long;
                    for (let k = 0; k <= 60; k++) {
                        const s = (done * k) / 60, w = l[2] ? 0.022 * Math.sin(2 * PI * 5 * s - 5 * clock) * Math.min(1, 8 * s, 8 * (1 - s)) : 0;
                        const q = on((S.mix(p0[0], p1[0], s) + w * sx) * reach, (S.mix(p0[1], p1[1], s) + w * sy) * reach);
                        if (q) q[3] = 1;
                        pts.push(q);
                    }
                    if (l[0] === "a" || l[0] === "b") pts.forEach(function (q, k) { if (q) q[3] = S.smooth(k / 25); });
                    ink.line(pts, colours.accent, 1.7, 0.95 * show * gone);
                    if (done < 1) heads.push([pts[60], 2.7]);
                });
                event.hits.forEach(function (hit) {
                    const since = time - hit[1];
                    if (since > 0) { const q0 = event.places[hit[0]]; heads.push([on(q0[0] * reach, q0[1] * reach), 2 + 4 * Math.max(0, 1 - since / 0.5)]); }
                });
                ctx.fillStyle = colours.accent;
                heads.forEach(function (h) { S.glow(ctx, h[0], h[1], show * gone); });
                ctx.globalAlpha = 1;
            }
        }
    }

    S.run(canvas, draw, { clearText: true });
})();
