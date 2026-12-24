// The research story: one picture that changes as the visitor scrolls.
//
//   step 1  fields: a rippling sheet where particles collide at random and scatter
//   step 2  a CFT: the sheet settles into a pattern with ripples of every size, and we
//           zoom in forever; it always looks the same
//   step 3  the zoom becomes a direction: the sheet wraps into a disk with the large
//           ripples in the middle and finer and finer ones towards the rim, and the rim
//           of AdS draws itself round them
//   step 4  the dictionary: the rings give way to the tiling of AdS and a Witten diagram;
//           the visitor picks a row and the picture shows it
//
// "progress" runs from 0 to 3: its whole part is the step, its fraction how far the
// picture has morphed towards the next one. It follows the text on the left.

(function () {
    "use strict";
    const canvas = document.getElementById("story-canvas");
    if (!canvas) return;
    const H = window.Hyperbolic;
    const steps = Array.prototype.slice.call(document.querySelectorAll(".story-step"));
    const captions = Array.prototype.slice.call(document.querySelectorAll(".story-caption [data-scene]"));
    const entryButtons = Array.prototype.slice.call(document.querySelectorAll(".dictionary button"));
    const zoomCaption = document.getElementById("story-zoom-caption");
    const entryCaption = document.getElementById("story-entry-caption");
    const LAST = steps.length - 1;
    const field = window.StoryField();

    function clamp01(x) { return Math.max(0, Math.min(1, x)); }
    function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }

    let colours = Fig.colours();

    // ------------------------------------------------------------------
    // Scroll position -> progress.
    // Wide screens: the text scrolls past a fixed picture.
    // Phones: the steps sit side by side and are swiped (or stepped with the arrows).

    const stepsBox = document.querySelector(".story-steps");
    const phone = window.matchMedia("(max-width: 800px)");

    function scrollTarget() {
        if (phone.matches) {
            return Math.max(0, Math.min(LAST, stepsBox.scrollLeft / stepsBox.clientWidth));
        }
        const middle = window.innerHeight * 0.5;
        const centres = steps.map(function (el) {
            const r = el.getBoundingClientRect();
            return r.top + r.height / 2;
        });
        if (middle <= centres[0]) return 0;
        if (middle >= centres[LAST]) return LAST;
        for (let i = 0; i < LAST; i++) {
            if (middle < centres[i + 1]) {
                const f = (middle - centres[i]) / (centres[i + 1] - centres[i]);
                // Hold each step while it is read. The changes into the disk (step 2 -> 3) and from
                // the rings to the Witten diagram (step 3 -> 4) have the most going on, so they get
                // more of the scroll between their steps.
                const hold = i === 1 ? 0.08 : i === 2 ? 0.15 : 0.25;
                return i + smooth((f - hold) / (1 - 2 * hold));
            }
        }
        return LAST;
    }

    let progress = scrollTarget();
    let scene = Math.round(progress);
    let clock = 0;
    let zoomTime = 0;      // doublings of the endless zoom so far
    let collideTimer = 0.5;
    let witten = 0;        // where the pulse is in the Witten diagram, 0 to 1
    let entry = "process"; // dictionary row picked by the visitor
    let centre = [0, 0];   // motion through AdS, used by the "moving" row
    let gravityAmt = 0;    // 0 to 1: how far the gravity row's picture is shown

    // Phone arrows and step counter.
    const prevButton = document.getElementById("story-prev");
    const nextButton = document.getElementById("story-next");
    const counter = document.getElementById("story-count");
    function goToStep(i) {
        i = Math.max(0, Math.min(LAST, i));
        stepsBox.scrollTo({ left: i * stepsBox.clientWidth, behavior: "smooth" });
    }
    prevButton.addEventListener("click", function () { goToStep(scene - 1); });
    nextButton.addEventListener("click", function () { goToStep(scene + 1); });

    // On phones, the strip of steps is as tall as the step on screen (not the tallest one).
    function fitStepsHeight() {
        stepsBox.style.height = phone.matches ? steps[scene].offsetHeight + "px" : "";
    }
    phone.addEventListener("change", fitStepsHeight);
    window.addEventListener("resize", fitStepsHeight);

    function showScene() {
        captions.forEach(function (el) {
            el.classList.toggle("active", parseInt(el.getAttribute("data-scene"), 10) === scene);
        });
        steps.forEach(function (el, i) { el.classList.toggle("current", i === scene); });
        counter.textContent = (scene + 1) + " / " + (LAST + 1) + (scene === 0 ? " · swipe" : "");
        prevButton.disabled = scene === 0;
        nextButton.disabled = scene === LAST;
        fitStepsHeight();
    }
    showScene();

    function pickEntry(button) {
        entry = button.getAttribute("data-entry");
        entryButtons.forEach(function (b) { b.setAttribute("aria-pressed", b === button ? "true" : "false"); });
        entryCaption.textContent = button.getAttribute("data-caption");
    }
    entryButtons.forEach(function (b) {
        b.addEventListener("click", function () { pickEntry(b); });
    });
    pickEntry(entryButtons[0]);

    // ------------------------------------------------------------------
    // Step 2's pattern: the same wave pattern at sizes 1, 1/2, 1/4, ... added together.
    // Zooming in by 2 turns each of these "octaves" into the next, so after a doubling
    // the picture is exactly what it was, and the zoom runs forever without a seam.

    const directions = [0.3, 1.45, 2.2, 2.9, 4.1, 5.3].map(function (a) { return [Math.cos(a), Math.sin(a)]; });
    const phases = [0.0, 1.7, 4.2, 2.6, 5.5, 3.3];
    const OCTAVES = 7;
    const octaveWeight = new Float64Array(OCTAVES), octaveFreq = new Float64Array(OCTAVES);

    function setZoom(s) {
        for (let k = 0; k < OCTAVES; k++) {
            const level = k - s; // drifts down as we zoom in
            octaveFreq[k] = 2.2 * Math.pow(2, level);
            octaveWeight[k] = Math.exp(-Math.pow((level - 2.5) / 1.6, 2)) * Math.pow(2, -0.45 * level);
        }
    }
    function pattern(u, v) {
        let total = 0;
        for (let k = 0; k < OCTAVES; k++) {
            if (octaveWeight[k] < 0.01) continue;
            let g = 0;
            for (let m = 0; m < 6; m++) {
                g += Math.cos(octaveFreq[k] * (directions[m][0] * u + directions[m][1] * v) + phases[m] + 1.3 * k);
            }
            total += octaveWeight[k] * g;
        }
        return total;
    }

    // ------------------------------------------------------------------
    // The sheet, drawn as rows of ridgelines.
    //   toPattern  0 = the colliding field, 1 = the endless-zoom pattern
    //   wrap       0 = sheet seen in perspective, 1 = wrapped into the disk
    //   fade       how visible the rows are
    //
    // Wrapped, row j becomes a ring around the centre. The rings are evenly spaced in
    // distance as measured inside AdS (ring at AdS distance rho sits at radius tanh(rho / 2)),
    // so on screen they crowd towards the rim, and their ripples shrink in the same way:
    // large scales in the middle, fine detail at the rim. As we keep zooming in, the
    // rings flow outwards, one ring-spacing per doubling, without a seam.

    const RING_SPACING = 5.2 / 44;

    function drawSheet(ctx, w, toPattern, wrap, fade) {
        const NX = field.NX, NY = field.NY;
        const R = 0.43 * w;
        const top = 0.2 * w, rowGap = (0.6 * w) / (NY - 1);
        const fieldAmp = 0.085 * w, patternAmp = 0.02 * w;
        const flow = zoomTime % 1;
        if (toPattern > 0) setZoom(flow);
        ctx.lineWidth = 1;
        ctx.lineJoin = "round";
        for (let j = 0; j < NY; j++) {
            // Flat sheet: row j at height y0, in perspective.
            const y0 = top + j * rowGap;
            const spread = w * (0.72 + 0.24 * (j / (NY - 1)));
            const x0 = w / 2 - spread / 2;
            const v = (j / (NY - 1)) * 2 - 1;
            // Disk: ring j at AdS distance rho from the centre.
            const rho = (j + flow) * RING_SPACING;
            const r = Math.tanh(rho / 2);
            const shrink = 1 - r * r; // how much smaller things look at this radius
            // Rolling up: the row bends into an arc that keeps its lowest point at the bottom.
            // Its length goes from the sheet's width to the ring's circumference, and the arc
            // covers a growing angle (none at first, a full circle at the end), so it curls
            // up smoothly like a strip of paper rolled into a ring.
            const length = spread + (2 * Math.PI * r * R - spread) * wrap;
            const span = 2 * Math.PI * wrap;
            const bend = span > 1e-3 ? length / span : 0;       // radius of the arc
            const bottom = y0 + (w / 2 + r * R - y0) * wrap;    // height of its lowest point
            const pts = [];
            let peak = 0;
            for (let i = 0; i < NX; i++) {
                const s = i / (NX - 1);
                let h = 0;
                if (toPattern < 1) {
                    const f = field.height(i, j);
                    if (Math.abs(f) > peak) peak = Math.abs(f);
                    h += (1 - toPattern) * f * fieldAmp;
                }
                if (bend === 0) {
                    if (toPattern > 0) h += toPattern * pattern((s * 2 - 1) * 1.25, v) * patternAmp;
                    pts.push([x0 + spread * s, y0 - h]);
                    continue;
                }
                // Angle along the arc, measured from its lowest point.
                const a = (s - 0.5) * span;
                const across = Math.sin(a), down = Math.cos(a);
                // The ripple: the sheet's pattern while it rolls, the ring's own pattern at the end.
                const sheetRipple = toPattern * pattern((s * 2 - 1) * 1.25, v) * patternAmp;
                const ringRipple = pattern(0.6 * rho * across, 0.6 * rho * down) * 0.05 * shrink * R;
                const inward = (1 - wrap) * (h + sheetRipple) - wrap * ringRipple;
                const radius = bend - inward;
                pts.push([w / 2 + radius * across, bottom - bend + radius * down]);
            }
            // Paper under each row hides the rows behind it (only while it is a sheet).
            if (wrap < 1) {
                ctx.beginPath();
                pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
                ctx.lineTo(x0 + spread, y0 + 3 * rowGap + 1);
                ctx.lineTo(x0, y0 + 3 * rowGap + 1);
                ctx.closePath();
                ctx.fillStyle = colours.paper;
                ctx.globalAlpha = clamp01(1 - 3 * wrap);
                ctx.fill();
            }
            ctx.beginPath();
            pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
            ctx.strokeStyle = peak * (1 - toPattern) > 0.3 ? colours.accent : colours.ink;
            const sheetAlpha = 0.35 + 0.5 * (j / (NY - 1));
            const ringAlpha = 0.6 * smooth(rho / 0.5); // the innermost ring fades in at the centre
            ctx.globalAlpha = fade * (sheetAlpha + (ringAlpha - sheetAlpha) * wrap);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    // ------------------------------------------------------------------
    // Steps 3-4: AdS with a Witten diagram.

    const tiling = H.buildTiling(7, 3, 1400);
    const rim = [150, 210, 330, 30].map(function (d) {
        const a = (d * Math.PI) / 180;
        return [Math.cos(a), Math.sin(a)];
    });
    const vertex1 = [-0.3, 0], vertex2 = [0.3, 0];

    // Motion through AdS: every point is moved by the same isometry, so the tiling
    // looks the same and the rim points slide along the rim.
    function move(q) { return centre[0] || centre[1] ? H.moveInDisk(q, centre, 1, 0) : q; }

    // Gravity row. A patch of energy sits on the rim and drifts slowly round it. The space inside
    // next to it sags: points there are pulled towards a spot just inside the patch, so the tiles
    // bunch up like a rubber sheet under a weight. The pull fades out towards the rim itself, so
    // the rim stays a circle.
    function energyAngle() { return Math.PI / 2 + 0.25 * clock; }
    function sag(q) {
        if (gravityAmt <= 0) return q;
        const a = energyAngle();
        const dx = 0.5 * Math.cos(a) - q[0], dy = 0.5 * Math.sin(a) - q[1];
        const edge = Math.sqrt(Math.max(0, 1 - q[0] * q[0] - q[1] * q[1]));
        // At most 85% of the way to the spot, so tiles bunch up hard but never cross over.
        const pull = gravityAmt * Math.min(0.85, 2.4 * edge * Math.exp(-(dx * dx + dy * dy) / 0.3));
        return [q[0] + pull * dx, q[1] + pull * dy];
    }

    // A gently curved line from p to q (bent a little towards the middle of the disk).
    function legPoints(p, q, n) {
        const mid = [((p[0] + q[0]) / 2) * 0.85, ((p[1] + q[1]) / 2) * 0.85];
        const pts = [];
        for (let k = 0; k <= n; k++) {
            const s = k / n;
            pts.push([
                (1 - s) * (1 - s) * p[0] + 2 * s * (1 - s) * mid[0] + s * s * q[0],
                (1 - s) * (1 - s) * p[1] + 2 * s * (1 - s) * mid[1] + s * s * q[1],
            ]);
        }
        return pts;
    }
    const legs = [legPoints(rim[0], vertex1, 40), legPoints(rim[1], vertex1, 40),
                  legPoints(vertex2, rim[2], 40), legPoints(vertex2, rim[3], 40)];
    const exchange = [];
    for (let k = 0; k <= 40; k++) exchange.push([vertex1[0] + (vertex2[0] - vertex1[0]) * (k / 40), 0]);
    function dot(ctx, p, r) {
        ctx.beginPath();
        ctx.arc(p[0], p[1], r, 0, 2 * Math.PI);
        ctx.fill();
    }
    function label(ctx, text, at, size) {
        ctx.fillStyle = colours.muted;
        ctx.font = (size || 11) + "px 'Computer Modern Typewriter', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, at[0], at[1]);
    }

    //   rimIn  0 to 1 during step 2 -> 3: the rim draws itself round, faint tiles appear
    //   toAdS  0 to 1 during step 3 -> 4: the tiles darken and the Witten diagram grows in
    function drawAdS(ctx, w, rimIn, toAdS) {
        const R = 0.43 * w;
        const toScreen = function (q) { return [w / 2 + R * q[0], w / 2 - R * q[1]]; };
        const view = { scale: R, toScreen: toScreen };
        const at = function (q) { return toScreen(move(q)); };
        const name = scene === 3 ? entry : "";

        // The tiling: every tile is the same size inside AdS.
        ctx.strokeStyle = colours.ink;
        ctx.globalAlpha = 0.08 * rimIn + 0.1 * toAdS + 0.17 * gravityAmt;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        tiling.edges.forEach(function (e) {
            H.geodesicPath(ctx, sag(move(tiling.vertices[e[0]])), sag(move(tiling.vertices[e[1]])), view);
        });
        ctx.stroke();

        // The rim, where the CFT lives: it draws itself round from the bottom (where the
        // rings rolled up from) and closes at the top.
        const rimDrawn = smooth(rimIn / 0.7);
        ctx.globalAlpha = Math.min(1, 0.4 + rimIn);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(w / 2, w / 2, R, Math.PI / 2 - Math.PI * rimDrawn, Math.PI / 2 + Math.PI * rimDrawn);
        ctx.stroke();

        // Depth: near the rim = fine detail on the rim, deep inside = large scales.
        if (name === "depth") {
            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = colours.accent;
            ctx.setLineDash([4, 5]);
            ctx.lineWidth = 1.1;
            [0.45, 0.85].forEach(function (r) {
                ctx.beginPath();
                ctx.arc(w / 2, w / 2, r * R, 0, 2 * Math.PI);
                ctx.stroke();
            });
            ctx.setLineDash([]);
            label(ctx, "large scales", [w / 2, w / 2 - 0.3 * R], 10);
            label(ctx, "fine detail", [w / 2, w / 2 - 0.92 * R], 10);
        }

        // Gravity row: the patch of energy on the rim, drawn as a thick glowing stretch of rim.
        if (gravityAmt > 0) {
            const a = energyAngle();
            ctx.strokeStyle = colours.accent;
            ctx.lineCap = "round";
            [[9, 0.15], [4, 0.9]].forEach(function (s) {
                ctx.globalAlpha = gravityAmt * s[1] * (0.85 + 0.15 * Math.sin(clock * 3));
                ctx.lineWidth = s[0];
                ctx.beginPath();
                ctx.arc(w / 2, w / 2, R, -a - 0.42, -a + 0.42);
                ctx.stroke();
            });
            ctx.lineCap = "butt";
            ctx.globalAlpha = gravityAmt;
            label(ctx, "energy", toScreen([1.12 * Math.cos(a), 1.12 * Math.sin(a)]), 11);
            ctx.strokeStyle = colours.ink;
        }

        // The Witten diagram grows in once the rim is there.
        const show = smooth((toAdS - 0.4) / 0.6);
        if (show <= 0) { ctx.globalAlpha = 1; return; }
        const heavy = name === "mass";
        const lit = name === "particle";
        ctx.strokeStyle = colours.accent;
        ctx.fillStyle = colours.accent;
        const diagramAlpha = show * (1 - gravityAmt);
        ctx.globalAlpha = diagramAlpha;
        ctx.lineWidth = lit ? 2.4 : 1.4;
        ctx.beginPath();
        legs.forEach(function (pts) {
            pts.forEach(function (q, i) { const p = at(q); if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
        });
        ctx.stroke();
        ctx.lineWidth = heavy ? 3 : 1.4;
        ctx.beginPath();
        H.wigglyPath(ctx, exchange.map(at), heavy ? 12 : 9, heavy ? 5 : 4);
        ctx.stroke();
        // The pulse: in from rim points 1 and 2, across the exchanged particle, out to 3 and 4.
        ctx.globalAlpha = diagramAlpha;
        const phase = witten;
        if (phase < 0.35) {
            [0, 1].forEach(function (i) { dot(ctx, at(legs[i][Math.round((phase / 0.35) * 40)]), 3.5); });
        } else if (phase < 0.6) {
            dot(ctx, at(exchange[Math.round(((phase - 0.35) / 0.25) * 40)]), heavy ? 5.5 : 3.5);
        } else if (phase < 0.95) {
            [2, 3].forEach(function (i) { dot(ctx, at(legs[i][Math.round(((phase - 0.6) / 0.35) * 40)]), 3.5); });
        }
        [vertex1, vertex2].forEach(function (v) { dot(ctx, at(v), 3); });

        // Rim points (the operators of the CFT) and their labels.
        rim.forEach(function (q, i) {
            const flash = (i < 2 && phase < 0.08) || (i >= 2 && phase > 0.93);
            const pulse = lit ? 2 + 1.2 * Math.sin(clock * 4) : 0;
            ctx.fillStyle = colours.accent;
            ctx.globalAlpha = diagramAlpha;
            dot(ctx, at(q), (flash ? 7 : 5) + pulse);
            const m = move(q);
            ctx.globalAlpha = diagramAlpha;
            label(ctx, String(i + 1), toScreen([1.1 * m[0], 1.1 * m[1]]));
        });
        ctx.globalAlpha = 1;
    }

    // ------------------------------------------------------------------

    const screen = Fig.sharpCanvas(canvas, function () { draw(); });

    function draw() {
        const ctx = screen.ctx, w = screen.width;
        if (!w) return;
        ctx.clearRect(0, 0, w, w);
        // Step 2 -> 3: the sheet rolls up into rings of ripples (wrap) and the rim draws itself
        // round them (rimIn). Step 3 holds that picture. Step 3 -> 4: the rings fade out as the
        // tiles darken and the Witten diagram grows in (toAdS).
        const toPattern = smooth(progress);                  // step 1 -> 2
        const wrap = smooth((progress - 1) / 0.6);           // step 2 -> 3: roll up
        const rimIn = smooth((progress - 1.35) / 0.65);      // step 2 -> 3: the rim appears
        const toAdS = smooth(progress - 2);                  // step 3 -> 4
        const ringsFade = 1 - smooth((toAdS - 0.1) / 0.7);
        if (ringsFade > 0) drawSheet(ctx, w, toPattern, wrap, ringsFade);
        if (rimIn > 0) drawAdS(ctx, w, rimIn, toAdS);
    }

    Fig.animateWhileVisible(canvas, function (dt) {
        clock += dt;
        progress += (scrollTarget() - progress) * Math.min(1, dt * 6);
        const nowScene = Math.round(progress);
        if (nowScene !== scene) { scene = nowScene; showScene(); }
        const motion = Fig.reduceMotion ? 0 : 1;

        // Step 1: particles collide at random.
        if (progress < 1) {
            collideTimer -= dt;
            if (collideTimer <= 0 && motion) { field.collide(); collideTimer = 4; }
            field.step();
            field.step();
        }

        // Step 2 onwards: the endless zoom (in the disk, the rings flow outwards).
        if (progress > 0.3) zoomTime += dt * 0.18 * motion;
        zoomCaption.textContent = "zoomed in ×" + Math.round(Math.pow(2, zoomTime % 40)).toLocaleString() + ", and it looks the same";

        // Steps 3-4: the Witten diagram keeps playing.
        witten = (witten + dt * 0.3 * motion) % 1;

        // The gravity row's picture eases in and out.
        const gravityGoal = scene === 3 && entry === "gravity" ? 1 : 0;
        gravityAmt += (gravityGoal - gravityAmt) * Math.min(1, dt * 2.5);
        if (gravityAmt < 1e-3) gravityAmt = 0;

        // The "moving" row: drift through AdS.
        let goal = [0, 0];
        if (scene === 3 && entry === "moving") {
            const a = clock * 0.9;
            goal = [0.35 * Math.cos(a), 0.35 * Math.sin(a)];
        }
        centre[0] += (goal[0] - centre[0]) * Math.min(1, dt * 3);
        centre[1] += (goal[1] - centre[1]) * Math.min(1, dt * 3);
        if (Math.hypot(centre[0], centre[1]) < 1e-4) centre = [0, 0];

        draw();
    });
})();
