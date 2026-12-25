// The AdS/CFT story (/ads-cft/): one picture that changes as the visitor scrolls.
//
//   step 1  fields: a rippling sheet where two particles (red) meet and scatter
//   step 2  a CFT: the sheet settles into a pattern with ripples of every size, and we
//           zoom in forever; the red frame marks what will fill the view next
//   step 3  one line of the sheet separates into its ripples, sorted by size: a chart with
//           place across and size down; a red marker picks out one ripple at a time
//   step 4  the influence of one ripple spreads through the chart, in place and in size
//   step 5  the chart bends into a disk, and tiles spread over it, one tile for about one
//           ripple: AdS. One red tile walks about
//   step 6  a Witten diagram: how an answer on the rim is worked out inside
//   step 7  the dictionary: the visitor picks a row and the picture shows it
//
// "progress" runs from 0 to 6: its whole part is the step, its fraction how far the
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
    const DICTIONARY = steps.findIndex(function (el) { return el.querySelector(".dictionary"); });
    const field = window.StoryField(221, 44);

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
                // Hold each step while it is read. The line separating (step 2 -> 3) and the chart
                // becoming a tiled disk (step 4 -> 5) have the most going on, so they get more scroll.
                const hold = i === 1 || i === 3 ? 0.1 : 0.2;
                return i + smooth((f - hold) / (1 - 2 * hold));
            }
        }
        return LAST;
    }

    let progress = scrollTarget();
    let scene = Math.round(progress);
    let clock = 0;
    let zoomTime = 0;      // doublings of the endless zoom so far
    let sceneTime = 0;     // seconds since the current step came up
    let witten = 0;        // where the pulse is in the Witten diagram, 0 to 1
    let entry = "process"; // dictionary row picked by the visitor
    let centre = [0, 0];   // motion through AdS, used by the "moving" row
    const shown = { mass: 0, depth: 0, gravity: 0, particle: 0 }; // 0 to 1: how far each of these rows' pictures is shown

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
        counter.textContent = (scene + 1) + " / " + (LAST + 1) + " · swipe";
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
    // Step 2's pattern: the same kind of wave pattern at sizes 1, 1/2, 1/4, ... added together.
    // Zooming in by 2 turns each of these "octaves" into the next and brings in a new fine one,
    // so the details change but the look does not, and the zoom runs forever.

    const directions = [0.3, 1.45, 2.2, 2.9, 4.1, 5.3].map(function (a) { return [Math.cos(a), Math.sin(a)]; });
    const phases = [0.0, 1.7, 4.2, 2.6, 5.5, 3.3];
    const OCTAVES = 7;
    const octaveWeight = new Float64Array(OCTAVES), octaveFreq = new Float64Array(OCTAVES);

    const octavePhase = new Float64Array(OCTAVES);

    function setZoom(time) {
        const whole = Math.floor(time);
        for (let k = 0; k < OCTAVES; k++) {
            const level = k - (time - whole); // drifts down as we zoom in
            octavePhase[k] = 1.3 * (k + whole); // belongs to the octave, so it keeps its shape as it grows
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
                g += Math.cos(octaveFreq[k] * (directions[m][0] * u + directions[m][1] * v) + phases[m] + octavePhase[k]);
            }
            total += octaveWeight[k] * g;
        }
        return total;
    }

    // ------------------------------------------------------------------
    // The sheet, drawn as rows of ridgelines.
    //   toPattern  0 = the colliding field, 1 = the endless-zoom pattern
    //   open       0 = the sheet, 1 = one of its lines separated into a chart of rows, each with
    //              ripples of one size: large at the top, small at the bottom
    //   wrap       0 = the flat chart, 1 = bent into the disk
    //   fade       how visible the rows are
    //
    // Bent, row j becomes a ring around the centre. The rows are evenly spaced in distance as
    // measured inside AdS (the ring at AdS distance rho sits at radius tanh(rho / 2)), so on
    // screen they crowd towards the rim.

    const ROWS = field.NY, ROW_SPACING = 5.2 / ROWS;
    const CHOSEN = 30; // the line of the sheet that gets separated
    function rowDepth(j) { return (j + 0.5) * ROW_SPACING; }

    // A row's ripples have one size: "count" waves along it, growing like the ring's true
    // circumference inside AdS, sinh(rho). So a ripple is about as big as a tile of AdS at every
    // depth. (The lowest rows stop at the finest ripples the screen can show.)
    const WAVES = [2, 3, 5, 8, 13, 21, 34, 55];
    function waveCount(rho) { return 1.5 + 4.2 * Math.sinh(rho); }
    const rowWeights = [];
    for (let j = 0; j < ROWS; j++) {
        const wanted = Math.log(Math.min(55, waveCount(rowDepth(j))));
        rowWeights.push(WAVES.map(function (m) { return Math.exp(-Math.pow((Math.log(m) - wanted) / 0.42, 2)); }));
    }
    function rowRipple(j, a) {
        const weights = rowWeights[j];
        let total = 0;
        for (let n = 0; n < WAVES.length; n++) {
            if (weights[n] > 0.02) total += weights[n] * Math.sin(WAVES[n] * a + 1.9 * n + 0.35 * clock * (n % 2 ? 1 : -1));
        }
        return total;
    }

    // Step 4 -> 5: tiles spread from the middle outwards. front(r) runs from 0 (not reached yet) to 1
    // (tiled) at radius r. The rings pale where the tiles have arrived.
    let toTilesNow = 0;
    function front(r) { return smooth((1.2 * toTilesNow - r) / 0.2); }

    function trace(ctx, pts) {
        ctx.beginPath();
        pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    }

    // Steps 1 and 2: the sheet in perspective. "others" is how visible all lines but the chosen one are.
    function drawSheet(ctx, w, toPattern, others) {
        const NX = field.NX;
        const top = 0.2 * w, rowGap = (0.6 * w) / (ROWS - 1);
        const patternAmp = 0.02 * w;
        if (toPattern > 0) setZoom(zoomTime);
        ctx.lineJoin = "round";
        for (let j = 0; j < ROWS; j++) {
            const y0 = top + j * rowGap;
            const spread = w * (0.72 + 0.24 * (j / (ROWS - 1))), x0 = w / 2 - spread / 2;
            const v = (j / (ROWS - 1)) * 2 - 1;
            const pts = [], hot = [];
            for (let i = 0; i < NX; i++) {
                const s = i / (NX - 1);
                let h = 0;
                if (toPattern < 1) {
                    const f = field.height(i, j);
                    hot.push(field.inPacket(i, j));
                    h += (1 - toPattern) * f * w;
                }
                if (toPattern > 0) h += toPattern * pattern((s * 2 - 1) * 1.25, v) * patternAmp;
                pts.push([x0 + spread * s, y0 - h]);
            }
            // Paper under each row hides the rows behind it.
            trace(ctx, pts);
            ctx.lineTo(x0 + spread, y0 + 3 * rowGap + 1);
            ctx.lineTo(x0, y0 + 3 * rowGap + 1);
            ctx.closePath();
            ctx.fillStyle = colours.paper;
            ctx.globalAlpha = others;
            ctx.fill();
            trace(ctx, pts);
            ctx.strokeStyle = colours.ink;
            ctx.lineWidth = 1;
            ctx.globalAlpha = others * (0.35 + 0.5 * (j / (ROWS - 1)));
            ctx.stroke();
            // Where the field is strongly shaken, there is a particle: draw that stretch in red.
            if (toPattern < 1) {
                ctx.beginPath();
                for (let i = 1; i < NX; i++) {
                    if (hot[i] && hot[i - 1]) { ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); }
                }
                ctx.strokeStyle = colours.accent;
                ctx.lineWidth = 1.5;
                ctx.globalAlpha = 1 - toPattern;
                ctx.stroke();
            }
        }
        // Step 2: frames lying on the sheet that grow with the zoom until they fill the view.
        const framed = toPattern * clamp01(2 * others - 1);
        if (framed > 0) {
            const part = zoomTime % 1;
            [part - 2, part - 1].forEach(function (power, n) {
                const size = Math.pow(2, power), line = [];
                for (let k = 0; k <= 160; k++) {
                    const side = Math.floor(k / 40) % 4, s = (k % 40) / 20 - 1;
                    const u = size * [s, 1, -s, -1][side], v = size * [-1, s, 1, -s][side];
                    const spread = w * (0.72 + 0.12 * (v + 1));
                    line.push([w / 2 + (spread / 2) * u, top + 0.3 * w * (v + 1) - pattern(1.25 * u, v) * patternAmp]);
                }
                trace(ctx, line);
                ctx.strokeStyle = colours.accent;
                ctx.lineWidth = 1.8;
                ctx.globalAlpha = framed * (n === 0 ? smooth(part / 0.5) : 1 - smooth((part - 0.7) / 0.3));
                ctx.stroke();
            });
        }
        ctx.globalAlpha = 1;
    }

    // Steps 3 to 5: the chart. All rows start on the chosen line, in red, and move apart (open);
    // later they bend into rings (wrap).
    //   marked  how visible the marker of step 3 is;  spreading  the same for the influence of step 4
    function drawChart(ctx, w, open, wrap, fade, marked, spreading) {
        const NX = 301, R = 0.43 * w, width = 0.84 * w;
        const top = 0.2 * w, rowGap = (0.6 * w) / (ROWS - 1);
        const chosenY = top + CHOSEN * rowGap, chosenWidth = w * (0.72 + 0.24 * (CHOSEN / (ROWS - 1)));
        const chosenV = (CHOSEN / (ROWS - 1)) * 2 - 1;
        const chosen = [];
        if (open < 1) {
            setZoom(zoomTime);
            for (let i = 0; i < NX; i++) chosen.push(pattern(((i / (NX - 1)) * 2 - 1) * 1.25, chosenV) * 0.02 * w);
        }
        const flat = chosenWidth + (width - chosenWidth) * open;
        const rows = [];
        ctx.lineJoin = "round";
        for (let j = 0; j < ROWS; j++) {
            const y0 = chosenY + (top + j * rowGap - chosenY) * open;
            const rho = rowDepth(j), r = Math.tanh(rho / 2);
            // Ripples are as tall as they are long, up to a limit; in the disk they shrink with the tiles.
            const flatAmp = Math.min(0.014 * w, (0.13 * width) / Math.min(55, waveCount(rho)));
            const ringAmp = 0.05 * (1 - r * r) * R * smooth(rho / 0.6);
            const amp = flatAmp + (ringAmp - flatAmp) * wrap;
            // Bending: the row becomes an arc that keeps its lowest point at the bottom. Its length
            // goes from the chart's width to the ring's circumference, and the arc covers a growing
            // angle (none at first, a full circle at the end), like a strip of paper rolled into a ring.
            const length = flat + (2 * Math.PI * r * R - flat) * wrap * wrap; // slowly at first, to stay in view
            const span = 2 * Math.PI * wrap;
            const bend = span > 1e-3 ? length / span : 0;
            const bottom = y0 + (w / 2 + r * R - y0) * wrap;
            const pts = [];
            for (let i = 0; i < NX; i++) {
                const s = i / (NX - 1);
                const h = open * rowRipple(j, (s - 0.5) * 2 * Math.PI) * amp + (open < 1 ? (1 - open) * chosen[i] : 0);
                if (bend === 0) { pts.push([w / 2 + (s - 0.5) * flat, y0 - h]); continue; }
                const a = (s - 0.5) * span, radius = bend - h;
                pts.push([w / 2 + radius * Math.sin(a), bottom - bend + radius * Math.cos(a)]);
            }
            rows.push(pts);
            trace(ctx, pts);
            ctx.strokeStyle = colours.ink;
            ctx.lineWidth = 1;
            const inner = 1 - wrap * (1 - smooth(rho / 0.5)); // the innermost ring fades in at the centre
            ctx.globalAlpha = 0.6 * fade * smooth(open / 0.4) * inner * (1 - 0.72 * front(r));
            ctx.stroke();
        }
        if (open < 1) { // the chosen line itself
            trace(ctx, rows[CHOSEN]);
            ctx.strokeStyle = colours.accent;
            ctx.lineWidth = 2;
            ctx.globalAlpha = fade * (1 - smooth((open - 0.1) / 0.6));
            ctx.stroke();
        }
        const flatNow = smooth((open - 0.6) / 0.4) * (1 - smooth(wrap / 0.2));
        if (flatNow > 0) {
            ctx.globalAlpha = flatNow;
            label(ctx, "large ripples", [w / 2, 0.14 * w], 12);
            label(ctx, "small ripples", [w / 2, 0.84 * w], 12);
        }
        if (marked > 0) drawMarker(ctx, rows, marked);
        if (spreading > 0) drawInfluence(ctx, rows, spreading);
        ctx.globalAlpha = 1;
    }

    // Step 3: a marker on one ripple. It moves across (another place), then down (a smaller
    // ripple), then back.
    function drawMarker(ctx, rows, alpha) {
        const corners = [[0.27, 8], [0.73, 8], [0.73, 24], [0.27, 24]];
        const time = Fig.reduceMotion ? 0 : (sceneTime / 2.6) % 4, leg = Math.floor(time);
        const go = smooth((time - leg) / 0.75), from = corners[leg], to = corners[(leg + 1) % 4];
        const place = from[0] + (to[0] - from[0]) * go, row = from[1] + (to[1] - from[1]) * go;
        const half = Math.max(0.022, 0.6 / waveCount(rowDepth(row))), last = rows[0].length - 1;
        ctx.strokeStyle = colours.accent;
        ctx.lineWidth = 2.6;
        for (let j = Math.floor(row) - 1; j <= Math.floor(row) + 2; j++) {
            const near = 1 - Math.abs(j - row) / 2;
            if (near <= 0) continue;
            trace(ctx, rows[j].slice(Math.max(0, Math.round((place - half) * last)), Math.round((place + half) * last) + 1));
            ctx.globalAlpha = alpha * smooth(near * 1.4);
            ctx.stroke();
        }
    }

    // Step 4: how strongly one ripple is felt by the others. It fades with the distance d of AdS,
    // cosh d = 1 + (difference in place^2 + difference in size^2) / (2 size size'), so it reaches
    // sideways and up and down, and further sideways among the large ripples.
    const SOURCE = 19;
    function sizeOf(j) { return 5.7 / waveCount(rowDepth(j)); }
    const influenceDistance = [];
    for (let j = 0; j < ROWS; j++) {
        const z = sizeOf(j), z0 = sizeOf(SOURCE), line = [];
        for (let i = 0; i <= 300; i++) {
            const x = (i / 300 - 0.5) * 2 * Math.PI;
            line.push(Math.acosh(1 + (x * x + (z - z0) * (z - z0)) / (2 * z * z0)));
        }
        influenceDistance.push(line);
    }
    function drawInfluence(ctx, rows, alpha) {
        const LEVELS = 8, groups = [];
        const reach = Fig.reduceMotion ? 1 : (sceneTime * 0.9) % 4.2;
        for (let j = 0; j < ROWS; j++) {
            for (let i = 1; i <= 300; i++) {
                const d = influenceDistance[j][i];
                const felt = 0.95 * Math.exp(-1.5 * d) + Math.exp(-0.55 * reach) * Math.exp(-Math.pow((d - reach) / 0.32, 2));
                const g = Math.min(LEVELS, Math.round(LEVELS * felt));
                if (g > 0) (groups[g] = groups[g] || []).push([rows[j][i - 1], rows[j][i]]);
            }
        }
        ctx.strokeStyle = colours.accent;
        ctx.lineWidth = 1.9;
        groups.forEach(function (group, g) {
            ctx.beginPath();
            group.forEach(function (l) { ctx.moveTo(l[0][0], l[0][1]); ctx.lineTo(l[1][0], l[1][1]); });
            ctx.globalAlpha = (alpha * g) / LEVELS;
            ctx.stroke();
        });
    }

    // ------------------------------------------------------------------
    // Steps 5-7: AdS, and the Witten diagram.

    const tiling = H.buildTiling(7, 3, 1400);
    const edgeRadius = tiling.edges.map(function (e) {
        const p = tiling.vertices[e[0]], q = tiling.vertices[e[1]];
        return Math.min(0.985, Math.hypot(p[0] + q[0], p[1] + q[1]) / 2);
    });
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
        if (shown.gravity <= 0) return q;
        const a = energyAngle();
        const dx = 0.5 * Math.cos(a) - q[0], dy = 0.5 * Math.sin(a) - q[1];
        const edge = Math.sqrt(Math.max(0, 1 - q[0] * q[0] - q[1] * q[1]));
        // At most 85% of the way to the spot, so tiles bunch up hard but never cross over.
        const pull = shown.gravity * Math.min(0.85, 2.4 * edge * Math.exp(-(dx * dx + dy * dy) / 0.3));
        return [q[0] + pull * dx, q[1] + pull * dy];
    }

    // The lines of the diagram are shortest paths of AdS. 1 and 2 meet, turn into one particle,
    // and that one splits into the two that run out to 3 and 4.
    const legs = [H.pointsAlong(rim[0], vertex1, 160), H.pointsAlong(rim[1], vertex1, 160),
                  H.pointsAlong(vertex2, rim[2], 160), H.pointsAlong(vertex2, rim[3], 160)];
    const exchange = H.pointsAlong(vertex1, vertex2, 160);
    function along(pts, s) { return pts[Math.round(clamp01(s) * (pts.length - 1))]; }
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

    // "A heavier particle" row: two pokes, one for a light and one for a heavy particle. The bars
    // outside the rim show how strongly the rest of the rim feels each. The effect falls like
    // 1 / distance^(2 Delta), and a heavier particle has a larger Delta.
    function drawMass(ctx, R, toScreen, amount) {
        [[Math.PI, 0.5, 1.4, 4, "light particle"], [0, 2.2, 3.4, 8, "heavy particle"]].forEach(function (one) {
            const angle = one[0], delta = one[1];
            const inside = 0.62, tip = [inside * Math.cos(angle), 0];
            ctx.strokeStyle = ctx.fillStyle = colours.accent;
            ctx.globalAlpha = amount;
            ctx.lineWidth = one[2];
            ctx.beginPath();
            const p = toScreen([Math.cos(angle), 0]), q = toScreen(tip);
            ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
            ctx.stroke();
            dot(ctx, p, 5);
            dot(ctx, q, one[3]);
            label(ctx, one[4], [q[0], q[1] + 22], 11);
            ctx.strokeStyle = colours.accent;
            ctx.lineWidth = 1.6;
            const beat = 0.9 + 0.1 * Math.sin(2.5 * clock);
            ctx.beginPath();
            for (let d = -86; d <= 86; d += 2) {
                const half = (d * Math.PI) / 360, a = angle + 2 * half;
                const felt = Math.pow(1 + Math.pow(Math.sin(half), 2) / 0.02, -delta) * beat;
                const from = toScreen([1.015 * Math.cos(a), 1.015 * Math.sin(a)]);
                const to = toScreen([(1.015 + 0.13 * felt) * Math.cos(a), (1.015 + 0.13 * felt) * Math.sin(a)]);
                ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]);
            }
            ctx.stroke();
        });
        ctx.globalAlpha = 1;
    }

    //   rimIn     0 to 1 during step 2 -> 3: the rim draws itself round
    //   toTiles   0 to 1 during step 3 -> 4: the tiles appear
    //   toWitten  0 to 1 during step 4 -> 5: the Witten diagram grows in
    function drawAdS(ctx, w, rimIn, toTiles, toWitten) {
        const R = 0.43 * w;
        const toScreen = function (q) { return [w / 2 + R * q[0], w / 2 - R * q[1]]; };
        const view = { scale: R, toScreen: toScreen };
        const at = function (q) { return toScreen(move(q)); };

        // The tiling: every tile is the same size inside AdS.
        ctx.strokeStyle = colours.ink;
        const tileAlpha = 0.6 - 0.4 * toWitten + 0.15 * shown.gravity;
        ctx.lineWidth = 0.9 - 0.2 * toWitten;
        const SHADES = 6; // lines drawn together in groups, by how far the front has passed them
        const groups = [];
        tiling.edges.forEach(function (e, i) {
            const g = Math.round(SHADES * front(edgeRadius[i]));
            if (g > 0) (groups[g] = groups[g] || []).push(e);
        });
        groups.forEach(function (group, g) {
            ctx.globalAlpha = (tileAlpha * g) / SHADES;
            ctx.beginPath();
            group.forEach(function (e) {
                H.geodesicPath(ctx, sag(move(tiling.vertices[e[0]])), sag(move(tiling.vertices[e[1]])), view);
            });
            ctx.stroke();
        });

        // Step 5: one tile walks from the middle to the rim and back. Its size inside AdS never changes.
        const walker = smooth((toTiles - 0.75) / 0.25) * (1 - smooth(toWitten / 0.4));
        if (walker > 0) {
            const rho = 1.75 * (1 - Math.cos(0.75 * clock)), a = 0.5 + 0.21 * clock, b = Math.tanh(rho / 2);
            const corners = tiling.vertices.slice(0, 7).map(function (q) { return H.moveInDisk(q, [b * Math.cos(a), b * Math.sin(a)], 1, 0); });
            ctx.strokeStyle = colours.accent;
            ctx.lineWidth = 2;
            ctx.globalAlpha = walker;
            ctx.beginPath();
            corners.forEach(function (q, i) { H.geodesicPath(ctx, q, corners[(i + 1) % 7], view); });
            ctx.stroke();
            ctx.strokeStyle = colours.ink;
        }

        // The rim, where the CFT lives: it draws itself round from the bottom (where the
        // rings rolled up from) and closes at the top.
        const rimDrawn = smooth(rimIn / 0.7);
        ctx.globalAlpha = Math.min(1, 0.4 + rimIn);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(w / 2, w / 2, R, Math.PI / 2 - Math.PI * rimDrawn, Math.PI / 2 + Math.PI * rimDrawn);
        ctx.stroke();

        // Depth: near the rim = fine detail on the rim, deep inside = large scales.
        if (shown.depth > 0) {
            ctx.globalAlpha = 0.9 * shown.depth;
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
        if (shown.gravity > 0) {
            const a = energyAngle();
            ctx.strokeStyle = colours.accent;
            ctx.lineCap = "round";
            [[9, 0.15], [4, 0.9]].forEach(function (s) {
                ctx.globalAlpha = shown.gravity * s[1] * (0.85 + 0.15 * Math.sin(clock * 3));
                ctx.lineWidth = s[0];
                ctx.beginPath();
                ctx.arc(w / 2, w / 2, R, -a - 0.42, -a + 0.42);
                ctx.stroke();
            });
            ctx.lineCap = "butt";
            ctx.globalAlpha = shown.gravity;
            label(ctx, "energy", toScreen([1.12 * Math.cos(a), 1.12 * Math.sin(a)]), 11);
            ctx.strokeStyle = colours.ink;
        }

        if (shown.mass > 0) drawMass(ctx, R, toScreen, shown.mass);

        // The Witten diagram. Rows of the dictionary that are about something else hide it.
        const diagramAlpha = smooth((toWitten - 0.3) / 0.7) * (1 - Math.max(shown.gravity, shown.mass, shown.depth));
        if (diagramAlpha <= 0) { ctx.globalAlpha = 1; return; }
        const two = shown.particle; // "a type of particle" row: 1 and 2 become wavy, with open circles
        ctx.strokeStyle = colours.accent;
        ctx.fillStyle = colours.accent;
        ctx.globalAlpha = diagramAlpha;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        legs.forEach(function (pts, i) {
            const seen = pts.map(at);
            if (i < 2 && two > 0) { H.wigglyPath(ctx, seen, 11, 4.5 * two); return; }
            seen.forEach(function (p, k) { if (k === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
        });
        H.wigglyPath(ctx, exchange.map(at), 11, 4.5);
        ctx.stroke();
        // The pulse: in from 1 and 2, along the particle they turn into, out to 3 and 4.
        const phase = witten;
        if (phase < 0.35) {
            [0, 1].forEach(function (i) { dot(ctx, at(along(legs[i], phase / 0.35)), 3.5); });
        } else if (phase < 0.6) {
            dot(ctx, at(along(exchange, (phase - 0.35) / 0.25)), 3.5);
        } else if (phase < 0.95) {
            [2, 3].forEach(function (i) { dot(ctx, at(along(legs[i], (phase - 0.6) / 0.35)), 3.5); });
        }
        [vertex1, vertex2].forEach(function (v) { dot(ctx, at(v), 3); });

        // Rim points (the operators of the CFT) and their labels.
        rim.forEach(function (q, i) {
            const flash = (i < 2 && phase < 0.08) || (i >= 2 && phase > 0.93);
            ctx.fillStyle = colours.accent;
            ctx.globalAlpha = diagramAlpha;
            dot(ctx, at(q), (flash ? 7 : 5) + two);
            if (i < 2 && two > 0) { ctx.fillStyle = colours.paper; ctx.globalAlpha = diagramAlpha * two; dot(ctx, at(q), 3.6); }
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
        const toPattern = smooth(progress);                  // step 1 -> 2: the zooming pattern
        const leave = smooth((progress - 1) / 0.35);         // step 2 -> 3: all lines but one fade
        const open = smooth((progress - 1.35) / 0.65);       //              and that one separates
        const marked = smooth((progress - 1.9) / 0.1) * (1 - smooth((progress - 2.2) / 0.3));
        const spreading = smooth((progress - 2.6) / 0.3) * (1 - smooth((progress - 3.02) / 0.15));
        const wrap = smooth((progress - 3.05) / 0.5);        // step 4 -> 5: the chart bends into rings,
        const rimIn = smooth((progress - 3.48) / 0.2);      //              the rim appears
        const toTiles = smooth((progress - 3.55) / 0.45);    //              and the tiles spread
        const toWitten = smooth(progress - 4);               // step 5 -> 6: the diagram grows in
        const ringsFade = 1 - smooth(toWitten / 0.6);        // the pale rings go when the diagram comes
        toTilesNow = toTiles;
        if (leave < 1) drawSheet(ctx, w, toPattern, 1 - leave);
        if (leave > 0 && ringsFade > 0) drawChart(ctx, w, open, wrap, ringsFade * (open > 0 ? 1 : leave), marked, spreading);
        if (rimIn > 0) drawAdS(ctx, w, rimIn, toTiles, toWitten);
    }

    Fig.animateWhileVisible(canvas, function (dt) {
        clock += dt;
        progress += (scrollTarget() - progress) * Math.min(1, dt * 6);
        const nowScene = Math.round(progress);
        if (nowScene !== scene) { scene = nowScene; sceneTime = 0; showScene(); }
        sceneTime += dt;
        const motion = Fig.reduceMotion ? 0 : 1;

        // Step 1: two particles meet, again and again.
        if (progress < 1) field.update(motion ? clock : field.STILL);

        // Step 2: the endless zoom.
        if (progress > 0.3 && progress < 2) zoomTime += dt * 0.18 * motion;
        zoomCaption.textContent = "zoomed in ×" + Math.round(Math.pow(2, zoomTime % 40)).toLocaleString() + ": new details, same look";


        // The Witten diagram keeps playing.
        witten = (witten + dt * 0.25 * motion) % 1;

        // The pictures of the dictionary rows ease in and out.
        Object.keys(shown).forEach(function (row) {
            const goal = scene === DICTIONARY && entry === row ? 1 : 0;
            shown[row] += (goal - shown[row]) * Math.min(1, dt * 3);
            if (shown[row] < 1e-3) shown[row] = 0;
        });

        // The "moving" row: drift through AdS.
        let goal = [0, 0];
        if (scene === DICTIONARY && entry === "moving") {
            const a = clock * 0.9;
            goal = [0.35 * Math.cos(a), 0.35 * Math.sin(a)];
        }
        centre[0] += (goal[0] - centre[0]) * Math.min(1, dt * 3);
        centre[1] += (goal[1] - centre[1]) * Math.min(1, dt * 3);
        if (Math.hypot(centre[0], centre[1]) < 1e-4) centre = [0, 0];

        draw();
    });
})();
