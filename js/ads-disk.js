// Header figure: a slice of AdS drawn as the Poincaré disk.
//
//   - a {7,3} tiling (every heptagon has the same size in AdS),
//   - the boundary circle, where the CFT lives,
//   - a Witten diagram: four boundary points, two bulk vertices, a gluon exchanged between them.
//
// The whole picture is moved by an isometry of AdS. On the boundary circle an
// isometry acts as a conformal map, so the boundary points slide along the circle.
// Dragging moves the centre of the tiling to the pointer.

(function () {
    "use strict";
    const canvas = document.getElementById("ads-disk");
    if (!canvas) return;
    const H = window.Hyperbolic;

    const tiling = H.buildTiling(7, 3, 2600);

    function onCircle(deg) {
        const t = (deg * Math.PI) / 180;
        return [Math.cos(t), Math.sin(t)];
    }
    const boundaryPoints = [onCircle(148), onCircle(212), onCircle(32), onCircle(-32)];
    const bulkLeft = [-0.34, 0], bulkRight = [0.34, 0];

    let colours = Fig.colours();
    Fig.onColourSchemeChange(function () { colours = Fig.colours(); draw(); });

    const view = { scale: 1, toScreen: null };
    const screen = Fig.sharpCanvas(canvas, function (s) {
        view.scale = s.width / 2 - 2;
        view.toScreen = function (p) { return [s.width / 2 + view.scale * p[0], s.width / 2 - view.scale * p[1]]; };
        draw();
    });

    // Motion state.
    let phi = 0, clock = 0, dragging = false;
    let centre = [0.18, 0.08], target = centre.slice();
    function idleTarget(t) {
        return [0.26 * Math.sin(t * 0.11), 0.18 * Math.sin(t * 0.17 + 1.0)];
    }

    function draw() {
        const ctx = screen.ctx, size = screen.width, radius = view.scale;
        if (!size) return;
        ctx.clearRect(0, 0, size, size);
        const cosPhi = Math.cos(phi), sinPhi = Math.sin(phi);
        const move = function (p) { return H.moveInDisk(p, centre, cosPhi, sinPhi); };

        // Tiling.
        const moved = tiling.vertices.map(move);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, radius, 0, 2 * Math.PI);
        ctx.clip();
        ctx.strokeStyle = colours.ink;
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let i = 0; i < tiling.edges.length; i++) {
            const u = moved[tiling.edges[i][0]], v = moved[tiling.edges[i][1]];
            const dx = (u[0] - v[0]) * radius, dy = (u[1] - v[1]) * radius;
            if (dx * dx + dy * dy < 0.6) continue; // smaller than a pixel
            H.geodesicPath(ctx, u, v, view);
        }
        ctx.stroke();
        ctx.restore();

        // Boundary circle.
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, radius, 0, 2 * Math.PI);
        ctx.stroke();

        // Witten diagram.
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colours.accent;
        ctx.fillStyle = colours.accent;
        ctx.lineWidth = 1.5;
        const left = move(bulkLeft), right = move(bulkRight);
        const ends = boundaryPoints.map(move);
        ctx.beginPath();
        H.geodesicPath(ctx, ends[0], left, view);
        H.geodesicPath(ctx, ends[1], left, view);
        H.geodesicPath(ctx, ends[2], right, view);
        H.geodesicPath(ctx, ends[3], right, view);
        ctx.stroke();
        ctx.beginPath();
        H.wigglyPath(ctx, H.pointsAlong(left, right, 160).map(view.toScreen), 9, 3.2);
        ctx.stroke();

        const dot = function (p, r) {
            const s = view.toScreen(p);
            ctx.beginPath();
            ctx.arc(s[0], s[1], r, 0, 2 * Math.PI);
            ctx.fill();
        };
        ends.forEach(function (p) { dot(p, 3.6); });
        dot(left, 2.6);
        dot(right, 2.6);

        // A signal travelling in from two operators, across, and out to the other two.
        if (!Fig.reduceMotion) {
            const cycle = (clock / 7) % 1;
            const at = function (u, v, s) { return H.pointsAlong(u, v, 60)[Math.round(s * 60)]; };
            if (cycle < 0.35) {
                dot(at(ends[0], left, cycle / 0.35), 2.4);
                dot(at(ends[1], left, cycle / 0.35), 2.4);
            } else if (cycle < 0.6) {
                dot(at(left, right, (cycle - 0.35) / 0.25), 2.4);
            } else if (cycle < 0.95) {
                dot(at(right, ends[2], (cycle - 0.6) / 0.35), 2.4);
                dot(at(right, ends[3], (cycle - 0.6) / 0.35), 2.4);
            }
        }
    }

    Fig.animateWhileVisible(canvas, function (dt) {
        clock += dt;
        if (!Fig.reduceMotion) {
            phi += dt * 0.04;
            if (!dragging) target = idleTarget(clock);
        }
        centre[0] += (target[0] - centre[0]) * Math.min(1, dt * 3);
        centre[1] += (target[1] - centre[1]) * Math.min(1, dt * 3);
        draw();
    });

    // Dragging: the centre of the tiling follows the pointer.
    function pointerToDisk(e) {
        const rect = canvas.getBoundingClientRect();
        let x = (e.clientX - rect.left - rect.width / 2) / view.scale;
        let y = -(e.clientY - rect.top - rect.height / 2) / view.scale;
        const r = Math.hypot(x, y), limit = 0.7;
        if (r > limit) { x *= limit / r; y *= limit / r; }
        return [x, y];
    }
    canvas.addEventListener("pointerdown", function (e) {
        dragging = true;
        canvas.setPointerCapture(e.pointerId);
        target = pointerToDisk(e);
    });
    canvas.addEventListener("pointermove", function (e) { if (dragging) target = pointerToDisk(e); });
    canvas.addEventListener("pointerup", function () { dragging = false; });
    canvas.addEventListener("pointercancel", function () { dragging = false; });
})();
