// The quantum gravity story (/quantum-gravity/): one picture that changes as the visitor scrolls.
//
//   step 1  a field in which two wave packets (red), the particles, meet and scatter
//   step 2  a collision as a sum of diagrams, each adding a smaller correction
//   step 3  spacetime as a grid that bends around masses
//   step 4  the same grid, zoomed in until its own fluctuations tear it up
//   step 5  a collision of strings: thin, it is two points meeting; thick, a smooth surface
//   step 6  four other ideas, picked from a list
//   step 7  AdS/CFT: particles inside the disk, a rippling field on its rim
//   step 8  a collision inside, recorded on the rim
//   step 9  all 220 diagrams for two gluons turning into four, collapsing into one line
//   step 10 a collision inside, zoomed in until the curved space looks flat
//
// Every scene is a function (ctx, w, vis, time): w is the width of the square canvas, vis how
// visible the scene is (0 to 1), time the seconds since its step came up.
// Needs figure-utils.js, hyperbolic.js and story-field.js first.

(function () {
    "use strict";
    const canvas = document.getElementById("story-canvas");
    if (!canvas) return;
    const H = window.Hyperbolic, TAU = 2 * Math.PI;
    const all = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
    const steps = all(".story-step"), captions = all(".story-caption [data-scene]");
    const LAST = steps.length - 1;
    const colours = Fig.colours();
    const still = Fig.reduceMotion;

    function clamp01(x) { return Math.max(0, Math.min(1, x)); }
    function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
    function mix(a, b, t) { return a + (b - a) * t; }

    // ---- Drawing helpers ----

    function stroke(ctx, colour, width, alpha) {
        ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.globalAlpha = clamp01(alpha); ctx.stroke();
    }
    function path(ctx, pts) { pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); }
    function line(ctx, pts, colour, width, alpha) { ctx.beginPath(); path(ctx, pts); stroke(ctx, colour, width, alpha); }
    function wavy(ctx, pts, colour, width, alpha, height) { ctx.beginPath(); H.wigglyPath(ctx, pts, 10, height || 4); stroke(ctx, colour, width, alpha); }
    function dot(ctx, p, r, colour, alpha) {
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU);
        ctx.fillStyle = colour; ctx.globalAlpha = clamp01(alpha); ctx.fill();
    }
    function text(ctx, words, at, size, colour, alpha, align) {
        ctx.font = size + "px 'Computer Modern Typewriter', monospace";
        ctx.textAlign = align || "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = colour; ctx.globalAlpha = clamp01(alpha); ctx.fillText(words, at[0], at[1]);
    }
    function between(p, q, n) {
        const pts = [];
        for (let i = 0; i <= n; i++) pts.push([mix(p[0], q[0], i / n), mix(p[1], q[1], i / n)]);
        return pts;
    }
    // A flat sheet seen at an angle: u and v from -1 to 1, h is height.
    function onSheet(w, u, v, h) { return [w / 2 + w * (0.42 + 0.06 * v) * u, w * (0.5 + 0.3 * v) - h * w]; }

    // ---- Step 1: the field ----

    const field = window.StoryField(261, 54);
    function drawField(ctx, w, vis, time) {
        const NX = field.NX, NY = field.NY;
        field.update(still ? field.STILL : time);
        for (let j = 0; j < NY; j++) {
            const v = (2 * j) / (NY - 1) - 1, pts = [];
            for (let i = 0; i < NX; i++) pts.push(onSheet(w, (2 * i) / (NX - 1) - 1, v, field.height(i, j)));
            // Paper under each row hides the rows behind it.
            ctx.beginPath(); path(ctx, pts);
            ctx.lineTo(pts[NX - 1][0], pts[NX - 1][1] + 0.035 * w); ctx.lineTo(pts[0][0], pts[0][1] + 0.035 * w);
            ctx.closePath(); ctx.fillStyle = colours.paper; ctx.globalAlpha = vis; ctx.fill();
            line(ctx, pts, colours.ink, 1, vis * mix(0.35, 0.8, (v + 1) / 2));
            ctx.beginPath(); // the packets themselves, in red
            for (let i = 1; i < NX; i++) if (field.inPacket(i, j) && field.inPacket(i - 1, j)) path(ctx, [pts[i - 1], pts[i]]);
            stroke(ctx, colours.accent, 1.6, vis);
        }
    }

    // ---- Step 2: the sum of diagrams ----
    // Two charged particles (straight) exchange light (wavy). s: straight lines, w: wavy lines, o: loops.

    const TOP = [[-1, -0.8], [0, -0.45], [1, -0.8]], LOW = [[-1, 0.8], [0, 0.45], [1, 0.8]];
    const DIAGRAMS = [
        { s: [TOP, LOW], w: [[[0, -0.45], [0, 0.45]]], o: [] },
        { s: [[[-1, -0.8], [-0.4, -0.45], [0.4, -0.45], [1, -0.8]], [[-1, 0.8], [-0.4, 0.45], [0.4, 0.45], [1, 0.8]]], w: [[[-0.4, -0.45], [-0.4, 0.45]], [[0.4, -0.45], [0.4, 0.45]]], o: [] },
        { s: [TOP, LOW], w: [[[0, -0.45], [0, -0.2]], [[0, 0.2], [0, 0.45]]], o: [[0, 0, 0.2]] },
        { s: [[[-1, -0.95], [0, -0.35], [1, -0.95]], LOW], w: [[[0, -0.35], [0, 0.45]], [[-0.55, -0.68], [0.55, -0.68]]], o: [] },
        { s: [[[-1, -0.8], [-0.4, -0.45], [0.4, -0.45], [1, -0.8]], [[-1, 0.8], [-0.4, 0.45], [0.4, 0.45], [1, 0.8]]], w: [[[-0.4, -0.45], [-0.4, 0.45]], [[0.4, -0.45], [0.4, -0.18]], [[0.4, 0.18], [0.4, 0.45]]], o: [[0.4, 0, 0.18]] },
        { s: [[[-1, -0.8], [-0.55, -0.45], [0.55, -0.45], [1, -0.8]], [[-1, 0.8], [-0.55, 0.45], [0.55, 0.45], [1, 0.8]]], w: [[[-0.55, -0.45], [-0.55, 0.45]], [[0, -0.45], [0, 0.45]], [[0.55, -0.45], [0.55, 0.45]]], o: [] },
    ];
    function drawSum(ctx, w, vis, time) {
        DIAGRAMS.forEach(function (d, n) {
            const come = still ? 1 : smooth((time - 0.7 * n) / 0.7);
            const cx = w * (0.15 + 0.32 * (n % 3)), cy = w * (n < 3 ? 0.31 : 0.67), a = vis * come * [1, 0.75, 0.75, 0.75, 0.5, 0.5][n];
            const at = function (p) { return [cx + 0.115 * w * p[0], cy + 0.125 * w * p[1]]; };
            d.s.forEach(function (l) { line(ctx, l.map(at), colours.ink, 1.6, a); });
            d.w.forEach(function (l) { wavy(ctx, between(at(l[0]), at(l[1]), 80), colours.accent, 1.6, a, 3.5); });
            d.o.forEach(function (o) { const c = at(o); ctx.beginPath(); ctx.arc(c[0], c[1], 0.12 * w * o[2], 0, TAU); stroke(ctx, colours.ink, 1.6, a); });
            text(ctx, n < 5 ? "+" : "+ …", [cx + (n < 5 ? 0.16 : 0.13) * w, cy], 0.03 * w, colours.muted, a, n < 5 ? "center" : "left");
        });
    }

    // ---- Steps 3 and 4: spacetime ----

    const WAVES = [0.3, 1.45, 2.2, 2.9, 4.1, 5.3].map(function (a, i) { return [Math.cos(a), Math.sin(a), 1.7 * i * i]; });
    function rough(u, v, zoom) { // ripples of every size; zooming in makes them grow, and new ones appear
        let total = 0;
        const whole = Math.floor(zoom);
        for (let k = 0; k < 5; k++) {
            const level = k - (zoom - whole), size = Math.exp(-Math.pow((level - 2) / 1.1, 2));
            if (size < 0.03) continue;
            const f = 2.4 * Math.pow(1.7, level);
            for (let m = 0; m < 6; m++) total += size * Math.cos(f * (WAVES[m][0] * u + WAVES[m][1] * v) + WAVES[m][2] + 1.3 * (k + whole));
        }
        return total;
    }
    const RISE = 11, CYCLE = 16; // seconds
    function zoomLevel(time) { // from 0 (a metre) to 1 (the Planck length), a pause there, and back
        if (still) return 1;
        const t = time % CYCLE;
        return t < RISE ? t / RISE : 1 - smooth((t - 14.5) / 1.5);
    }
    // masses: how visible the two bodies and their wells are; zoom: null, or 0 to 1
    function drawSpacetime(ctx, w, vis, masses, zoom, time) {
        const a = 0.8 * time, small = [0.52 * Math.cos(a), 0.62 * Math.sin(a)], big = [0, 0];
        const wild = zoom === null ? 0 : 0.034 * Math.pow(10, 3.2 * (zoom - 1));
        const height = function (u, v) {
            let h = 0;
            if (masses > 0) {
                h -= (0.075 * masses) / Math.sqrt((u * u + v * v) + 0.07);
                h -= (0.017 * masses) / Math.sqrt((u - small[0]) * (u - small[0]) + (v - small[1]) * (v - small[1]) + 0.016);
                h += 0.07 * masses;
            }
            return wild > 2e-4 ? h + wild * rough(u, v, 9 * zoom + 0.5 * time) : h;
        };
        const LINES = 26, STEPS = 64, torn = [];
        for (let across = 0; across < 2; across++) {
            for (let j = 0; j <= LINES; j++) {
                const fixed = (2 * j) / LINES - 1, pts = [];
                let before = null;
                for (let i = 0; i <= STEPS; i++) {
                    const s = (2 * i) / STEPS - 1, u = across ? s : fixed, v = across ? fixed : s, h = height(u, v), p = onSheet(w, u, v, h);
                    if (before && wild > 0.012 && Math.abs(h) > 0.075) torn.push([before, p]);
                    pts.push(p); before = p;
                }
                line(ctx, pts, colours.ink, 0.9, vis * (across ? mix(0.35, 0.8, j / LINES) : 0.45));
            }
        }
        if (torn.length) { ctx.beginPath(); torn.forEach(function (s) { path(ctx, s); }); stroke(ctx, colours.accent, 1.3, vis * smooth((wild - 0.012) / 0.015)); }
        if (masses > 0) {
            const bodies = [[big, 0.03], [small, 0.013]].sort(function (p, q) { return p[0][1] - q[0][1]; });
            bodies.forEach(function (b) { const p = onSheet(w, b[0][0], b[0][1], height(b[0][0], b[0][1]) + 0.8 * b[1]); dot(ctx, p, b[1] * w, colours.accent, vis * masses); });
        }
    }

    // ---- Step 5: strings ----
    // At time x the strings are w^2 = a(x) + b(x) e^(i theta) in the plane across the time axis: two loops
    // when |a| > b, one loop when |a| < b. b sets how thick the strings are; at b = 0 two points meet at a point.

    function rootNear(re, im, last) {
        const m = Math.hypot(re, im), x = Math.sqrt(Math.max(0, (m + re) / 2)), y = (im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (m - re) / 2));
        return last && x * last[0] + y * last[1] < 0 ? [-x, -y] : [x, y];
    }
    function drawStrings(ctx, w, vis, time) {
        const thick = still ? 1 : 0.02 + 0.98 * smooth(1.3 * (0.5 - 0.5 * Math.cos((TAU * time) / 11)) - 0.1);
        const yaw = 0.5 + 0.35 * Math.sin(0.3 * time), cy = Math.cos(yaw), sy = Math.sin(yaw), R = 0.16 * thick;
        const seen = function (x, q) { // q = [depth, height]
            const X = x * cy + q[0] * sy, Z = -x * sy + q[0] * cy, s = 3.4 / (3.4 + Z);
            return [w / 2 + 0.27 * w * X * s, w / 2 - 0.27 * w * (q[1] + 0.12 * Z) * s];
        };
        const slice = function (x, theta, last) {
            const a = -0.95 * x * x, b = 2 * R * Math.sqrt(Math.abs(a) + R * R);
            return rootNear(a + b * Math.cos(theta), b * Math.sin(theta), last);
        };
        const flip = function (q) { return [-q[0], -q[1]]; };
        const ring = function (x) {
            const one = [], two = []; let q = null;
            for (let k = 0; k <= 48; k++) { q = slice(x, (TAU * k) / 48, q); one.push(seen(x, q)); two.push(seen(x, flip(q))); }
            return [one, two];
        };
        for (let i = 0; i <= 44; i++) ring(-1.1 + 0.05 * i).forEach(function (r) { line(ctx, r, colours.ink, 0.8, 0.5 * vis * smooth(thick / 0.2)); });
        for (let k = 0; k < 20; k++) {
            const one = [], two = []; let q = null;
            for (let i = 0; i <= 90; i++) { const x = -1.1 + (2.2 * i) / 90; q = slice(x, (TAU * (k + 0.5)) / 20, q); one.push(seen(x, q)); two.push(seen(x, flip(q))); }
            [one, two].forEach(function (l) { line(ctx, l, colours.ink, 0.8, vis * mix(0.12, 0.38, thick)); });
        }
        const now = still ? -0.6 : -1.1 + 2.2 * ((time / 3.6) % 1);
        ring(now).forEach(function (r) { line(ctx, r, colours.accent, mix(6, 2.4, smooth(thick / 0.2)), vis * smooth((1.1 - Math.abs(now)) / 0.15)); });
        dot(ctx, seen(0, [0, 0]), 4.5, colours.accent, vis * (1 - smooth(thick / 0.12)));
    }

    // ---- Step 6: other ideas ----

    // Pseudo-random numbers that are the same on every visit.
    let seed = 7;
    function random() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

    // Loop quantum gravity: space as a network. Each node is a smallest piece of space.
    const nodes = [], links = [];
    for (let j = -5; j <= 5; j++) for (let i = -6; i <= 6; i++) {
        const p = [0.19 * (i + (j % 2 ? 0.5 : 0)) + 0.07 * (random() - 0.5), 0.17 * j + 0.07 * (random() - 0.5)];
        if (Math.hypot(p[0], p[1]) < 0.95) nodes.push({ p: p, phase: TAU * random() });
    }
    nodes.forEach(function (n, i) { nodes.forEach(function (m, j) { if (j > i && Math.hypot(n.p[0] - m.p[0], n.p[1] - m.p[1]) < 0.24 && random() < 0.72) links.push([i, j]); }); });
    function drawLoops(ctx, w, vis, time) {
        const at = nodes.map(function (n) { return [w / 2 + 0.44 * w * (n.p[0] + 0.012 * Math.sin(1.3 * time + n.phase)), w / 2 + 0.44 * w * (n.p[1] + 0.012 * Math.cos(1.1 * time + 2 * n.phase))]; });
        ctx.beginPath(); links.forEach(function (l) { path(ctx, [at[l[0]], at[l[1]]]); }); stroke(ctx, colours.ink, 1, 0.6 * vis);
        at.forEach(function (p, i) { dot(ctx, p, 3 + 1.2 * Math.sin(2 * time + nodes[i].phase), colours.accent, vis); });
    }

    // Asymptotic safety: the strength of gravity against how far one has zoomed in.
    function drawSafety(ctx, w, vis, time) {
        const at = function (x, y) { return [w * (0.14 + 0.74 * x), w * (0.8 - 0.6 * y)]; };
        line(ctx, [at(0, 1), at(0, 0), at(1, 0)], colours.ink, 1.2, vis);
        text(ctx, "strength of gravity", at(0.02, 1.07), 12, colours.muted, vis, "left");
        text(ctx, "zooming in →", at(1, -0.07), 12, colours.muted, vis, "right");
        const upTo = still ? 1 : smooth((time % 8) / 4.5), plain = [], safe = [];
        for (let i = 0; i <= 120 * upTo; i++) {
            const x = i / 120, g = 0.012 * Math.exp(7.2 * x);
            if (g < 1) plain.push(at(x, g));
            safe.push(at(x, g / (1 + g / 0.48)));
        }
        ctx.setLineDash([5, 5]); line(ctx, plain, colours.ink, 1.4, 0.8 * vis); ctx.setLineDash([]);
        line(ctx, safe, colours.accent, 2.4, vis);
        dot(ctx, safe[safe.length - 1], 4.5, colours.accent, vis);
        text(ctx, "expected", at(0.55, 0.88), 12, colours.muted, vis * smooth((upTo - 0.6) / 0.15), "right");
        text(ctx, "levels off", at(0.99, 0.55), 12, colours.accent, vis * smooth((upTo - 0.9) / 0.1), "right");
    }

    // Triangulations: spacetime glued together from equal triangles, summed over every way of gluing.
    function drawTriangles(ctx, w, vis, time) {
        const N = 13, at = [];
        for (let j = 0; j <= N; j++) { at.push([]); for (let i = 0; i <= N; i++) {
            const n = 5.1 * i * i + 3.7 * j * j + i * j, beat = time / 1.6, k = Math.floor(beat), f = smooth((beat - k) * 1.6);
            const h = function (m) { return Math.sin(n + 12.9 * m) * Math.cos(2.3 * n + 4.1 * m); };
            at[j].push(onSheet(w, ((i + 0.5 * (j % 2)) / (N + 0.5)) * 2 - 1, (2 * j) / N - 1, 0.045 * mix(h(k), h(k + 1), f)));
        } }
        for (let j = 0; j <= N; j++) {
            line(ctx, at[j], colours.ink, 1, vis * mix(0.4, 0.8, j / N));
            if (j === N) break;
            ctx.beginPath();
            for (let i = 0; i <= N; i++) {
                path(ctx, [at[j][i], at[j + 1][i]]);
                const other = j % 2 ? i + 1 : i - 1;
                if (other >= 0 && other <= N) path(ctx, [at[j][i], at[j + 1][other]]);
            }
            stroke(ctx, colours.ink, 1, vis * mix(0.4, 0.8, j / N));
        }
        line(ctx, [at[7][6], at[7][7], at[6][7], at[7][6]], colours.accent, 2.4, vis);
    }

    // Higher spin: a wave of spin s looks the same after 1/s of a turn. Spin 2 is gravity.
    function drawSpins(ctx, w, vis, time) {
        for (let s = 1; s <= 6; s++) {
            const cx = w * (0.2 + 0.3 * ((s - 1) % 3)), cy = w * (s <= 3 ? 0.3 : 0.65), pts = [];
            for (let k = 0; k <= 120; k++) {
                const a = (TAU * k) / 120, r = 0.075 * w * (1 + 0.26 * Math.cos(s * a - 1.6 * time));
                pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
            }
            ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.arc(cx, cy, 0.075 * w, 0, TAU); stroke(ctx, colours.ink, 1, 0.35 * vis); ctx.setLineDash([]);
            line(ctx, pts, s === 2 ? colours.accent : colours.ink, s === 2 ? 2.4 : 1.6, vis);
            text(ctx, "spin " + s + (s === 1 ? ": light" : s === 2 ? ": gravity" : ""), [cx, cy + 0.135 * w], 12, s === 2 ? colours.accent : colours.muted, vis);
        }
        text(ctx, "… and so on, forever", [w / 2, 0.9 * w], 12, colours.muted, vis);
    }

    // ---- Steps 7 to 10: AdS, with its rim ----

    const tiling = H.buildTiling(7, 3, 1400);
    const rim = [150, 210, 330, 30].map(function (d) { const a = (d * Math.PI) / 180; return [Math.cos(a), Math.sin(a)]; });
    const V1 = [-0.3, 0], V2 = [0.3, 0];
    const legs = [H.pointsAlong(rim[0], V1, 160), H.pointsAlong(rim[1], V1, 160), H.pointsAlong(V2, rim[2], 160), H.pointsAlong(V2, rim[3], 160)];

    // ripple: how strongly the rim ripples, as the field that lives on it
    function drawDisk(ctx, w, vis, time, ripple) {
        const R = 0.41 * w, to = function (q) { return [w / 2 + R * q[0], w / 2 - R * q[1]]; }, view = { scale: R, toScreen: to };
        ctx.beginPath();
        tiling.edges.forEach(function (e) { H.geodesicPath(ctx, tiling.vertices[e[0]], tiling.vertices[e[1]], view); });
        stroke(ctx, colours.ink, 0.7, 0.24 * vis);
        const edge = [];
        for (let k = 0; k <= 360; k++) {
            const a = (TAU * k) / 360, h = ripple * (Math.sin(9 * a - 1.7 * time) + Math.sin(14 * a + 2.3 * time) + 0.7 * Math.sin(23 * a - 2.9 * time));
            edge.push(to([(1 + 0.012 * h) * Math.cos(a), (1 + 0.012 * h) * Math.sin(a)]));
        }
        line(ctx, edge, ripple > 0 ? colours.accent : colours.ink, mix(1.4, 2.2, ripple), vis);
        return to;
    }
    function drawCollision(ctx, to, vis, time, colour) { // 1 and 2 meet, turn into one particle, which splits into 3 and 4
        legs.forEach(function (l) { line(ctx, l.map(to), colour, 1.6, vis); });
        const middle = between(to(V1), to(V2), 160), phase = still ? 0.5 : (0.25 * time) % 1;
        wavy(ctx, middle, colour, 1.6, vis);
        const along = function (l, s) { return l[Math.round(clamp01(s) * (l.length - 1))]; };
        if (phase < 0.35) [0, 1].forEach(function (i) { dot(ctx, to(along(legs[i], phase / 0.35)), 4, colour, vis); });
        else if (phase < 0.6) dot(ctx, along(middle, (phase - 0.35) / 0.25), 4, colour, vis);
        else if (phase < 0.95) [2, 3].forEach(function (i) { dot(ctx, to(along(legs[i], (phase - 0.6) / 0.35)), 4, colour, vis); });
        [V1, V2].forEach(function (q) { dot(ctx, to(q), 3, colour, vis); });
    }
    function drawDuality(ctx, w, vis, time) {
        const to = drawDisk(ctx, w, vis, time, 1);
        drawCollision(ctx, to, vis, time, colours.ink);
        text(ctx, "inside: gravity", to([0, 0.52]), 12, colours.ink, vis);
        text(ctx, "on the boundary: no gravity", [w / 2, 0.975 * w], 12, colours.accent, vis);
    }
    function drawCorrelator(ctx, w, vis, time) {
        const to = drawDisk(ctx, w, vis, time, 0);
        drawCollision(ctx, to, vis, time, colours.ink);
        rim.forEach(function (q) { dot(ctx, to(q), 5.5, colours.accent, vis); });
    }
    // Step 9: every tree diagram for two gluons turning into four.
    // Gluons meet three or four at a time. All diagrams with n + 1 ends come from those with n by
    // adding an end either on a line or at a meeting point of three: 1, 4, 25, 220.

    function allTrees(ends) {
        // A tree is a list of lines [a, b]; 0 .. ends-1 are the outer ends, larger numbers meeting points.
        let trees = [{ lines: [[0, 100], [1, 100], [2, 100]], next: 101 }];
        for (let e = 3; e < ends; e++) {
            const grown = [];
            trees.forEach(function (tree) {
                tree.lines.forEach(function (line, i) {
                    const lines = tree.lines.filter(function (_, k) { return k !== i; });
                    grown.push({ lines: lines.concat([[line[0], tree.next], [tree.next, line[1]], [e, tree.next]]), next: tree.next + 1 });
                });
                for (let v = 100; v < tree.next; v++) {
                    const meet = tree.lines.filter(function (l) { return l[0] === v || l[1] === v; }).length;
                    if (meet === 3) grown.push({ lines: tree.lines.concat([[e, v]]), next: tree.next });
                }
            });
            trees = grown;
        }
        return trees;
    }
    // Two ends on the left, four on the right; each meeting point settles at the average of its neighbours.
    const ENDS = [[-1, -0.6], [-1, 0.6], [1, -1], [1, -0.35], [1, 0.35], [1, 1]];
    const drawings = allTrees(6).map(function (tree) {
        const at = {};
        for (let v = 100; v < tree.next; v++) at[v] = [0, 0];
        ENDS.forEach(function (p, i) { at[i] = p; });
        for (let round = 0; round < 60; round++) {
            for (let v = 100; v < tree.next; v++) {
                let x = 0, y = 0, n = 0;
                tree.lines.forEach(function (l) {
                    const other = l[0] === v ? l[1] : l[1] === v ? l[0] : null;
                    if (other !== null) { x += at[other][0]; y += at[other][1]; n++; }
                });
                at[v] = [x / n, y / n];
            }
        }
        return tree.lines.map(function (l) { return [at[l[0]], at[l[1]]]; });
    });

    const COLLAPSE = 15; // seconds: the drawings appear, stay, fall into one line, and it stays
    function collapsed(time) { return still ? 0 : smooth(((time % COLLAPSE) - 5.5) / 1.8) * (1 - smooth(((time % COLLAPSE) - 14.2) / 0.8)); }

    function drawMany(ctx, w, visible, time) {
        const COLS = 20, cellW = 0.048 * w, cellH = 0.07 * w, fall = collapsed(time);
        const x0 = w / 2 - (COLS * cellW) / 2, y0 = w / 2 - (11 * cellH) / 2;
        const count = still ? drawings.length : Math.min(drawings.length, time * 130);
        ctx.strokeStyle = colours.ink;
        ctx.lineWidth = 0.9;
        ctx.globalAlpha = visible * (1 - fall) * 0.8;
        ctx.beginPath();
        for (let n = 0; n < count && fall < 1; n++) {
            const cx = x0 + ((n % COLS) + 0.5) * cellW, cy = y0 + (Math.floor(n / COLS) + 0.5) * cellH;
            const x = cx + (w / 2 - cx) * 0.55 * fall, y = cy + (w / 2 - cy) * fall;
            drawings[n].forEach(function (l) {
                ctx.moveTo(x + l[0][0] * 0.36 * cellW, y + l[0][1] * 0.32 * cellH * (1 - fall));
                ctx.lineTo(x + l[1][0] * 0.36 * cellW, y + l[1][1] * 0.32 * cellH * (1 - fall));
            });
        }
        ctx.stroke();
        // The Parke-Taylor formula for one ordering of the gluons, with 1 and 2 the odd ones out in spin.
        if (fall > 0) {
            const size = 0.052 * w;
            ctx.globalAlpha = visible * smooth((fall - 0.4) / 0.6);
            ctx.fillStyle = ctx.strokeStyle = colours.accent;
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.font = size + "px 'Computer Modern Serif', serif";
            const bracket = function (a, b) { return "\u27e8" + a + "\u2009" + b + "\u27e9"; };
            const below = [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]].map(function (p) { return bracket(p[0], p[1]); }).join("");
            const width = ctx.measureText(below).width, top = ctx.measureText(bracket(1, 2)).width;
            ctx.fillText(bracket(1, 2), w / 2, w / 2 - 0.45 * size);
            ctx.fillText(below, w / 2, w / 2 + 1.15 * size);
            ctx.font = 0.65 * size + "px 'Computer Modern Serif', serif";
            ctx.fillText("4", w / 2 + top / 2 + 0.2 * size, w / 2 - 0.9 * size);
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(w / 2 - width / 2 - 6, w / 2);
            ctx.lineTo(w / 2 + width / 2 + 6, w / 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    // Step 10: a collision in the middle of AdS, seen through a round window that zooms in and out.
    // The net is made of shortest paths, evenly spaced along two axes. Close up it is a square grid.
    const NEAR1 = [-0.045, 0], NEAR2 = [0.045, 0], MOST = 8;
    const nearLegs = [H.pointsAlong(rim[0], NEAR1, 400), H.pointsAlong(rim[1], NEAR1, 400), H.pointsAlong(NEAR2, rim[2], 400), H.pointsAlong(NEAR2, rim[3], 400)];
    function flatZoom(time) { return still ? MOST : Math.pow(MOST, smooth(1.25 * (0.5 - 0.5 * Math.cos((TAU * time) / 13)))); }
    function drawFlat(ctx, w, vis, time) {
        const R = 0.41 * w, zoom = flatZoom(time), scale = R * zoom;
        const to = function (q) { return [w / 2 + scale * q[0], w / 2 - scale * q[1]]; }, view = { scale: scale, toScreen: to };
        ctx.save();
        ctx.beginPath(); ctx.arc(w / 2, w / 2, R, 0, TAU); ctx.clip();
        // Coarse lines everywhere, and finer ones between them that come up as we zoom in.
        [[0.09, 26, 0.24], [0.03, 9, 0.2 * smooth((zoom - 2) / 4)]].forEach(function (net) {
            ctx.beginPath();
            for (let k = -net[1]; k <= net[1]; k++) {
                const t = Math.tanh(net[0] * (k + 0.5)), a = (2 * t) / (1 + t * t), b = (1 - t * t) / (1 + t * t);
                H.geodesicPath(ctx, [a, b], [a, -b], view);
                H.geodesicPath(ctx, [b, a], [-b, a], view);
            }
            stroke(ctx, colours.ink, 0.8, net[2] * vis);
        });
        nearLegs.forEach(function (l) { line(ctx, l.map(to), colours.accent, 1.7, vis); });
        ctx.beginPath(); H.wigglyPath(ctx, between(to(NEAR1), to(NEAR2), 160), 11, 4.5 * Math.min(1, zoom / 4)); stroke(ctx, colours.accent, 1.7, vis);
        [NEAR1, NEAR2].forEach(function (q) { dot(ctx, to(q), 3, colours.accent, vis); });
        ctx.restore();
        ctx.beginPath(); ctx.arc(w / 2, w / 2, R, 0, TAU); stroke(ctx, colours.ink, 1.4, vis);
        rim.forEach(function (q) { dot(ctx, [w / 2 + R * q[0], w / 2 - R * q[1]], 5.5, colours.accent, vis * clamp01(1.6 - 0.6 * zoom)); });
    }

    // ---- The list the visitor picks from (step 6) ----

    const PICTURES = { loops: drawLoops, safety: drawSafety, triangles: drawTriangles, spins: drawSpins };
    const lists = {}; // step number -> { now, before, since }
    steps.forEach(function (step, i) {
        const buttons = Array.prototype.slice.call(step.querySelectorAll(".choices button"));
        if (!buttons.length) return;
        const list = lists[i] = { now: buttons[0].getAttribute("data-picture"), before: null, since: 9 };
        const press = function (chosen) { buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === chosen ? "true" : "false"); }); };
        press(buttons[0]);
        buttons.forEach(function (b) {
            b.addEventListener("click", function () {
                const name = b.getAttribute("data-picture");
                if (name === list.now) return;
                list.before = list.now; list.now = name; list.since = 0;
                press(b);
            });
        });
    });
    function drawPicked(i) {
        return function (ctx, w, vis, time) {
            const list = lists[i], come = smooth((list.since - 0.25) / 0.35);
            if (list.before && list.since < 0.3) PICTURES[list.before](ctx, w, vis * (1 - smooth(list.since / 0.3)), time);
            if (come > 0) PICTURES[list.now](ctx, w, vis * come, list.since < 9 ? list.since : time);
        };
    }

    // ---- Scroll position -> progress ----
    // Wide screens: the text scrolls past a fixed picture. Phones: the steps are swiped sideways.

    const stepsBox = document.querySelector(".story-steps"), phone = window.matchMedia("(max-width: 800px)");
    function scrollTarget() {
        if (phone.matches) return Math.max(0, Math.min(LAST, stepsBox.scrollLeft / stepsBox.clientWidth));
        const middle = window.innerHeight / 2;
        const centres = steps.map(function (el) { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
        if (middle <= centres[0]) return 0;
        for (let i = 0; i < LAST; i++) {
            if (middle < centres[i + 1]) return i + smooth(((middle - centres[i]) / (centres[i + 1] - centres[i]) - 0.2) / 0.6);
        }
        return LAST;
    }
    let progress = scrollTarget(), scene = Math.round(progress);
    const times = steps.map(function () { return 0; }); // seconds each step has been in view

    const previous = document.getElementById("story-prev"), next = document.getElementById("story-next"), counter = document.getElementById("story-count");
    function goTo(i) { stepsBox.scrollTo({ left: Math.max(0, Math.min(LAST, i)) * stepsBox.clientWidth, behavior: "smooth" }); }
    previous.addEventListener("click", function () { goTo(scene - 1); });
    next.addEventListener("click", function () { goTo(scene + 1); });
    function fitHeight() { stepsBox.style.height = phone.matches ? steps[scene].offsetHeight + "px" : ""; }
    phone.addEventListener("change", fitHeight);
    window.addEventListener("resize", fitHeight);
    function showScene() {
        captions.forEach(function (el) { el.classList.toggle("active", +el.getAttribute("data-scene") === scene); });
        steps.forEach(function (el, i) { el.classList.toggle("current", i === scene); });
        counter.textContent = String(scene + 1).padStart(2, "\u00a0") + " / " + (LAST + 1) + " · swipe";
        previous.disabled = scene === 0;
        next.disabled = scene === LAST;
        fitHeight();
    }
    showScene();

    // ---- Putting it together ----

    const SCENES = [drawField, drawSum, null, null, drawStrings, drawPicked(5), drawDuality, drawCorrelator, drawMany, drawFlat];
    const zoomCaption = document.getElementById("story-zoom-caption"), flatCaption = document.getElementById("story-flat-caption"), manyCaption = document.getElementById("story-many-caption");
    const screen = Fig.sharpCanvas(canvas, function () { draw(); });

    function draw() {
        const ctx = screen.ctx, w = screen.width;
        if (!w) return;
        ctx.clearRect(0, 0, w, w);
        ctx.lineJoin = "round";
        const seen = function (i) { return smooth(1 - 2 * Math.abs(progress - i)); };
        SCENES.forEach(function (scene, i) {
            const vis = i === 0 && progress < 0 ? 1 : seen(i);
            if (scene && vis > 0) scene(ctx, w, vis, times[i]);
        });
        // Steps 3 and 4 share one grid: the masses fade, then the zoom begins.
        const vis = progress < 2 ? seen(2) : progress > 3 ? seen(3) : 1;
        if (vis > 0) {
            const zoomed = smooth((progress - 2.5) / 0.4);
            drawSpacetime(ctx, w, vis, 1 - smooth((progress - 2.1) / 0.5), zoomed > 0 ? zoomed * zoomLevel(times[3]) : null, zoomed > 0 ? times[3] + times[2] : times[2]);
        }
        ctx.globalAlpha = 1;
    }

    Fig.animateWhileVisible(canvas, function (dt) {
        progress += (scrollTarget() - progress) * Math.min(1, dt * 6);
        const now = Math.round(progress);
        if (now !== scene) { scene = now; showScene(); }
        times.forEach(function (_, i) { if (Math.abs(progress - i) < 0.55) times[i] += still ? 0 : dt; else if (i !== 2) times[i] = 0; });
        Object.keys(lists).forEach(function (i) { lists[i].since += dt; });
        manyCaption.textContent = collapsed(times[8]) > 0.5 ? "one short formula; reorder the numbers to get the rest" : "all " + drawings.length + " diagrams";
        flatCaption.textContent = "zoomed in ×" + flatZoom(times[9]).toFixed(1);
        const power = Math.round(35 * zoomLevel(times[3]));
        zoomCaption.innerHTML = "width of the view: " + (power ? "10<sup>−" + power + "</sup> metres" : "1 metre");
        draw();
    });
})();
