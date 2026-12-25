// Homepage background: a particle collider.
//
// Two bunches of particles meet at the centre of a barrel-shaped detector. The debris comes out
// in narrow jets whose momenta add up to zero, as they must. Charged particles curve in the
// detector's magnetic field along exact helices: fast ones run nearly straight, slow ones curl up.
// When a particle reaches the wall its energy is shown as a red bar.
//
// These are the events that scattering amplitudes predict: two particles in, two to six out.
//
// Scrolling tells the story of a discovery. One collision, close up. The camera swings round to look
// along the beam, the view physicists use to read an event. Then the wall of the detector is cut open
// and rolled out flat, and collision after collision is counted on it: a smoothly falling background,
// and, once there are enough, a bump that should not be there. A new particle.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage;

    const BINS = 32, LENGTH = 1.95, CYCLE = 7.2, HIT = 0.9, SPEED = 1.05;
    // Jets of each event: [angle, energy, slope along the beam]. One more jet balances the rest.
    const EVENTS = [
        [[0.4, 1, 0.5]],
        [[0.2, 1, 0.3], [2.5, 0.85, -0.6]],
        [[1.0, 1, -0.3], [2.6, 0.7, 0.8], [4.0, 0.8, 0.1]],
        [[5.2, 1, -0.7]],
        [[0.1, 0.9, 0.7], [1.3, 0.6, -0.4], [2.7, 0.9, 0.2], [3.7, 0.5, -0.9]],
        [[1.9, 1, 0.1], [3.9, 0.9, 0.6]],
        [[0.5, 0.7, -0.2], [1.6, 0.7, 0.9], [2.6, 0.6, -0.8], [3.6, 0.7, 0.3], [4.9, 0.5, 0]],
    ];

    // Everything random about event n is fixed by n, so it stays put from frame to frame.
    function dice(seed) {
        let s = (seed * 9301 + 49297) % 233280;
        return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    }
    function path(curl, phi, slope) { // curl = signed radius of the circle seen along the beam
        const pts = [], total = Math.abs(curl) < 0.55 ? 5.5 * Math.abs(curl) + 0.5 : 9;
        for (let s = 0; s <= total; s += 0.035) {
            const x = curl * (Math.sin(phi + s / curl) - Math.sin(phi)), y = -curl * (Math.cos(phi + s / curl) - Math.cos(phi));
            pts.push([x, y, s * slope]);
            if (Math.hypot(x, y) >= 1) return { pts: pts, hits: true };
            if (Math.abs(s * slope) > LENGTH) break;
        }
        return { pts: pts, hits: false };
    }
    let made = null;
    function event(n) {
        if (made && made.n === n) return made;
        const roll = dice(n * 7 + 3), spin = roll() * 6.283;
        const jets = EVENTS[n % EVENTS.length].map(function (j) { return j.slice(); });
        let px = 0, py = 0;
        jets.forEach(function (j) { px += j[1] * Math.cos(j[0]); py += j[1] * Math.sin(j[0]); });
        jets.push([Math.atan2(-py, -px), Math.hypot(px, py), -0.7 * jets[0][2]]);
        const tracks = [];
        jets.forEach(function (j) {
            const count = 4 + Math.floor(3 * j[1] + roll());
            for (let i = 0; i < count; i++) {
                const side = i % 2 ? 1 : -1, share = i ? 0.25 + 0.6 * roll() : 1;
                const t = path(side * (0.75 + 3.2 * share * j[1]), j[0] + spin + side * 0.16 * roll() * (i ? 1 : 0.2), j[2] + 0.22 * (roll() - 0.5));
                t.lead = i < 2; t.energy = share * j[1];
                tracks.push(t);
            }
        });
        for (let i = 0; i < 9; i++) { // soft particles that curl up
            const t = path((i % 2 ? 1 : -1) * (0.13 + 0.33 * roll()), 6.283 * roll(), 1.0 * (roll() - 0.5));
            t.soft = true; tracks.push(t);
        }
        made = { n: n, tracks: tracks };
        return made;
    }

    function draw(ctx, view, clock, colours) {
        const u = view.u, flat = S.smooth((view.p - 0.05) / 0.65), o = view.opacity * (1 - S.smooth(view.p / 0.3)), ink = S.inker(ctx);
        if (view.p > 0) discovery();
        if (o < 0.01) return;
        const yaw = 0.05 * clock, elev = S.mix(0.42, Math.PI / 2, u);
        const point = S.camera({
            cx: view.cx, cy: view.cy, yaw: yaw, elev: elev, roll: S.mix(1.42, 0, u),
            dist: S.mix(8, 5, u), scale: S.mix(2.1, 0.72, S.smooth(u * 1.15)) * view.R,
        });
        const cut = S.mix(9, 0.25, u); // looking along the beam, the near half is cut away
        function at(x, y, z) {
            const q = point(x, y, z);
            if (!q) return null;
            const r = Math.hypot(x, y) + 1e-6, near = -(x * Math.sin(yaw) + y * Math.cos(yaw)) / r;
            q[3] = S.mix(S.mix(0.35, 1, S.smooth(0.5 + 0.8 * near)), S.mix(0.45, 1, S.smooth(1 + z / 2.4)), u) * (1 - S.smooth((z - cut) / 0.5));
            return q;
        }

        // The detector: three nested barrels, the outer one with end wheels.
        function circle(r, z, alpha, width) {
            const pts = [];
            for (let i = 0; i <= 72; i++) pts.push(at(r * Math.cos((i / 72) * 2 * Math.PI), r * Math.sin((i / 72) * 2 * Math.PI), z));
            ink.line(pts, colours.ink, width || 0.8, alpha * o);
        }
        for (let i = -6; i <= 6; i++) circle(1, (i / 6) * LENGTH, Math.abs(i) === 6 || i === 0 ? 0.7 : 0.36, Math.abs(i) === 6 ? 1.1 : 0.8);
        for (let i = -3; i <= 3; i++) { circle(0.62, (i / 3) * 1.45, 0.24); circle(0.28, (i / 3) * 0.9, 0.26); }
        for (let k = 0; k < 32; k++) {
            const x = Math.cos((k / 32) * 2 * Math.PI), y = Math.sin((k / 32) * 2 * Math.PI), pts = [];
            for (let i = 0; i <= 12; i++) pts.push(at(x, y, S.mix(-LENGTH, LENGTH, i / 12)));
            ink.line(pts, colours.ink, 0.7, 0.24 * o);
            if (k % 2 === 0) [-LENGTH, LENGTH].forEach(function (z) { ink.line([at(0.28 * x, 0.28 * y, z), at(x, y, z)], colours.ink, 0.7, 0.24 * o); });
        }
        const beam = [];
        for (let i = 0; i <= 40; i++) { const z = S.mix(-3.6, 3.6, i / 40), q = at(0, 0, z); if (q) q[3] = (1 - Math.abs(z) / 3.6) * (1 - S.smooth((z - cut) / 0.5)); beam.push(q); }
        ink.line(beam, colours.ink, 0.8, 0.5 * o);
        ink.flush();

        const n = Math.floor(clock / CYCLE), age = clock - n * CYCLE;
        ctx.fillStyle = colours.accent;
        if (age < HIT) { // the two bunches coming in
            const d = (1 - age / HIT) * 3.6;
            for (let i = 0; i < 7; i++) [1, -1].forEach(function (side) {
                const z = side * (d + 0.055 * i), q = at(0.02 * Math.sin(5 * i), 0.02 * Math.cos(7 * i), z);
                if (q) S.glow(ctx, q, 2.2, o * (1 - i / 9) * S.smooth((3.6 - Math.abs(z)) / 0.8) * (1 - S.smooth((z - cut) / 0.5)));
            });
            return;
        }
        const since = age - HIT, alive = 1 - S.smooth((age - 5.3) / 1.5), a = o * alive;
        const flash = Math.max(0, 1 - since / 0.6), middle = point(0, 0, 0);
        S.glow(ctx, middle, 2.5 + 7 * flash, a);
        if (since < 1.1) circle(since * 1.0, 0, 0.8 * (1 - since / 1.1), 1.2);

        event(n).tracks.forEach(function (t) {
            const speed = t.soft ? 0.55 * SPEED : SPEED, shown = Math.min(t.pts.length, Math.floor((since * speed) / 0.035) + 1);
            const pts = [];
            for (let i = 0; i < shown; i++) pts.push(at(t.pts[i][0], t.pts[i][1], t.pts[i][2]));
            ink.line(pts, t.lead ? colours.accent : colours.ink, t.lead ? 1.6 : 1, (t.lead ? 0.95 : t.soft ? 0.55 : 0.75) * a);
            const last = t.pts[shown - 1];
            if (shown < t.pts.length) { if (t.lead && pts[shown - 1]) S.glow(ctx, pts[shown - 1], 2.2, a * pts[shown - 1][3]); return; }
            if (!t.hits) return;
            // energy left in the wall
            const grown = S.smooth((since - (t.pts.length * 0.035) / speed) / 0.5), phi = Math.atan2(last[1], last[0]);
            for (let k = -1; k <= 1; k++) {
                const f = phi + 0.035 * k, h = 0.34 * t.energy * grown * (k ? 0.6 : 1);
                ink.line([at(1.03 * Math.cos(f), 1.03 * Math.sin(f), last[2]), at((1.03 + h) * Math.cos(f), (1.03 + h) * Math.sin(f), last[2])], colours.accent, 2.4, 0.85 * a);
            }
        });
        ink.flush();

        // The wall, cut open at the bottom and rolled out into the axis of a histogram.
        function discovery() {
            const lines = S.inker(ctx), seen = view.opacity * S.smooth(view.p / 0.08), bend = Math.max(1e-4, 1 - flat);
            const size = S.mix(0.72, 0.29, S.smooth(flat * 1.8)) * view.R, base = S.mix(1, -1.5, flat), data = S.mix(0.16 * S.smooth(view.p / 0.2), 1, S.smooth((view.p - 0.15) / 0.8));
            const wall = function (s, up) { // s: distance along the wall, up: height above it
                const a = bend * s, r = 1 / bend;
                return [view.cx + size * (r + up) * Math.sin(a), view.cy - size * (base - r + (r + up) * Math.cos(a)), 0, 1];
            };
            const across = function (from, to, up) { const pts = []; const steps = Math.ceil(20 * (to - from)); for (let k = 0; k <= steps; k++) pts.push(wall(S.mix(from, to, k / steps), up)); return pts; };
            const smoothly = function (x) { return 3.3 * Math.exp(-2.1 * x); }, bump = function (x) { return 1.75 * Math.exp(-Math.pow((x - 0.56) / 0.045, 2)); };
            const height = function (i) { // few events: ragged. Many: the true shape.
                const x = (i + 0.5) / BINS, rough = Math.sin(i * 12.9898) * 43758.5453, luck = 2 * (rough - Math.floor(rough)) - 1;
                return data * (smoothly(x) + bump(x) * S.smooth((data - 0.25) / 0.75)) * (1 + luck * S.mix(0.75, 0.07, Math.sqrt(data)));
            };
            lines.line(across(-Math.PI, 0, 0).concat(across(0, Math.PI, 0)), colours.ink, 1.3, 0.8 * seen);
            const wide = (2 * Math.PI) / BINS;
            for (let i = 0; i < BINS; i++) {
                const s = -Math.PI + i * wide, h = height(i), before = i ? height(i - 1) : 0, red = bump((i + 0.5) / BINS) > 0.12, colour = red ? colours.accent : colours.ink;
                lines.line([wall(s, 0), wall(s, 0.09)], colours.ink, 0.8, 0.5 * seen);
                if (h <= 0.002) continue;
                lines.line([wall(s, before), wall(s, h)].concat(across(s, s + wide, h)), colour, red ? 1.8 : 1.2, seen);
                for (let k = 1; k < 4; k++) lines.line([wall(s + (k * wide) / 4, 0), wall(s + (k * wide) / 4, h)], colour, 0.6, (red ? 0.6 : 0.28) * seen);
            }
            const guess = []; // what is expected without a new particle
            for (let k = 0; k <= 80; k++) guess.push(k % 4 === 3 ? null : wall(S.mix(-Math.PI, Math.PI, k / 80), data * smoothly(k / 80)));
            lines.line(guess, colours.ink, 1, 0.8 * seen * S.smooth((data - 0.5) / 0.3));
            lines.flush();
            // each new event drops into its place
            ctx.fillStyle = colours.accent;
            for (let m = 0; m < 5; m++) {
                const time = clock / 1.6 + m / 5, n = Math.floor(time), fall = time - n, rough = Math.sin((n * 5 + m) * 78.233) * 43758.5453, r = rough - Math.floor(rough);
                const i = Math.floor(BINS * (m % 2 ? 0.56 + 0.05 * (r - 0.5) : r * r)), h = height(i);
                S.glow(ctx, wall(-Math.PI + (i + 0.5) * wide, h + 1.3 * (1 - fall * fall)), 1.8, seen * S.smooth(data / 0.1) * S.smooth(fall / 0.2));
            }
            ctx.globalAlpha = 1;
        }
    }

    S.run(canvas, draw, { clearText: true });
})();
