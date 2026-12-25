// Homepage background: strings joining and splitting.
//
// Two closed strings come in from the left, join into one, and split again. The surface is
// what they sweep out. At time t the strings are the curve
//   w^2 = a(t)^2 + b(t)^2 e^(i theta)
// in the plane across the time axis: two separate loops when |a|^2 > b^2, one loop when it is less,
// so joining and splitting happen smoothly, with no special point where the interaction sits.
//
// Scrolling first shrinks the strings to points: the surface becomes a Feynman diagram. Then they
// swell again and the middle opens into a loop, and further down into two: the successive quantum
// corrections, one surface for each order.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;
    const S = Stage, END = 3.2, STEP = 0.09, AROUND = 24, SMOOTH = 96;

    function rootNear(re, im, last) { // square root of re + i im, on the side nearest `last`
        const m = Math.hypot(re, im), x = Math.sqrt(Math.max(0, (m + re) / 2));
        const y = (im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (m - re) / 2));
        return last && x * last[0] + y * last[1] < 0 ? [-x, -y] : [x, y];
    }

    function draw(ctx, view, clock, colours) {
        const u = view.u, p = view.p;
        canvas.style.opacity = view.opacity.toFixed(3);
        const thin = Math.exp(-Math.pow((u - 0.52) / 0.16, 2));
        const one = S.smooth((u - 0.62) / 0.36), two = S.smooth((p - 0.15) / 0.6);
        const tube = S.mix(S.mix(0.36, S.mix(0.235, 0.175, two), S.smooth((u - 0.5) * 2)), 0.018, thin);
        const scale = S.mix(1.45, S.mix(0.35, 0.34, two), S.smooth(u * 1.3)) * view.R;
        const point = S.camera({
            cx: view.cx, cy: view.cy, dist: 10, scale: scale, roll: -0.1 + 0.25 * u,
            elev: 0.42 + 0.14 * Math.sin(0.21 * clock) + 0.25 * u, yaw: 0.36 * Math.sin(0.16 * clock + 0.6) + 0.5 * p,
        });
        const paint = S.wire(ctx, colours);

        // Three groups of strings on their way through, each in its own vibration. The vibration runs
        // along the surface with them: that surface is their history.
        const groups = [0, 1, 2].map(function (k) { return { t: -END + 2 * END * ((clock / 11 + k / 3) % 1), mode: 2 + k, speed: 5 + 1.5 * k }; });
        function shaking(t, th) {
            let h = 0;
            groups.forEach(function (g) {
                const d = t - g.t, near = Math.exp(-(d > 0 ? 14 : 2.2) * d * d);
                if (near > 0.01) h += near * (Math.cos(g.mode * th + g.speed * clock + 5 * d) + 0.6 * Math.cos((g.mode + 1) * th - g.speed * clock + 5 * d));
            });
            return 1 + 0.17 * h * (1 - thin);
        }

        function bump(t, middle, width) { const x = (t - middle) / width; return Math.sqrt(Math.max(0, 1 - x * x)); }
        const legsFrom = S.mix(S.mix(0.8, 1.35, one), 1.9, two), shift = 0.95 * two;
        function slice(t) {
            const legs = 0.68 * Math.max(0, Math.abs(t) - legsFrom);
            const h1 = 0.86 * one * bump(t, -shift, S.mix(0.95, 0.72, two)), h2 = 0.8 * two * bump(t, shift, 0.72);
            const A2 = legs * legs + h1 * h1 + h2 * h2;
            const twist = Math.PI + 1.2 * Math.tanh(1.2 * t) * Math.sin(0.13 * clock + 0.9) * (1 - 0.7 * one);
            return { re: A2 * Math.cos(twist), im: A2 * Math.sin(twist), b2: Math.hypot((1.4 * tube) ** 2, 2 * Math.sqrt(A2) * tube), A2: A2 };
        }
        function fade(t) { return S.smooth((END - Math.abs(t)) / 0.9); }
        // The strings at time t: once round one loop, then once round the other (or twice round a single one).
        function round(t) {
            const s = slice(t), out = [];
            [1, -1].forEach(function (side) {
                const start = s.b2 * shaking(t, 0);
                let w = rootNear(s.re + start, s.im, null);
                w = [side * w[0], side * w[1]];
                for (let j = 0; j <= SMOOTH; j++) {
                    const th = (j / SMOOTH) * 2 * Math.PI, b2 = s.b2 * shaking(t, th);
                    w = rootNear(s.re + b2 * Math.cos(th), s.im + b2 * Math.sin(th), w);
                    const q = point(t, w[0], w[1]);
                    q[3] = fade(t);
                    out.push(q);
                }
            });
            return out;
        }

        // The surface; its lines run along with time.
        // Strip by strip: each point is joined to the nearer of the two square roots in the next
        // slice, so the mesh follows the surface through the places where strings join or split.
        const flow = (0.2 * clock) % (6 * STEP);
        function roots(t, near) {
            const s = slice(t), out = [];
            for (let j = 0; j <= AROUND; j++) {
                const th = (j / AROUND) * 2 * Math.PI, b2 = s.b2 * shaking(t, th);
                out.push(rootNear(s.re + b2 * Math.cos(th), s.im + b2 * Math.sin(th), near ? near[j] : out[j - 1]));
            }
            return out;
        }
        function shown(t, ws, side) {
            return ws.map(function (w) { const q = point(t, side * w[0], side * w[1]); q[3] = fade(t); return q; });
        }
        let first = null;
        for (let t = -END - 6 * STEP + flow; t < END; t += STEP) {
            const here = roots(t), next = roots(t + STEP, here);
            if (first && here[0][0] * first[0] + here[0][1] * first[1] < 0) here.concat(next).forEach(function (w) { w[0] = -w[0]; w[1] = -w[1]; });
            first = next[0];
            [1, -1].forEach(function (side) {
                paint.sheet([shown(t, here, side), shown(t + STEP, next, side)], scale, S.mix(0.55, 0.4, thin), S.mix(0.36, 0.5, thin), S.mix(0.3, 1, thin), true);
            });
        }

        // The strings themselves, vibrating as they travel.
        groups.forEach(function (group) {
            const t0 = group.t;
            for (let g = 5; g >= 0; g--) {
                const t = t0 - 0.07 * g;
                if (t < -END) continue;
                const ring = round(t), strength = g ? 0.4 * (1 - g / 6) : 1;
                [ring.slice(0, SMOOTH + 1), ring.slice(SMOOTH + 1)].forEach(function (pts) { paint.line(pts, colours.accent, g ? 1.1 : 2.4, strength); });
            }
            if (thin > 0.3) {
                const s = slice(t0), w = rootNear(s.re, s.im, null);
                (s.A2 > s.b2 ? [1, -1] : [0]).forEach(function (k) { paint.mark(point(t0, k * w[0], k * w[1]), 3.4, colours.accent, S.smooth((thin - 0.3) / 0.4) * fade(t0)); });
            }
        });
        paint.paint();
    }

    S.run(canvas, draw, { clearText: true });
})();
