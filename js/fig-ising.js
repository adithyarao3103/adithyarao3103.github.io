// Figure 2: a magnet near its critical temperature (the 2D Ising model).
//
// Each cell is a tiny magnet pointing up (dark) or down (light). Neighbours like to
// agree; heat makes them flip at random. We update them with the Metropolis rule:
// flip a cell if that lowers the energy, otherwise flip it with probability exp(-energy cost / T).
//
// Below the lattice we plot how strongly two cells a distance r apart agree,
//   G(r) = average of (spin at x) * (spin at x + r).
// At the critical temperature T = 2 / ln(1 + sqrt 2) = 2.269, CFT predicts G(r) falls like r^(-1/4).

(function () {
    "use strict";
    const canvas = document.getElementById("fig-ising");
    const plot = document.getElementById("fig-ising-plot");
    const slider = document.getElementById("fig-ising-temp");
    const readout = document.getElementById("fig-ising-readout");
    if (!canvas) return;

    const N = 96;
    const T_CRITICAL = 2 / Math.log(1 + Math.SQRT2);
    const R_MAX = 32;
    const spins = new Int8Array(N * N);
    for (let k = 0; k < N * N; k++) spins[k] = Math.random() < 0.5 ? 1 : -1;

    let T = parseFloat(slider.value);
    let flipChance4 = Math.exp(-4 / T), flipChance8 = Math.exp(-8 / T);
    function setTemperature(value) {
        T = value;
        flipChance4 = Math.exp(-4 / T);
        flipChance8 = Math.exp(-8 / T);
        const near = Math.abs(T - T_CRITICAL) < 0.04;
        const word = near ? "critical point" : T < T_CRITICAL ? "cold, ordered" : "hot, disordered";
        readout.textContent = "temperature " + T.toFixed(2) + " · " + word;
    }
    setTemperature(T);

    // One sweep: update all "black" cells of the checkerboard, then all "white" ones.
    function sweep() {
        for (let parity = 0; parity < 2; parity++) {
            for (let y = 0; y < N; y++) {
                const up = ((y + N - 1) % N) * N, down = ((y + 1) % N) * N, row = y * N;
                for (let x = (y + parity) % 2; x < N; x += 2) {
                    const left = (x + N - 1) % N, right = (x + 1) % N;
                    const s = spins[row + x];
                    const neighbours = spins[row + left] + spins[row + right] + spins[up + x] + spins[down + x];
                    const cost = 2 * s * neighbours; // energy change if this cell flips
                    if (cost <= 0 || (cost === 4 && Math.random() < flipChance4) || (cost === 8 && Math.random() < flipChance8)) {
                        spins[row + x] = -s;
                    }
                }
            }
        }
    }

    // Correlation G(r), averaged along both axes and smoothed over time.
    const G = new Float32Array(R_MAX + 1).fill(0);
    let measured = false;
    function measure() {
        for (let r = 0; r <= R_MAX; r++) {
            let sum = 0;
            for (let y = 0; y < N; y++) {
                const row = y * N, rowR = ((y + r) % N) * N;
                for (let x = 0; x < N; x++) {
                    const s = spins[row + x];
                    sum += s * (spins[row + ((x + r) % N)] + spins[rowR + x]);
                }
            }
            const value = sum / (2 * N * N);
            G[r] = measured ? 0.88 * G[r] + 0.12 * value : value;
        }
        measured = true;
    }

    let colours = Fig.colours();
    let image = null, offscreen = document.createElement("canvas");
    offscreen.width = N;
    offscreen.height = N;
    const offCtx = offscreen.getContext("2d");
    function makeImage() {
        image = offCtx.createImageData(N, N);
    }
    makeImage();
    Fig.onColourSchemeChange(function () { colours = Fig.colours(); });

    const latticeScreen = Fig.sharpCanvas(canvas, function () { drawLattice(); });
    const plotScreen = Fig.sharpCanvas(plot, function () { drawPlot(); });

    function drawLattice() {
        const ctx = latticeScreen.ctx, w = latticeScreen.width;
        if (!w) return;
        const upColour = Fig.rgb(colours.ink), downColour = Fig.rgb(colours.paper);
        const data = image.data;
        for (let k = 0; k < N * N; k++) {
            const c = spins[k] > 0 ? upColour : downColour;
            data[4 * k] = c[0]; data[4 * k + 1] = c[1]; data[4 * k + 2] = c[2]; data[4 * k + 3] = 255;
        }
        offCtx.putImageData(image, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, latticeScreen.height);
        ctx.drawImage(offscreen, 0, 0, w, latticeScreen.height);
        ctx.strokeStyle = colours.ink;
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, w - 1, latticeScreen.height - 1);
    }

    function drawPlot() {
        const ctx = plotScreen.ctx, w = plotScreen.width, h = plotScreen.height;
        if (!w) return;
        ctx.clearRect(0, 0, w, h);
        const left = 8, right = w - 8, top = 10, bottom = h - 22;
        const X = function (r) { return left + ((right - left) * r) / R_MAX; };
        const Y = function (g) { return bottom - (bottom - top) * Math.max(0, Math.min(1, g)); };

        // Axes.
        ctx.strokeStyle = colours.rule;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom);
        ctx.stroke();
        ctx.fillStyle = colours.muted;
        ctx.font = "10px 'IBM Plex Mono', monospace";
        ctx.textBaseline = "top";
        ctx.fillText("distance between two cells →", left, bottom + 6);
        ctx.textAlign = "right";
        ctx.fillText("how much they agree", right, top - 2);
        ctx.textAlign = "left";

        if (!measured) return;

        // CFT prediction at the critical point: G(r) proportional to r^(-1/4).
        // Matched to the measurement at r = 4, past the distortion from the grid spacing.
        ctx.strokeStyle = colours.ink;
        ctx.globalAlpha = 0.55;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        for (let r = 1; r <= R_MAX; r++) {
            const g = G[4] * Math.pow(r / 4, -0.25);
            if (r === 1) ctx.moveTo(X(r), Y(g)); else ctx.lineTo(X(r), Y(g));
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Measured curve.
        ctx.strokeStyle = colours.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let r = 0; r <= R_MAX; r++) {
            if (r === 0) ctx.moveTo(X(r), Y(G[r])); else ctx.lineTo(X(r), Y(G[r]));
        }
        ctx.stroke();
    }

    // Start from a settled magnet at the starting temperature instead of pure noise.
    for (let i = 0; i < 800; i++) sweep();

    let frameCount = 0;
    Fig.animateWhileVisible(canvas, function () {
        sweep(); sweep(); sweep();
        if (frameCount % 6 === 0) { measure(); drawPlot(); }
        frameCount++;
        drawLattice();
    });

    slider.addEventListener("input", function () { setTemperature(parseFloat(slider.value)); });
    document.getElementById("fig-ising-critical").addEventListener("click", function () {
        slider.value = T_CRITICAL.toFixed(2);
        setTemperature(T_CRITICAL);
    });
})();
