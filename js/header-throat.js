// Homepage background: the throat that a stack of N D3-branes makes in space, with a
// stream of Witten diagrams playing out from its mouth.
//
// The geometry is the real one. Around the branes the metric is
//   ds^2 = H^(-1/2) dx_4^2 + H^(1/2) (dr^2 + r^2 dOmega_5^2),   H = 1 + L^4 / r^4,
// with r the distance from the branes. The drawing is the usual embedding diagram:
//   - each ring is the five-sphere at distance r, drawn with its true radius rho = (r^4 + L^4)^(1/4)
//   - going down the surface is true distance: dz^2 + drho^2 = H^(1/2) dr^2.
// Far away (r >> L) the surface is flat. Close in (r << L) it is a tube of radius L: AdS_5 x S^5.
// The mouth of the tube (r ~ L) stands in for the boundary of AdS, where the CFT lives.
// (The four directions along the branes are left out, so the rim points are schematic.)
//
// Scrolling is one camera move, Maldacena's argument in pictures:
//   top of the page   side view: flat space far away, the throat near the branes
//   first screen      the camera swings round to look straight down the throat, and the flat
//                     region fades away: at low energies only the throat is left
//   rest of the page  the throat seen end-on is the familiar disk picture of AdS: the mouth is the
//                     rim where the CFT lives, depth runs towards the centre, and the Witten
//                     diagram sits inside. Scrolling further streams the rings inwards:
//                     further down the page is lower energy.

(function () {
    "use strict";
    const canvas = document.getElementById("header-bg");
    if (!canvas) return;

    // ------------------------------------------------------------------
    // The profile of the throat in units of L: rows { r, rho, z, s } from r = R_FAR inwards.

    const R_FAR = 14, R_NEAR = 1e-10, STEPS = 5000;
    const profile = [];
    (function build() {
        let prevR = R_FAR, prevRho = Math.pow(R_FAR ** 4 + 1, 0.25), z = 0, s = 0;
        profile.push({ r: prevR, rho: prevRho, z: 0, s: 0 });
        for (let k = 1; k <= STEPS; k++) {
            const r = R_FAR * Math.pow(R_NEAR / R_FAR, k / STEPS);
            const rm = 0.5 * (r + prevR), dr = prevR - r;
            const dRhoDr = rm ** 3 / Math.pow(rm ** 4 + 1, 0.75);
            const dz = Math.sqrt(Math.max(0, Math.sqrt(1 + 1 / rm ** 4) - dRhoDr * dRhoDr)) * dr;
            const rho = Math.pow(r ** 4 + 1, 0.25);
            z += dz;
            s += Math.hypot(dz, prevRho - rho);
            profile.push({ r: r, rho: rho, z: z, s: s });
            prevR = r;
            prevRho = rho;
        }
    })();

    function interp(a, b, f) {
        return { r: a.r + (b.r - a.r) * f, rho: a.rho + (b.rho - a.rho) * f, z: a.z + (b.z - a.z) * f, s: a.s + (b.s - a.s) * f };
    }
    function search(key, value) { // profile rows increase in s and z, decrease in r
        let lo = 0, hi = profile.length - 1;
        const up = key !== "r";
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (up ? profile[mid][key] < value : profile[mid][key] > value) lo = mid; else hi = mid;
        }
        const a = profile[lo], b = profile[hi];
        return interp(a, b, (value - a[key]) / ((b[key] - a[key]) || 1));
    }
    function atLength(s) { return search("s", s); }
    function atDepth(z) { return search("z", z); }
    function atR(r) { return search("r", r); }

    function smooth(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }
    function mix(a, b, u) { return a + (b - a) * u; }

    const MOUTH = atR(1);
    const SPACING = 0.4; // distance between drawn five-spheres, along the surface

    // ------------------------------------------------------------------
    // Camera. u = 0: side view (top of the page). u = 1: looking straight down the throat.

    let colours = Fig.colours();
    const screen = Fig.sharpCanvas(canvas);
    const header = document.querySelector(".header");
    const textColumn = document.querySelector("main > section");

    // How far down the page the swing from side view to end-on view takes: it completes as the
    // Papers section reaches the top of the screen (at least three quarters of a screen).
    // The swing from the throat to the AdS disk lasts until the Honours heading (the section
    // after Papers) nears the top of the screen, so it plays out over the whole paper list.
    const swingEnd = document.getElementById("honors") || document.getElementById("works");
    function swingLength(sy, h) {
        const top = swingEnd ? swingEnd.getBoundingClientRect().top + sy : 0;
        return Math.max(1.5 * h, top - 0.1 * h);
    }

    // After the swing, scrolling moves through the symmetries of AdS (each one a conformal map
    // of the rim, moving the inside with it and keeping every distance in AdS the same: a Mobius map
    // w -> e^(i theta) (w - a) / (1 - conj(a) w)). p counts screens scrolled past the end of the swing. The disk turns steadily
    // (a rotation, about a third of a turn per screen) while a boost, which slides points
    // along the rim towards one side, swells and fades and changes direction.
    function boostAt(sy, h, swing) {
        const p = Math.max(0, (sy - swing) / h);
        const size = 0.32 * Math.sin(1.05 * p);   // modest, so the diagrams stay easy to read
        const dir = 0.8 * p + 2;
        return { ax: size * Math.cos(dir), ay: size * Math.sin(dir), theta: 1.8 * p };
    }
    let view = null; // recomputed every frame
    function camera(clock) {
        const w = screen.width, h = screen.height, sy = window.scrollY;
        const swing = swingLength(sy, h);
        const u = smooth(sy / swing);

        // Side view. Wide screens: in the band above the header. Phones: a large, faint backdrop
        // behind the header itself.
        const phone = w <= 800;
        const headerTop = header ? header.getBoundingClientRect().top + sy : 0.3 * h;
        const topUnit = phone ? 0.3 * w : Math.max(44, Math.min(0.095 * w, 120));
        const topX = phone ? 0.64 * w : 0.7 * w, topY = phone ? 0.16 * h : 0.32 * headerTop;
        const topOpacity = phone ? 0.4 : 1;

        // End-on view: in the free margin right of the text if there is room, else behind the text.
        const textRight = textColumn ? textColumn.getBoundingClientRect().right : w;
        const room = w - textRight;
        let endX, endY = 0.5 * h, endRadius, endOpacity;
        if (room > 300) {
            endX = textRight + room / 2;
            endRadius = Math.min(room / 2 - 30, 0.32 * h, 230);
            endOpacity = 0.9;
        } else {
            endX = 0.5 * w;
            endRadius = Math.min(0.47 * w, 0.4 * h);
            endOpacity = 0.25;
        }

        return {
            w: w, h: h, u: u,
            unit: mix(topUnit, endRadius / MOUTH.rho, u),       // L in pixels
            elevation: mix(0.38, Math.PI / 2, u),
            distance: mix(9, 2.6, u),                            // camera distance from the point it looks at
            zFocus: mix(1.2, MOUTH.z, u),
            cx: mix(topX, endX, u),
            cy: mix(topY, endY, u),
            turn: clock * 0.025,                                 // the surface slowly turns
            flow: clock * 0.09 + sy * 0.0016,                    // rings slide down; scrolling streams them on
            boost: boostAt(sy, h, swing),                            // an AdS symmetry, end-on only
            opacity: mix(topOpacity, endOpacity, u) * (1 - 0.6 * Math.sin(Math.PI * u)), // faint mid-swing, over the text
            edge: mix(6.5, 1.35, u)                              // how much of the flat region is shown
        };
    }

    // Project a point on the surface (profile point p, angle phi round the ring) to the screen.
    // Returns { x, y, front } (front = 1 on the near side), or null if behind the camera.
    // End-on, the picture is a disk with the mouth as its unit circle, and the AdS symmetry of the
    // moment (view.boost, a Mobius map of the disk) is applied: w -> e^(i theta) (w - a) / (1 - conj(a) w).
    function project(p, phi) {
        const c = view, X = p.rho * Math.cos(phi + c.turn), Y = p.rho * Math.sin(phi + c.turn), Z = p.z - c.zFocus;
        const se = Math.sin(c.elevation), ce = Math.cos(c.elevation);
        const sx = X, sy = Y * se + Z * ce, d = -Y * ce + Z * se;
        if (c.distance + d < 0.3) return null;
        const k = c.distance / (c.distance + d); // perspective: deeper and farther points look smaller
        // Disk coordinate w (|w| = 1 on the mouth when looking straight down).
        let wx = k * sx / MOUTH.rho, wy = k * sy / MOUTH.rho;
        const b = c.boost;
        if (b.ax || b.ay || b.theta) {
            // numerator w - a; denominator 1 - conj(a) w
            const nx = wx - b.ax, ny = wy - b.ay;
            const dx = 1 - (b.ax * wx + b.ay * wy), dy = -(b.ax * wy - b.ay * wx);
            const dd = dx * dx + dy * dy;
            if (dd < 0.02) return null;
            const qx = (nx * dx + ny * dy) / dd, qy = (ny * dx - nx * dy) / dd;
            const ct = Math.cos(b.theta), st = Math.sin(b.theta);
            wx = qx * ct - qy * st;
            wy = qx * st + qy * ct;
        }
        return { x: c.cx + c.unit * MOUTH.rho * wx, y: c.cy + c.unit * MOUTH.rho * wy, front: Y > 0 ? 1 : 0 };
    }
    // Same, for a point fixed relative to the viewer (the Witten diagram does not turn with the surface).
    function projectFixed(p, phi) { return project(p, phi - view.turn); }

    // How strongly the surface is drawn at depth z and radius rho.
    function fade(z) {
        const side = 1 - smooth((z - 2.4) / 0.8);   // side view: only the upper part of the tube
        const endOn = 1 - smooth((z - 3) / 18);     // end-on: deep rings crowd the centre, fading
        return mix(side, endOn, view.u);
    }
    function edgeFade(rho) { return smooth((view.edge - rho) / (0.5 * view.edge)); }
    // Far side fainter in the side view; looking straight down, nothing hides anything.
    function sideAlpha(front, base) {
        return base * (front ? 1 : mix(0.35, 1, Math.pow(Math.sin(view.elevation), 6)));
    }

    function strokePath(ctx, pts) {
        ctx.beginPath();
        let pen = false;
        pts.forEach(function (q) {
            if (!q) { pen = false; return; }
            if (pen) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
            pen = true;
        });
        ctx.stroke();
    }

    // ------------------------------------------------------------------

    let clock = 0;

    function draw() {
        view = camera(clock);
        const ctx = screen.ctx;
        if (!view.w) return;
        ctx.clearRect(0, 0, view.w, view.h);
        canvas.style.opacity = view.opacity.toFixed(3);
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = colours.ink;
        const ink = mix(0.2, 0.26, view.u);
        const sEnd = atDepth(mix(3.2, 22, view.u)).s;

        // Lines running down the surface (end-on, these are spokes into the centre).
        for (let m = 0; m < 24; m++) {
            const phi = (2 * Math.PI * m) / 24;
            let prev = null;
            for (let k = 0; k <= 160; k++) {
                const p = atLength((sEnd * k) / 160), q = project(p, phi);
                if (prev && q) {
                    ctx.globalAlpha = sideAlpha(q.front, ink) * fade(p.z) * edgeFade(p.rho);
                    ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
                }
                prev = q;
            }
        }

        // Five-spheres sliding down the surface: deeper is lower energy.
        for (let s = view.flow % SPACING; s < sEnd; s += SPACING) {
            const p = atLength(s);
            drawRing(ctx, p, ink * fade(p.z) * edgeFade(p.rho));
        }

        drawProcesses(ctx);
        ctx.globalAlpha = 1;
    }

    function drawRing(ctx, p, alpha) {
        if (alpha < 0.004) return;
        let prev = null;
        for (let k = 0; k <= 72; k++) {
            const q = project(p, (2 * Math.PI * k) / 72);
            if (prev && q) {
                ctx.globalAlpha = sideAlpha(q.front, alpha);
                ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
            }
            prev = q;
        }
    }

    // ------------------------------------------------------------------
    // Witten diagrams that play out one after another, each a different process picked at random.
    // Particles start on the rim (operators of the CFT), travel into the throat, interact, and the
    // products travel back out to the rim; the finished diagram then fades and the next one begins.
    //
    // Each diagram is one of twenty placed by hand, picked at random and turned to a random angle.
    // In the side view the same points are laid out along the front of the throat instead.

    const TWO_PI = 2 * Math.PI, FRONT = Math.PI / 2;
    const T_IN = 1.8, T_MID = 1.1, T_OUT = 1.8, T_HOLD = 1.2, T_FADE = 1.4;

    function wrap(a) { a %= TWO_PI; return a < 0 ? a + TWO_PI : a; }
    function angleDiff(a, b) { let d = wrap(b - a); return d > Math.PI ? d - TWO_PI : d; }
    // Side view: the same angles squeezed towards the front of the throat, so nothing hides behind it.
    function sideAngle(canon) { return FRONT + 0.6 * angleDiff(FRONT, canon); }
    // A point carries its angle in the drawing's own frame (canon) and, end-on, turned by the
    // process's random orientation (alpha).
    function angleNow(p) { const s = sideAngle(p.canon); return s + angleDiff(s, p.alpha) * view.u; }
    function depthNow(v) {
        if (v.centre) return mix(2.5, 14, view.u);            // a contact point in the middle of AdS
        return mix(2.0 + 0.7 * v.depth, 2.7 + 1.5 * v.depth, view.u);
    }
    function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

    // The fields and the interactions they are allowed: supergravity on AdS5 x S5, kept to three
    // kinds of field, each dual to a family of CFT operators:
    //   phi  scalar   (straight line)      <-> chiral primary operators
    //   A    gauge    (wavy line)          <-> R-symmetry currents
    //   h    graviton (double wavy line)   <-> the stress tensor
    // Vertices used: h phi phi, h A A, h h h, A phi phi, A A A, phi phi phi, and the contacts
    // phi^4 and A^4. Every diagram below uses only these.
    const STYLE = { phi: "plain", A: "wavy", h: "graviton" };

    // Twenty hand-placed four-point diagrams. Angles in degrees as seen end-on (0 = right,
    // 90 = bottom, 180 = left); r0, r1 come in from the left, r2, r3 leave on the right.
    // v: vertices [angle, depth 0 (shallow) .. 1 (deep)], or "centre" for a contact in the middle.
    // lines: [from, to, field, bend] with bend = +1 / -1 for the two halves of a loop.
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
        exchange([210, 150, 330, 30], [[180, 0.5], [0, 0.5]], "phi", "h", "A"),   // phi phi -> A A, via a graviton
        exchange([225, 160, 340, 45], [[192, 0.55], [12, 0.55]], "phi", "A", "A"), // phi phi -> A A, via a gauge field
        exchange([200, 145, 325, 20], [[172, 0.5], [352, 0.5]], "A", "h", "h"),   // A A -> h h
        exchange([190, 135, 315, 10], [[162, 0.45], [342, 0.45]], "A", "h", "phi"), // A A -> phi phi
        exchange([220, 155, 335, 40], [[188, 0.6], [8, 0.6]], "phi", "h", "h"),   // phi phi -> h h
        // contacts
        contact([215, 145, 325, 35], "phi"),
        contact([235, 125, 305, 55], "A"),
        contact([200, 160, 340, 20], "phi"),
        // one loop
        loop([205, 155, 335, 25], [[180, 0.45], [0, 0.45]], "phi"),
        loop([220, 145, 325, 40], [[182, 0.55], [2, 0.55]], "A"),
        loop([210, 160, 340, 30], [[185, 0.35], [5, 0.35]], "phi")
    ];

    function newProcess(start) {
        const d = pick(DIAGRAMS), turn = Math.random() * TWO_PI, rad = Math.PI / 180;
        const points = {};
        d.rim.forEach(function (deg, i) { points["r" + i] = { canon: deg * rad, alpha: deg * rad + turn }; });
        d.v.forEach(function (v, i) {
            points["v" + i] = v === "centre" ? { canon: FRONT, alpha: FRONT + turn, centre: true }
                                             : { canon: v[0] * rad, alpha: v[0] * rad + turn, depth: v[1] };
        });
        const lines = d.lines.map(function (l) {
            const kind = l[0][0] === "r" ? "in" : l[1][0] === "r" ? "out" : "mid";
            return { from: points[l[0]], to: points[l[1]], kind: kind, style: STYLE[l[2]], bend: l[3] || 0,
                     stage: kind === "in" ? 0 : kind === "mid" ? 1 : 2 };
        });
        const hasMid = lines.some(function (l) { return l.stage === 1; });
        const stageStart = [0, T_IN, T_IN + (hasMid ? T_MID : 0)];
        return { lines: lines, start: start, stageStart: stageStart, stageLength: [T_IN, T_MID, T_OUT], end: stageStart[2] + T_OUT };
    }
    let processes = [];

    // Screen points of a line (N + 1 of them), from where it starts to where it ends.
    const NPTS = 48;
    function linePoints(line) {
        const pts = [];
        if (line.kind === "mid") {
            const a = line.from, b = line.to;
            const pa = angleNow(a), pb = angleNow(b), d = angleDiff(pa, pb);
            const za = depthNow(a), zb = depthNow(b);
            const sep = Math.abs(angleDiff(a.canon, b.canon)) / Math.PI;
            const sag = mix(0.4, 11 * Math.pow(sep, 1.5), view.u); // propagators dip deeper in AdS
            for (let k = 0; k <= NPTS; k++) {
                const t = k / NPTS, bow = (line.bend || 0) * 0.28 * Math.sin(Math.PI * t);
                pts.push(projectFixed(atDepth(mix(za, zb, t) + sag * Math.sin(Math.PI * t)), pa + d * t + bow));
            }
            return pts;
        }
        const rim = line.kind === "in" ? line.from : line.to, v = line.kind === "in" ? line.to : line.from;
        const pr = angleNow(rim), pv = angleNow(v), d = angleDiff(pr, pv);
        const sv = atDepth(depthNow(v)).s;
        for (let k = 0; k <= NPTS; k++) {
            const t = k / NPTS;
            pts.push(projectFixed(atLength(MOUTH.s + (sv - MOUTH.s) * (1 - (1 - t) * (1 - t))), pr + d * t * t));
        }
        return line.kind === "in" ? pts : pts.reverse();
    }

    // Offset a line sideways for wavy styles (computed on the whole line, so waves don't slide as it grows).
    function styled(pts, offset, wave) {
        return pts.map(function (q, k) {
            if (!q) return null;
            const a = pts[Math.max(0, k - 1)] || q, b = pts[Math.min(pts.length - 1, k + 1)] || q;
            const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const fadeEnds = Math.min(1, k / 4, (pts.length - 1 - k) / 4);
            const off = offset + (wave ? 3 * fadeEnds * Math.sin(k * 1.1) : 0);
            return { x: q.x - off * (b.y - a.y) / len, y: q.y + off * (b.x - a.x) / len };
        });
    }

    function dot(ctx, q, r) { if (q) { ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TWO_PI); ctx.fill(); } }

    // The part of a line drawn so far: the particle moves at a steady speed along the line as it
    // appears on screen (no slowing down near the vertices), so it reaches the interaction point
    // at full speed and the next stage carries straight on.
    function grownPart(pts, strand, fraction) {
        const cum = [0];
        for (let k = 1; k < pts.length; k++) {
            const a = pts[k - 1], b = pts[k];
            cum.push(cum[k - 1] + (a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0));
        }
        const target = fraction * cum[cum.length - 1];
        let k = 1;
        while (k < cum.length - 1 && cum[k] < target) k++;
        const f = (target - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1);
        const part = strand.slice(0, k);
        const a = strand[k - 1], b = strand[k];
        if (a && b) part.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
        return part;
    }

    function drawProcess(ctx, proc, now) {
        const age = now - proc.start;
        const alpha = 1 - smooth((age - proc.end - T_HOLD) / T_FADE);
        if (alpha <= 0) return false;
        proc.lines.forEach(function (line) {
            const growth = Math.min(1, (age - proc.stageStart[line.stage]) / proc.stageLength[line.stage]);
            if (growth <= 0) return;
            const pts = linePoints(line);
            const strands = line.style === "graviton" ? [styled(pts, -1.4, true), styled(pts, 1.4, true)]
                          : line.style === "wavy" ? [styled(pts, 0, true)] : [pts];
            ctx.globalAlpha = 0.65 * alpha;
            strands.forEach(function (s) { strokePath(ctx, grownPart(pts, s, growth)); });
            // where it starts, and (while growing) the particle at its head
            ctx.globalAlpha = 0.9 * alpha;
            if (line.kind === "in") dot(ctx, pts[0], 3);
            if (line.kind === "out" && growth >= 1) dot(ctx, pts[NPTS], 3);
            if (growth < 1) {
                const path = grownPart(pts, pts, growth), head = path[path.length - 1];
                ctx.globalAlpha = 0.2 * alpha; dot(ctx, head, 7);
                ctx.globalAlpha = 0.95 * alpha; dot(ctx, head, 2.6);
            }
        });
        return true;
    }
    function drawProcesses(ctx) {
        ctx.strokeStyle = colours.accent;
        ctx.fillStyle = colours.accent;
        ctx.lineWidth = 1.1;
        drawRing(ctx, MOUTH, 0.6);
        processes = processes.filter(function (p) { return drawProcess(ctx, p, clock); });
        // The next process starts only once the last one has completely faded, after a short pause.
        if (processes.length === 0) processes.push(newProcess(clock + 0.6));
    }

    // ------------------------------------------------------------------

    if (Fig.reduceMotion) {
        processes = [newProcess(-(T_IN + T_MID + T_OUT + 0.3))]; // one finished diagram, standing still
        draw();
        window.addEventListener("scroll", draw, { passive: true });
        new ResizeObserver(draw).observe(canvas);
        return;
    }
    let sinceDraw = 0;
    Fig.animateWhileVisible(canvas, function (dt) {
        clock += dt;
        sinceDraw += dt;
        if (sinceDraw >= 1 / 30) { sinceDraw = 0; draw(); }
    });
})();
