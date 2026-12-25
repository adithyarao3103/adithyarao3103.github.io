// Homepage background: two black holes spiral together, and space rings.
//
// The orbit follows the energy carried off by gravitational waves (Peters, 1964): with T the time
// left before they meet, the separation shrinks as T^(1/4) and the orbit's angle runs as -T^(5/8), so
// the holes speed up to the end. The waves are the real pattern too: twice the orbit's angle, taken
// at the earlier time at which they left, which winds them into a two-armed spiral. After the holes
// merge, the new one rings and settles.
//
// Scrolling tells the story: two holes far apart; they close in and speed up; they touch and become
// one; the last, loudest waves travel away and leave a single quiet hole. Between scrolls the pair
// keeps turning.
//
// Red: the two holes and their tracks, and the crests of the waves.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, TWO_PI = 2 * Math.PI;

    const MEET = 11, START = 1.7, TOUCH = 0.36, C = 1.25, EDGE = 8.5;
    const RINGS = 58, SPOKES = 60, FINE = 180;

    function left(t) { return Math.max(0, MEET - t) / MEET; }
    function apart(t) { return t >= MEET ? 0 : Math.max(0, START * Math.pow(left(t) + 0.0005, 0.25) - TOUCH * S.smooth((t - MEET + 1.2) / 1.2)); }
    const TURNS = 30;
    function angle(t) { // orbit angle; after the merger the ringing keeps the final rate
        const near = MEET - 0.35;
        if (t < near) return -TURNS * Math.pow(left(t), 0.625);
        const rate = (TURNS * 0.625 * Math.pow(left(near), -0.375)) / MEET;
        return -TURNS * Math.pow(left(near), 0.625) + rate * (t - near);
    }
    function loud(t) { // strength of the waves leaving at time t
        if (t < 0) return 0.32 * S.smooth(1 + t / 4);
        return t < MEET ? 0.32 * Math.min(3, Math.pow(left(t) + 0.004, -0.25)) : 0.96 * Math.exp(-(t - MEET) / 0.7);
    }

    let turned = 0, lastClock = 0; // how far the whole pattern has turned while the page rests

    function draw(ctx, view, clock, colours) {
        const u = view.u, p = view.p, ink = S.inker(ctx);
        canvas.style.opacity = view.opacity.toFixed(3);
        const t = S.mix(1.5, 11.8, Math.pow(u, 0.85)) + 2.3 * p; // the story's time is set by the scroll
        turned += Math.min(0.1, Math.max(0, clock - lastClock)) * S.mix(0.9, 2.6, S.smooth((t - 4) / 6));
        lastClock = clock;
        function facing(then) { return angle(then) + turned; }
        const scale = S.mix(0.92, 0.245, S.smooth(u * 1.15)) * view.R;
        const edge = S.mix(EDGE, 4.6, S.smooth(u * 1.3));
        const point = S.camera({
            cx: view.cx, cy: view.cy - S.mix(0.4, 0, u) * view.R, scale: scale, dist: S.mix(14, 11, u),
            elev: S.mix(S.mix(0.42, 0.8, u), 1.08, S.smooth(p)), yaw: 0.04 * clock + 0.8 * u + 0.9 * p, roll: 0.12 * u,
        });

        const d = apart(t), turn = facing(t), ox = d * Math.cos(turn), oy = d * Math.sin(turn);
        const merged = S.smooth((t - MEET + 0.5) / 0.7);
        function well(x, y, size) { return (-0.62 * size) / Math.sqrt(x * x + y * y + 0.1 * size * size); }
        function wave(r, phi) {
            const then = t - r / C, a = loud(then);
            if (a < 0.004) return 0;
            return a * Math.cos(2 * (phi - facing(then))) * S.smooth((r - 0.5) / 1.4) / Math.pow(Math.max(1, r), 0.45);
        }
        function height(x, y) {
            const r = Math.hypot(x, y);
            const wells = S.mix(well(x - ox, y - oy, 0.75) + well(x + ox, y + oy, 0.75), well(x, y, 1.35), merged);
            return (wells + 0.3 * wave(r, Math.atan2(y, x)));
        }
        function on(r, phi, strength) {
            const x = r * Math.cos(phi), y = r * Math.sin(phi), q = point(x, y, height(x, y) + 0.25);
            if (q) q[3] = strength * S.smooth((edge - r) / (0.55 * edge));
            return q;
        }

        // Space: rings, closer together towards the middle, and spokes.
        const rows = [];
        for (let i = 1; i <= RINGS; i++) {
            const r = S.mix(0.03, edge, Math.pow(i / RINGS, 1.2)), row = [];
            for (let j = 0; j <= FINE; j++) row.push(on(r, (j / FINE) * TWO_PI, 1));
            rows.push(row);
            ink.line(row, colours.ink, 0.8, 0.5);
        }
        for (let j = 0; j < FINE; j += FINE / SPOKES) ink.line(rows.map(function (row) { return row[j]; }), colours.ink, 0.7, 0.3);

        // Crests of the waves: two arms, where the pattern is highest.
        [0, Math.PI].forEach(function (arm) {
            const pts = [];
            for (let i = 0; i <= 400; i++) {
                const r = 0.9 + ((edge - 0.9) * i) / 400, then = t - r / C;
                pts.push(on(r, facing(then) + arm, Math.min(1, 1.5 * loud(then)) * S.smooth((r - 0.9) / 1.2)));
            }
            ink.line(pts, colours.accent, 1.3, 0.75);
        });

        // The holes: a ring round each, and the track it has just made.
        function hole(x, y, size, strength) {
            [1, 0.72, 0.45].forEach(function (f, i) {
                const pts = [];
                for (let j = 0; j <= 48; j++) {
                    const a = (j / 48) * TWO_PI, px = x + size * f * Math.cos(a), py = y + size * f * Math.sin(a);
                    pts.push(point(px, py, height(px, py) + 0.25));
                }
                ink.line(pts, colours.accent, i ? 0.9 : 2, strength * (i ? 0.5 : 1));
            });
        }
        if (merged < 1) [1, -1].forEach(function (side) {
            hole(side * ox, side * oy, 0.27, (1 - merged));
            const track = [];
            for (let i = 0; i <= 90; i++) {
                const then = t - 1.6 * (1 - i / 90);
                const a = facing(t) - (1.7 * (1 - i / 90)), s = side * apart(then), x = s * Math.cos(a), y = s * Math.sin(a), q = point(x, y, height(x, y) + 0.25);
                if (q) q[3] = Math.pow(i / 90, 1.5);
                track.push(q);
            }
            ink.line(track, colours.accent, 1.8, 0.8 * (1 - merged));
        });
        if (merged > 0) { // the new hole, still wobbling
            const wobble = 0.16 * Math.exp(-Math.max(0, t - MEET) / 0.8) * Math.cos(9 * (t - MEET));
            hole(0, 0, 0.46 * (1 + wobble), merged);
        }
        ink.flush();
        ctx.globalAlpha = 1;
    }

    S.run(canvas, draw, { clearText: true });
})();
