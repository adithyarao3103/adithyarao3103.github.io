// Geometry of the Poincaré disk (a slice of AdS), shared by the AdS figures.
// Points are stored as [x, y] with x^2 + y^2 < 1; the boundary circle is x^2 + y^2 = 1.

window.Hyperbolic = (function () {
    "use strict";

    // Disk isometry: rotate by phi, then move the origin to b.
    //   w = (e^{i phi} z + b) / (1 + conj(b) e^{i phi} z)
    function moveInDisk(z, b, cosPhi, sinPhi) {
        const rx = z[0] * cosPhi - z[1] * sinPhi;
        const ry = z[0] * sinPhi + z[1] * cosPhi;
        const numX = rx + b[0], numY = ry + b[1];
        const denX = 1 + (b[0] * rx + b[1] * ry);
        const denY = b[0] * ry - b[1] * rx;
        const d = denX * denX + denY * denY;
        return [(numX * denX + numY * denY) / d, (numY * denX - numX * denY) / d];
    }

    // The geodesic through u and v is a circle meeting the boundary at right angles.
    // Its centre c satisfies c.u = (|u|^2+1)/2 and c.v = (|v|^2+1)/2.
    // Returns null when the geodesic is a straight diameter.
    function geodesicCircle(u, v) {
        const det = u[0] * v[1] - u[1] * v[0];
        if (Math.abs(det) < 1e-12) return null;
        const a = (u[0] * u[0] + u[1] * u[1] + 1) / 2;
        const b = (v[0] * v[0] + v[1] * v[1] + 1) / 2;
        const cx = (a * v[1] - b * u[1]) / det;
        const cy = (b * u[0] - a * v[0]) / det;
        return { cx: cx, cy: cy, r: Math.sqrt(cx * cx + cy * cy - 1) };
    }

    // Reflect z in the geodesic through u and v.
    function reflect(z, u, v) {
        const g = geodesicCircle(u, v);
        if (g === null) {
            const p = Math.hypot(u[0], u[1]) > Math.hypot(v[0], v[1]) ? u : v;
            const len = Math.hypot(p[0], p[1]);
            const dx = p[0] / len, dy = p[1] / len;
            const dot = z[0] * dx + z[1] * dy;
            return [2 * dot * dx - z[0], 2 * dot * dy - z[1]];
        }
        const ex = z[0] - g.cx, ey = z[1] - g.cy;
        const s = (g.r * g.r) / (ex * ex + ey * ey);
        return [g.cx + ex * s, g.cy + ey * s];
    }

    // Points along the geodesic from u to v (n + 1 points, including both ends).
    function pointsAlong(u, v, n) {
        const g = geodesicCircle(u, v);
        const out = [];
        if (g === null || g.r > 1e4) {
            for (let i = 0; i <= n; i++) {
                const s = i / n;
                out.push([u[0] + (v[0] - u[0]) * s, u[1] + (v[1] - u[1]) * s]);
            }
            return out;
        }
        const a1 = Math.atan2(u[1] - g.cy, u[0] - g.cx);
        let diff = Math.atan2(v[1] - g.cy, v[0] - g.cx) - a1;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        for (let i = 0; i <= n; i++) {
            const t = a1 + diff * (i / n);
            out.push([g.cx + g.r * Math.cos(t), g.cy + g.r * Math.sin(t)]);
        }
        return out;
    }

    // Add the geodesic from u to v to the current canvas path.
    // view.toScreen maps disk points to pixels; view.scale is pixels per disk unit.
    function geodesicPath(ctx, u, v, view) {
        const su = view.toScreen(u), sv = view.toScreen(v);
        const chord = Math.hypot(su[0] - sv[0], su[1] - sv[1]);
        const g = geodesicCircle(u, v);
        // Nearly straight (bulge under a third of a pixel): draw a straight line.
        if (g === null || chord < 3 || (chord * chord) / (8 * g.r * view.scale) < 0.3) {
            ctx.moveTo(su[0], su[1]);
            ctx.lineTo(sv[0], sv[1]);
            return;
        }
        const c = view.toScreen([g.cx, g.cy]);
        const a1 = Math.atan2(su[1] - c[1], su[0] - c[0]);
        const a2 = Math.atan2(sv[1] - c[1], sv[0] - c[0]);
        let diff = a2 - a1;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        ctx.moveTo(su[0], su[1]);
        ctx.arc(c[0], c[1], g.r * view.scale, a1, a1 + diff, diff < 0);
    }

    // A wiggly line along a list of screen points, like a gluon in a Feynman diagram.
    function wigglyPath(ctx, path, wavelength, amplitude) {
        let length = 0;
        for (let i = 1; i < path.length; i++) {
            length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        }
        const waves = Math.max(3, Math.round(length / wavelength));
        for (let i = 0; i < path.length; i++) {
            const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
            const tx = b[0] - a[0], ty = b[1] - a[1];
            const tl = Math.hypot(tx, ty) || 1;
            const s = i / (path.length - 1);
            const off = amplitude * Math.sin(s * waves * 2 * Math.PI) * Math.sin(Math.PI * s);
            const x = path[i][0] - (ty / tl) * off, y = path[i][1] + (tx / tl) * off;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
    }

    // A tiling of the disk by regular polygons: `sides`-gons, `perCorner` meeting at each corner.
    // Returns unique corner points and edges (pairs of indices into the corner list).
    function buildTiling(sides, perCorner, maxTiles) {
        const cornerRadius = Math.sqrt(
            Math.cos(Math.PI / sides + Math.PI / perCorner) /
            Math.cos(Math.PI / sides - Math.PI / perCorner)
        );
        const vertices = [], vertexIndex = new Map();
        const edges = [], edgeSeen = new Set();
        const keyOf = function (p) { return Math.round(p[0] * 1e6) + "," + Math.round(p[1] * 1e6); };

        function addVertex(p) {
            const k = keyOf(p);
            if (!vertexIndex.has(k)) { vertexIndex.set(k, vertices.length); vertices.push(p); }
            return vertexIndex.get(k);
        }
        function addTile(corners) {
            const ids = corners.map(addVertex);
            for (let i = 0; i < sides; i++) {
                const a = ids[i], b = ids[(i + 1) % sides];
                const k = a < b ? a + "-" + b : b + "-" + a;
                if (!edgeSeen.has(k)) { edgeSeen.add(k); edges.push([a, b]); }
            }
        }

        const first = [];
        for (let i = 0; i < sides; i++) {
            const t = (2 * Math.PI * i) / sides + Math.PI / 2;
            first.push([cornerRadius * Math.cos(t), cornerRadius * Math.sin(t)]);
        }
        const queue = [{ centre: [0, 0], corners: first }];
        const seen = new Set([keyOf([0, 0])]);
        addTile(first);

        // Breadth-first: reflect each polygon in each of its sides to get its neighbours.
        for (let q = 0; q < queue.length && seen.size < maxTiles; q++) {
            const tile = queue[q];
            for (let i = 0; i < sides; i++) {
                const u = tile.corners[i], v = tile.corners[(i + 1) % sides];
                const centre = reflect(tile.centre, u, v);
                if (Math.hypot(centre[0], centre[1]) > 0.995) continue;
                const k = keyOf(centre);
                if (seen.has(k)) continue;
                seen.add(k);
                const corners = tile.corners.map(function (p) { return reflect(p, u, v); });
                queue.push({ centre: centre, corners: corners });
                addTile(corners);
            }
        }
        return { vertices: vertices, edges: edges };
    }

    return {
        moveInDisk: moveInDisk,
        geodesicCircle: geodesicCircle,
        reflect: reflect,
        pointsAlong: pointsAlong,
        geodesicPath: geodesicPath,
        wigglyPath: wigglyPath,
        buildTiling: buildTiling,
    };
})();
