// Figure 3: an AdS correlator turns into a flat-space scattering amplitude.
//
// The same Witten diagram (four legs to the boundary, a gluon exchanged in the middle)
// is drawn with the AdS radius L growing compared to the size of the process.
// We keep the process the same size on screen. Then the boundary circle recedes,
// the tiles (fixed size in units of L) grow, the geodesics straighten,
// and the diagram becomes an ordinary Feynman diagram in flat space.
//
// The two bulk vertices sit at distance 1 from the centre (in the units of the process),
// which in the Poincaré disk is the radius z = tanh(1 / (2 L)).

(function () {
    "use strict";
    const canvas = document.getElementById("fig-flat");
    const slider = document.getElementById("fig-flat-size");
    const readout = document.getElementById("fig-flat-readout");
    if (!canvas) return;
    const H = window.Hyperbolic;

    const tiling = H.buildTiling(7, 3, 1500);
    const L_MIN = 0.7, L_MAX = 40;
    function radiusFromSlider(v) { return L_MIN * Math.pow(L_MAX / L_MIN, v / 100); }
    function sliderFromRadius(L) { return (100 * Math.log(L / L_MIN)) / Math.log(L_MAX / L_MIN); }

    function onCircle(deg) {
        const t = (deg * Math.PI) / 180;
        return [Math.cos(t), Math.sin(t)];
    }
    const boundaryPoints = [onCircle(145), onCircle(215), onCircle(35), onCircle(-35)];

    let colours = Fig.colours();
    Fig.onColourSchemeChange(function () { colours = Fig.colours(); draw(); });
    const screen = Fig.sharpCanvas(canvas, function () { draw(); });

    let L = radiusFromSlider(parseFloat(slider.value));

    function describe() {
        let word;
        if (L < 2) word = "strongly curved: an AdS correlator";
        else if (L < 10) word = "curvature fading";
        else word = "almost flat: a scattering amplitude";
        readout.textContent = "AdS radius " + L.toFixed(1) + "× the process · " + word;
    }

    function draw() {
        const ctx = screen.ctx, w = screen.width, h = screen.height;
        if (!w) return;
        ctx.clearRect(0, 0, w, h);
        const zv = Math.tanh(1 / (2 * L));
        const scale = (0.25 * w) / zv; // pixels per disk unit
        const view = {
            scale: scale,
            toScreen: function (p) { return [w / 2 + scale * p[0], h / 2 - scale * p[1]]; },
        };

        // Clip to the inside of the boundary circle (or the whole canvas once it is off screen).
        ctx.save();
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, scale, 0, 2 * Math.PI);
        ctx.clip();

        // Tiling, skipping edges that lie entirely off one side of the canvas.
        ctx.strokeStyle = colours.ink;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        const m = 20;
        const pts = tiling.vertices.map(view.toScreen);
        for (let i = 0; i < tiling.edges.length; i++) {
            const a = pts[tiling.edges[i][0]], b = pts[tiling.edges[i][1]];
            if ((a[0] < -m && b[0] < -m) || (a[0] > w + m && b[0] > w + m) ||
                (a[1] < -m && b[1] < -m) || (a[1] > h + m && b[1] > h + m)) continue;
            const dx = a[0] - b[0], dy = a[1] - b[1];
            if (dx * dx + dy * dy < 0.6) continue;
            H.geodesicPath(ctx, tiling.vertices[tiling.edges[i][0]], tiling.vertices[tiling.edges[i][1]], view);
        }
        ctx.stroke();
        ctx.restore();

        // Boundary circle, while it is still on screen.
        if (scale < 3 * w) {
            ctx.globalAlpha = 0.85;
            ctx.strokeStyle = colours.ink;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(w / 2, h / 2, scale, 0, 2 * Math.PI);
            ctx.stroke();
            if (scale < 0.55 * w) {
                ctx.globalAlpha = 1;
                ctx.fillStyle = colours.muted;
                ctx.font = "10px 'IBM Plex Mono', monospace";
                ctx.textAlign = "center";
                ctx.fillText("boundary: the CFT lives here", w / 2, h / 2 + scale + 14);
            }
        }

        // Witten diagram.
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colours.accent;
        ctx.fillStyle = colours.accent;
        ctx.lineWidth = 1.6;
        const left = [-zv, 0], right = [zv, 0];
        ctx.beginPath();
        H.geodesicPath(ctx, boundaryPoints[0], left, view);
        H.geodesicPath(ctx, boundaryPoints[1], left, view);
        H.geodesicPath(ctx, boundaryPoints[2], right, view);
        H.geodesicPath(ctx, boundaryPoints[3], right, view);
        ctx.stroke();
        ctx.beginPath();
        H.wigglyPath(ctx, H.pointsAlong(left, right, 80).map(view.toScreen), 9, 3.4);
        ctx.stroke();
        [left, right].forEach(function (p) {
            const s = view.toScreen(p);
            ctx.beginPath();
            ctx.arc(s[0], s[1], 3, 0, 2 * Math.PI);
            ctx.fill();
        });
        boundaryPoints.forEach(function (p) {
            const s = view.toScreen(p);
            if (s[0] < -5 || s[0] > w + 5 || s[1] < -5 || s[1] > h + 5) return;
            ctx.beginPath();
            ctx.arc(s[0], s[1], 3.6, 0, 2 * Math.PI);
            ctx.fill();
        });
    }

    // Until the visitor moves the slider, the radius sweeps slowly up and down by itself.
    let touched = false, clock = 0;
    Fig.animateWhileVisible(canvas, function (dt) {
        if (touched || Fig.reduceMotion) return;
        clock += dt;
        const v = 50 - 50 * Math.cos((2 * Math.PI * clock) / 16);
        slider.value = v;
        L = radiusFromSlider(v);
        describe();
        draw();
    });

    slider.addEventListener("input", function () {
        touched = true;
        L = radiusFromSlider(parseFloat(slider.value));
        describe();
        draw();
    });

    slider.value = sliderFromRadius(L);
    describe();
})();
