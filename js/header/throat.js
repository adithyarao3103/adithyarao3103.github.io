// Homepage background: the throat that a stack of D3-branes makes in space, and the AdS inside it.
//
// The surface is the real one. Around the branes the metric is
//   ds^2 = H^(-1/2) dx_4^2 + H^(1/2) (dr^2 + r^2 dOmega_5^2),   H = 1 + L^4 / r^4,
// with r the distance from the branes. Each ring is the five-sphere at distance r, drawn with its
// true radius rho = (r^4 + L^4)^(1/4); going down the surface is true distance,
// dz^2 + drho^2 = H^(1/2) dr^2. Far away it is flat; close in it is a tube of radius L, AdS5 x S5.
// The mouth of the tube (red) stands in for the boundary of AdS, where the CFT lives.
//
// Scrolling is Maldacena's argument: the camera swings round to look straight down the throat, the
// flat region fades (at low energies only the throat is left), and what remains is AdS seen as a
// disk with the CFT on its rim. The disk is tiled by right-angled pentagons, all of the same size
// in AdS; they crowd towards the rim because the rim is infinitely far away.
// Scrolling on moves through the symmetries of AdS. Each is a conformal map of the rim that carries
// the inside along: w -> e^(i theta) (w - a) / (1 - conj(a) w).
//
// Witten diagrams play out one after another. Operators act on the rim, particles run in, interact
// and run out again. In the disk every line is an exact shortest path of AdS, and each interaction
// sends out a circle of light that never quite reaches the rim. In the side view the surface shakes.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, TWO_PI = 2 * Math.PI, FRONT = -Math.PI / 2;

    // ------------------------------------------------------------------
    // The surface, in units of L: { rho, z, nr, nz } at equal steps of the distance s along it,
    // going inwards. (nr, nz) is the direction at right angles to the surface.

    const DS = 0.03, S_MAX = 24;
    const table = [];
    let mouthS = 0, mouthZ = 0;
    (function build() {
        let r = 14, rho = Math.pow(r ** 4 + 1, 0.25), z = 0, s = 0, next = 0;
        while (s < S_MAX) {
            const step = r * 0.0015, rm = r - step / 2;
            const slope = rm ** 3 / Math.pow(rm ** 4 + 1, 0.75);
            const dz = Math.sqrt(Math.max(0, Math.sqrt(1 + 1 / rm ** 4) - slope * slope)) * step;
            const newRho = Math.pow((r - step) ** 4 + 1, 0.25), ds = Math.hypot(dz, newRho - rho);
            if (s >= next) { table.push({ rho: rho, z: z, nr: dz / ds, nz: (rho - newRho) / ds }); next += DS; }
            if (r > 1 && r - step <= 1) { mouthS = s; mouthZ = z; }
            r -= step; rho = newRho; z += dz; s += ds;
        }
    })();
    const MOUTH = Math.pow(2, 0.25); // radius of the mouth, r = L
    function atLength(s) {
        const x = Math.min(table.length - 1.001, Math.max(0, s / DS)), i = Math.floor(x), f = x - i, a = table[i], b = table[i + 1];
        return { rho: S.mix(a.rho, b.rho, f), z: S.mix(a.z, b.z, f), nr: S.mix(a.nr, b.nr, f), nz: S.mix(a.nz, b.nz, f) };
    }

    // ------------------------------------------------------------------
    // The AdS disk. Points are kept as [x, y, t] with t^2 - x^2 - y^2 = 1, where straight lines are
    // simple; the disk point is (x, y) / (1 + t). Points on the rim are [cos, sin, 1].

    function inner(a, b) { return a[0] * b[0] + a[1] * b[1] - a[2] * b[2]; }
    function toDisk(X) { return [X[0] / (1 + X[2]), X[1] / (1 + X[2])]; }
    function fromDisk(r, phi) { const k = 2 / (1 - r * r); return [k * r * Math.cos(phi), k * r * Math.sin(phi), k - 1]; }

    // The tiling {5,4}: pentagons, four at each corner. Its edges join up into whole shortest paths,
    // found by reflecting the five sides of the middle pentagon in one another.
    const tiling = (function () {
        const c = Math.SQRT1_2 / Math.sin(Math.PI / 5), sh = Math.sqrt(c * c - 1), lines = [], seen = {};
        function add(n) {
            if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
            const key = n.map(function (x) { return Math.round(x * 100); }).join();
            if (seen[key] || n[2] > 26) return;
            seen[key] = true;
            lines.push(n);
        }
        for (let k = 0; k < 5; k++) add([c * Math.cos((k * TWO_PI) / 5 + 0.3), c * Math.sin((k * TWO_PI) / 5 + 0.3), sh]);
        for (let i = 0; i < lines.length; i++) for (let k = 0; k < 5; k++) {
            const m = lines[k], d = 2 * inner(lines[i], m);
            add([lines[i][0] - d * m[0], lines[i][1] - d * m[1], lines[i][2] - d * m[2]]);
        }
        return lines.map(function (n) { // sample each from end to end
            const mid = Math.atan2(n[1], n[0]), half = Math.acos(n[2] / Math.hypot(n[0], n[1]));
            const A = [Math.cos(mid - half), Math.sin(mid - half), 1], B = [Math.cos(mid + half), Math.sin(mid + half), 1];
            const norm = Math.sqrt(-2 * inner(A, B)), pts = [[A[0], A[1]]], far = half < 0.25 ? 3 : 4.5, count = half < 0.25 ? 10 : 30;
            for (let i = 0; i <= count; i++) {
                const t = S.mix(-far, far, i / count), p = Math.exp(-t) / norm, q = Math.exp(t) / norm;
                pts.push(toDisk([p * A[0] + q * B[0], p * A[1] + q * B[1], p + q]));
            }
            pts.push([B[0], B[1]]);
            return pts;
        });
    })();

    // ------------------------------------------------------------------
    // The processes. Fields and their allowed interactions (supergravity on AdS5 x S5):
    //   phi  scalar   (plain line)         <-> chiral primary operators
    //   A    gauge    (wavy line)          <-> R-symmetry currents
    //   h    graviton (double wavy line)   <-> the stress tensor
    // Vertices used: h phi phi, h A A, h h h, A phi phi, A A A, phi phi phi, phi^4 and A^4.
    //
    // Twenty four-point diagrams placed by hand. Angles in degrees as seen in the disk (0 = right,
    // 90 = bottom); r0, r1 come in, r2, r3 go out. v: vertices [angle, depth 0 (shallow) .. 1 (deep)],
    // or "centre". lines: [from, to, field, bend], bend = +1 / -1 for the two halves of a loop.

    function exchange(rim, v, a, x, b) {
        return { rim: rim, v: v, lines: [["r0", "v0", a], ["r1", "v0", a], ["v0", "v1", x], ["v1", "r2", b], ["v1", "r3", b]] };
    }
    function contact(rim, f) {
        return { rim: rim, v: ["centre"], lines: [["r0", "v0", f], ["r1", "v0", f], ["v0", "r2", f], ["v0", "r3", f]] };
    }
    function loop(rim, v, f) {
        return { rim: rim, v: v, lines: [["r0", "v0", f], ["r1", "v0", f], ["v0", "v1", f, 1], ["v0", "v1", f, -1], ["v1", "r2", f], ["v1", "r3", f]] };
    }
    const DIAGRAMS = [
        // scalars scattering by exchanging a graviton, a scalar, a gauge field
        exchange([205, 155, 335, 25], [[180, 0.5], [0, 0.5]], "phi", "h", "phi"),
        exchange([220, 140, 320, 40], [[180, 0.6], [0, 0.6]], "phi", "phi", "phi"),
        exchange([230, 165, 345, 50], [[197, 0.5], [17, 0.5]], "phi", "A", "phi"),
        exchange([215, 155, 335, 25], [[185, 0.25], [5, 0.8]], "phi", "phi", "phi"),
        exchange([240, 170, 350, 60], [[205, 0.5], [25, 0.5]], "phi", "h", "phi"),
        // gauge fields scattering
        exchange([200, 160, 340, 20], [[180, 0.35], [0, 0.35]], "A", "A", "A"),
        exchange([215, 150, 330, 30], [[183, 0.55], [358, 0.55]], "A", "h", "A"),
        exchange([205, 150, 330, 35], [[178, 0.8], [2, 0.3]], "A", "A", "A"),
        // gravitons scattering
        exchange([195, 130, 310, 15], [[162, 0.5], [342, 0.5]], "h", "h", "h"),
        // one kind turning into another
        exchange([210, 150, 330, 30], [[180, 0.5], [0, 0.5]], "phi", "h", "A"),
        exchange([225, 160, 340, 45], [[192, 0.55], [12, 0.55]], "phi", "A", "A"),
        exchange([200, 145, 325, 20], [[172, 0.5], [352, 0.5]], "A", "h", "h"),
        exchange([190, 135, 315, 10], [[162, 0.45], [342, 0.45]], "A", "h", "phi"),
        exchange([220, 155, 335, 40], [[188, 0.6], [8, 0.6]], "phi", "h", "h"),
        // contacts
        contact([215, 145, 325, 35], "phi"),
        contact([235, 125, 305, 55], "A"),
        contact([200, 160, 340, 20], "phi"),
        // one loop
        loop([205, 155, 335, 25], [[180, 0.45], [0, 0.45]], "phi"),
        loop([220, 145, 325, 40], [[182, 0.55], [2, 0.55]], "A"),
        loop([210, 160, 340, 30], [[185, 0.35], [5, 0.35]], "phi"),
    ];

    const T_IN = 1.8, T_MID = 1.1, T_OUT = 1.8, T_HOLD = 1.2, T_FADE = 1.4, NPTS = 60;

    function angleDiff(a, b) { const d = (((b - a) % TWO_PI) + TWO_PI) % TWO_PI; return d > Math.PI ? d - TWO_PI : d; }

    // A point has a place on the throat (side: angle, s) and a place in the disk (phi, r; X).
    // The side view keeps everything on the front of the throat, so nothing hides behind it.
    function newProcess(start) {
        const d = DIAGRAMS[Math.floor(Math.random() * DIAGRAMS.length)], turn = Math.random() * TWO_PI, points = {};
        function make(deg, depth, rim) {
            const canon = (-deg * Math.PI) / 180, phi = canon + turn, side = FRONT + 0.62 * angleDiff(FRONT, canon);
            return { rim: rim, side: side, phi: phi, s: rim ? mouthS : mouthS + 0.45 + 0.75 * depth,
                     X: rim ? [Math.cos(phi), Math.sin(phi), 1] : fromDisk(S.mix(0.62, 0.22, depth), phi) };
        }
        d.rim.forEach(function (deg, i) { points["r" + i] = make(deg, 0, true); });
        d.v.forEach(function (v, i) {
            const p = v === "centre" ? make(90, 0.9, false) : make(v[0], v[1], false);
            if (v === "centre") p.X = [0, 0, 1];
            points["v" + i] = p;
        });
        const lines = d.lines.map(function (l) {
            const a = points[l[0]], b = points[l[1]], stage = a.rim ? 0 : b.rim ? 2 : 1;
            return { a: a, b: b, field: l[2], stage: stage, bend: l[3] || 0, disk: diskLine(a, b, l[3] || 0) };
        });
        const mid = lines.some(function (l) { return l.stage === 1; });
        const begins = [0, T_IN, T_IN + (mid ? T_MID : 0)], end = begins[2] + T_OUT;
        // What shakes the surface, and when.
        const last = points[mid ? "v1" : "v0"];
        const events = [
            { t: 0, p: points.r0, size: 0.6 }, { t: 0, p: points.r1, size: 0.6 }, { t: T_IN, p: points.v0, size: 1 },
            { t: end, p: points.r2, size: 0.6 }, { t: end, p: points.r3, size: 0.6 },
        ];
        if (mid) events.push({ t: begins[2], p: last, size: 1 });
        return { start: start, begins: begins, lengths: [T_IN, T_MID, T_OUT], end: end, lines: lines, events: events };
    }

    // Shortest path in AdS between two points, either of which may be on the rim.
    function diskLine(a, b, bend) {
        const flip = a.rim, P = flip ? b.X : a.X, Q = flip ? a.X : b.X, toRim = flip || b.rim;
        const c = -inner(P, Q), length = toRim ? 5.5 : Math.acosh(Math.max(1, c)), pts = [];
        const U = toRim ? Q.map(function (q, i) { return q / c - P[i]; })
                        : Q.map(function (q, i) { return (q - c * P[i]) / Math.sinh(length); });
        for (let k = 0; k <= NPTS; k++) {
            const t = (length * k) / NPTS, ch = Math.cosh(t), si = Math.sinh(t);
            pts.push(toDisk([ch * P[0] + si * U[0], ch * P[1] + si * U[1], ch * P[2] + si * U[2]]));
        }
        if (bend) {
            const A = pts[0], B = pts[NPTS], dx = B[0] - A[0], dy = B[1] - A[1];
            pts.forEach(function (q, k) { const h = 0.22 * bend * Math.sin((Math.PI * k) / NPTS); q[0] -= h * dy; q[1] += h * dx; });
        }
        return flip ? pts.reverse() : pts;
    }

    let process = null;

    // ------------------------------------------------------------------

    function draw(ctx, view, clock, colours) {
        const u = view.u, o = view.opacity, ink = S.inker(ctx);
        const inside = S.smooth((u - 0.5) / 0.45);  // 0: the throat, 1: the AdS disk
        const yaw = 0.03 * clock + 1.5 * u;

        // Next process once the last has completely faded.
        if (process === null) process = newProcess(clock);
        let age = clock - process.start;
        if (age > process.end + T_HOLD + T_FADE || age < -1) { process = newProcess(clock + 0.5); age = -0.5; }
        const alive = o * (1 - S.smooth((age - process.end - T_HOLD) / T_FADE));

        const point = S.camera({
            cx: view.cx, cy: view.cy, elev: S.mix(0.4, Math.PI / 2, u),
            scale: S.mix(0.62 * view.R, view.R / MOUTH, u), dist: S.mix(12, 4.5, u),
        });
        const focus = S.mix(mouthZ + 0.62, mouthZ, u);
        const edge = S.mix(7.5, 1.5, S.smooth(u * 1.25));         // how much flat space is shown
        const deep = mouthS + S.mix(2.1, 6, u);

        // As the camera swings, points slide round the throat to the angles they have in the disk,
        // so they stay on the rim all the way.
        const slide = S.smooth(u / 0.55);
        function sideAngle(p) { return p.side + angleDiff(p.side, p.phi) * slide; }

        // Shaking: slow waves rolling in from far away, and a splash from each event.
        const live = process.events.filter(function (e) { return age > e.t && age < e.t + 3.2; });
        function shake(s, rho, phi) {
            let h = 0.15 * Math.cos(2.1 * s - 1.5 * clock + 0.8 * Math.cos(2 * phi + 0.2 * clock)) * S.smooth((rho - 1.15) / 1.6);
            for (let i = 0; i < live.length; i++) {
                const e = live[i], since = age - e.t;
                const d = Math.hypot(s - e.p.s, rho * angleDiff(sideAngle(e.p), phi)), behind = 1.7 * since - d;
                if (behind > 0) h += 0.16 * e.size * S.smooth(behind / 0.3) * Math.exp(-0.9 * d - 0.75 * since) * Math.sin(7 * behind);
            }
            return h;
        }
        function on(s, phi, strength) {
            const p = atLength(s), h = shake(s, p.rho, phi), rho = p.rho + h * p.nr;
            const q = point(rho * Math.cos(phi), rho * Math.sin(phi), focus - p.z - h * p.nz);
            if (!q) return null;
            // On the tube the far side is faint; out in flat space nothing is hidden.
            const tube = p.nr, facing = S.smooth(0.5 - 0.9 * Math.sin(phi));
            q[3] = strength * S.mix(1, S.mix(0.3, 1, facing), tube * (1 - u))
                 * S.smooth((edge - p.rho) / (0.7 * edge)) * (1 - S.smooth((s - deep + 1.3) / 1.3));
            return q;
        }

        // The surface.
        const mesh = o * (1 - inside);
        if (mesh > 0.01) {
            const gap = 0.2, flow = (clock * 0.07 + 5 * u) % gap;
            for (let s = flow; s < deep; s += gap) {
                if (atLength(s).rho > edge) continue;
                const pts = [];
                for (let k = 0; k <= 96; k++) pts.push(on(s, (k / 96) * TWO_PI, 1));
                ink.line(pts, colours.ink, 0.85, 0.5 * mesh);
            }
            for (let m = 0; m < 44; m++) {
                const phi = (m / 44) * TWO_PI + yaw, pts = [];
                for (let k = 0; k <= 80; k++) pts.push(on((deep * k) / 80, phi, 1));
                ink.line(pts, colours.ink, 0.7, 0.24 * mesh);
            }
        }

        // The symmetry of AdS of the moment: a slow drift, and a larger move as you scroll.
        const size = 0.1 * Math.sin(0.23 * clock) + 0.5 * Math.sin(Math.PI * 0.85 * view.p), dir = 0.9 + 0.11 * clock + 1.2 * view.p;
        const ax = inside * size * Math.cos(dir), ay = inside * size * Math.sin(dir), theta = 0.035 * clock + 2.4 * view.p;
        const ct = Math.cos(theta * inside), st = Math.sin(theta * inside);
        function moved(w) {
            const nx = w[0] - ax, ny = w[1] - ay, dx = 1 - ax * w[0] - ay * w[1], dy = ay * w[0] - ax * w[1], dd = dx * dx + dy * dy;
            const x = (nx * dx + ny * dy) / dd, y = (ny * dx - nx * dy) / dd;
            return [x * ct - y * st, x * st + y * ct];
        }
        function place(w) { const m = moved(w); return [view.cx + view.R * m[0], view.cy - view.R * m[1], 0, 1, m]; }

        // The tiling opens from the middle outwards.
        if (inside > 0) {
            const reach = 1.5 * inside, tiles = new Path2D();
            tiling.forEach(function (line) {
                const pts = line.map(place);
                pts.forEach(function (q, i) {
                    const r = Math.hypot(q[4][0], q[4][1]);
                    q[3] = S.smooth((reach - r) / 0.45) * S.mix(1, 0.45, S.smooth((r - 0.55) / 0.45));
                    if (i) tiles.lineTo(q[0], q[1]); else tiles.moveTo(q[0], q[1]);
                });
                // close along the rim; overlapping regions then alternate, which colours the tiles like a chessboard
                const a = pts[0], b = pts[pts.length - 1];
                tiles.arc(view.cx, view.cy, view.R, Math.atan2(b[1] - view.cy, b[0] - view.cx), Math.atan2(a[1] - view.cy, a[0] - view.cx), false);
                ink.line(pts, colours.ink, 0.85, 0.6 * o);
            });
            ctx.fillStyle = colours.ink;
            ctx.globalAlpha = 0.07 * o * S.smooth((inside - 0.4) / 0.6);
            ctx.fill(tiles, "evenodd");
        }
        ink.flush();

        // The mouth of the throat, which becomes the rim of AdS.
        const rim = [];
        for (let k = 0; k <= 120; k++) {
            const phi = (k / 120) * TWO_PI, q = on(mouthS, phi, 1);
            rim.push([S.mix(q[0], view.cx + view.R * Math.cos(phi), inside), S.mix(q[1], view.cy - view.R * Math.sin(phi), inside), 0, S.mix(Math.max(0.4, q[3]), 1, inside)]);
        }
        ink.line(rim, colours.accent, 1.5, 0.9 * o);

        // Circles of light spreading through AdS from each interaction.
        if (inside > 0.5) process.events.forEach(function (e) {
            const since = age - e.t;
            if (e.p.rim || since < 0 || since > 2.6) return;
            const X = e.p.X, r0 = Math.hypot(X[0], X[1]), d = 1.5 * since, ch = Math.cosh(d), sh = Math.sinh(d);
            const c = r0 > 1e-6 ? X[0] / r0 : 1, s = r0 > 1e-6 ? X[1] / r0 : 0, pts = [];
            for (let k = 0; k <= 72; k++) {
                const a = (k / 72) * TWO_PI, along = sh * Math.cos(a), across = sh * Math.sin(a);
                const x = ch * r0 + along * X[2], t = ch * X[2] + along * r0;   // circle about the origin, carried to X
                pts.push(place(toDisk([x * c - across * s, x * s + across * c, t])));
            }
            ink.line(pts, colours.accent, 1.1, 0.6 * (1 - since / 2.6) * alive * inside);
        });

        // The process itself.
        function sideLine(l) {
            const pts = [], dphi = angleDiff(sideAngle(l.a), sideAngle(l.b));
            for (let k = 0; k <= NPTS; k++) {
                const t = k / NPTS;
                let s, phi;
                if (l.stage === 1) {
                    s = S.mix(l.a.s, l.b.s, t) + 0.28 * Math.sin(Math.PI * t) * (1 + 1.3 * l.bend);
                    phi = sideAngle(l.a) + dphi * t;
                } else {
                    const x = l.stage === 0 ? t : 1 - t, rimP = l.stage === 0 ? l.a : l.b, v = l.stage === 0 ? l.b : l.a;
                    s = mouthS + (v.s - mouthS) * (1 - (1 - x) * (1 - x));
                    phi = sideAngle(rimP) + angleDiff(sideAngle(rimP), sideAngle(v)) * x * x;
                }
                pts.push(on(s, phi, 1));
            }
            return pts;
        }
        function wavy(pts, offset, height) { // shift sideways, with waves of fixed length on screen
            let run = 0;
            return pts.map(function (q, k) {
                const a = pts[Math.max(0, k - 1)], b = pts[Math.min(NPTS, k + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
                if (k) run += Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]);
                const off = offset + height * Math.min(1, k / 5, (NPTS - k) / 5) * Math.sin(run / 2.6);
                return [q[0] - (off * (b[1] - a[1])) / len, q[1] + (off * (b[0] - a[0])) / len, 0, 1];
            });
        }
        // Resample to even steps on screen, so particles keep a steady speed and waves are smooth.
        function even(pts) {
            const at = [0];
            for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
            const out = [], total = at[at.length - 1] || 1;
            for (let k = 0, i = 1; k <= NPTS; k++) {
                const x = (total * k) / NPTS;
                while (i < at.length - 1 && at[i] < x) i++;
                const f = (x - at[i - 1]) / ((at[i] - at[i - 1]) || 1);
                out.push([S.mix(pts[i - 1][0], pts[i][0], f), S.mix(pts[i - 1][1], pts[i][1], f), 0, 1]);
            }
            return out;
        }
        ctx.fillStyle = colours.accent;
        const glows = [];
        process.lines.forEach(function (l) {
            const growth = Math.min(1, (age - process.begins[l.stage]) / process.lengths[l.stage]);
            if (growth <= 0) return;
            const side = inside < 1 ? sideLine(l) : null, disk = inside > 0 ? l.disk.map(place) : null;
            const pts = even(!side ? disk : !disk ? side : side.map(function (q, k) { return [S.mix(q[0], disk[k][0], inside), S.mix(q[1], disk[k][1], inside)]; }));
            const x = growth * NPTS, n = Math.floor(x);
            const strands = l.field === "h" ? [wavy(pts, -1.6, 2.2), wavy(pts, 1.6, 2.2)] : l.field === "A" ? [wavy(pts, 0, 2.8)] : [pts];
            strands.forEach(function (strand) {
                const part = strand.slice(0, n + 1);
                if (n < NPTS) part.push([S.mix(strand[n][0], strand[n + 1][0], x - n), S.mix(strand[n][1], strand[n + 1][1], x - n), 0, 1]);
                part.forEach(function (q, k) { q[3] = 0.72 + 0.28 * Math.exp((k - part.length) / 10); });
                ink.line(part, colours.accent, l.field === "h" ? 1.1 : 1.5, alive);
            });
            if (l.stage === 0) glows.push([pts[0], 3.4]);
            if (l.stage === 2 && growth >= 1) glows.push([pts[NPTS], 3.4]);
            if (l.stage > 0) glows.push([pts[0], 2.4]);
            if (growth < 1) glows.push([[S.mix(pts[n][0], pts[n + 1][0], x - n), S.mix(pts[n][1], pts[n + 1][1], x - n)], 3]);
            // a flash where they meet
            const since = age - process.begins[l.stage];
            if (l.stage > 0 && since < 0.6) glows.push([pts[0], 2.4 + 4 * (1 - since / 0.6)]);
        });
        ink.flush();
        glows.forEach(function (g) { S.glow(ctx, g[0], g[1], alive); });
    }

    S.run(canvas, draw);
})();
