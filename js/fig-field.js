// Figure 1: a field is a sheet that fills space; particles are ripples on it.
//
// The sheet is a 2D grid of heights obeying the wave equation,
//   next = 2 * now - previous + c^2 * (sum of 4 neighbours - 4 * now),
// drawn as rows of lines seen slightly from above.
// Clicking drops a pulse; "Send a particle" launches a travelling wave packet.

(function () {
    "use strict";
    const canvas = document.getElementById("fig-field");
    if (!canvas) return;

    const NX = 110, NY = 44;
    const C2 = 0.25;          // (wave speed)^2 in grid units; must stay below 0.5 for stability
    const SPONGE = 7;         // cells near the edge that absorb waves
    let now = new Float32Array(NX * NY);
    let previous = new Float32Array(NX * NY);
    let next = new Float32Array(NX * NY);

    // Damping per step: almost none in the middle, strong near the edges.
    const damping = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) {
        for (let i = 0; i < NX; i++) {
            const d = Math.min(i, j, NX - 1 - i, NY - 1 - j);
            damping[j * NX + i] = d >= SPONGE ? 0.9995 : 0.86 + 0.14 * (d / SPONGE);
        }
    }

    function step() {
        for (let j = 1; j < NY - 1; j++) {
            for (let i = 1; i < NX - 1; i++) {
                const k = j * NX + i;
                const laplacian = now[k - 1] + now[k + 1] + now[k - NX] + now[k + NX] - 4 * now[k];
                next[k] = (2 * now[k] - previous[k] + C2 * laplacian) * damping[k];
            }
        }
        const t = previous; previous = now; now = next; next = t;
    }

    // A bump at rest at grid point (ci, cj): it spreads out as a ring.
    function pulse(ci, cj, height) {
        for (let j = 1; j < NY - 1; j++) {
            for (let i = 1; i < NX - 1; i++) {
                const r2 = (i - ci) * (i - ci) + (j - cj) * (j - cj);
                const b = height * Math.exp(-r2 / 6);
                now[j * NX + i] += b;
                previous[j * NX + i] += b;
            }
        }
    }

    // A wave packet moving to the right: a lump that keeps travelling, i.e. a particle.
    // It moves half a cell per step, so the previous step is the same packet half a cell to the left.
    function launchParticle() {
        const cj = NY * (0.3 + 0.4 * Math.random()), ci = SPONGE + 8;
        const packet = function (i, j, shift) {
            const x = i - (ci + shift), y = j - cj;
            return 1.1 * Math.exp(-(x * x) / 22 - (y * y) / 30) * Math.cos(0.9 * x);
        };
        for (let j = 1; j < NY - 1; j++) {
            for (let i = 1; i < NX - 1; i++) {
                now[j * NX + i] += packet(i, j, 0);
                previous[j * NX + i] += packet(i, j, -0.5);
            }
        }
    }

    let colours = Fig.colours();
    Fig.onColourSchemeChange(function () { colours = Fig.colours(); draw(); });
    const screen = Fig.sharpCanvas(canvas, function () { draw(); });

    // Where row j, column i sits on screen (before adding the height).
    function layout() {
        const w = screen.width, h = screen.height;
        return {
            top: h * 0.12,
            rowGap: (h * 0.8) / (NY - 1),
            spread: function (j) { return w * (0.72 + 0.24 * (j / (NY - 1))); },
            cx: w / 2,
            amp: h * 0.11,
        };
    }

    function draw() {
        const ctx = screen.ctx, w = screen.width, h = screen.height;
        if (!w) return;
        ctx.clearRect(0, 0, w, h);
        const L = layout();
        ctx.lineWidth = 1;
        ctx.lineJoin = "round";
        for (let j = 0; j < NY; j++) {
            const y0 = L.top + j * L.rowGap;
            const spread = L.spread(j);
            const x0 = L.cx - spread / 2;
            ctx.beginPath();
            for (let i = 0; i < NX; i++) {
                const x = x0 + (spread * i) / (NX - 1);
                const y = y0 - now[j * NX + i] * L.amp;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            // Paper under each line hides the rows behind it.
            ctx.lineTo(x0 + spread, h);
            ctx.lineTo(x0, h);
            ctx.closePath();
            ctx.fillStyle = colours.paper;
            ctx.fill();
            // Re-stroke only the top edge.
            ctx.beginPath();
            let peak = 0;
            for (let i = 0; i < NX; i++) {
                const v = now[j * NX + i];
                if (Math.abs(v) > peak) peak = Math.abs(v);
                const x = x0 + (spread * i) / (NX - 1);
                const y = y0 - v * L.amp;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = peak > 0.12 ? colours.accent : colours.ink;
            ctx.globalAlpha = 0.35 + 0.5 * (j / (NY - 1));
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    }

    // Until the visitor touches it, the sheet gets an occasional pulse or particle by itself.
    let touched = false, timer = 0, autoCount = 0;
    Fig.animateWhileVisible(canvas, function (dt) {
        if (!touched && !Fig.reduceMotion) {
            timer -= dt;
            if (timer <= 0) {
                if (autoCount % 2 === 0) launchParticle();
                else pulse(SPONGE + Math.random() * (NX - 2 * SPONGE), SPONGE + Math.random() * (NY - 2 * SPONGE), 1.2);
                autoCount++;
                timer = 3.2;
            }
        }
        step(); step();
        draw();
    });

    canvas.addEventListener("pointerdown", function (e) {
        touched = true;
        const rect = canvas.getBoundingClientRect();
        const L = layout();
        const y = e.clientY - rect.top, x = e.clientX - rect.left;
        const j = Math.max(1, Math.min(NY - 2, Math.round((y - L.top) / L.rowGap)));
        const spread = L.spread(j);
        const i = Math.max(1, Math.min(NX - 2, Math.round(((x - (L.cx - spread / 2)) / spread) * (NX - 1))));
        pulse(i, j, 1.4);
    });

    document.getElementById("fig-field-particle").addEventListener("click", function () {
        touched = true;
        launchParticle();
    });
    document.getElementById("fig-field-calm").addEventListener("click", function () {
        touched = true;
        now.fill(0);
        previous.fill(0);
    });
})();
