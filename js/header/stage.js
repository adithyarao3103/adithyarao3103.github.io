// Shared stage for the homepage background drawings.
//
// Every drawing moves the same way as the page scrolls:
//   top of the page   in the band above the header (wide screens), or as a faint backdrop
//                     behind the header (phones)
//   the swing         it travels to the free margin right of the text, fading a little on the way
//   after the swing   it stays in the margin; p runs from 0 to 1 at the bottom of the page
// The swing ends when the Honours heading nears the top of the screen.
//
// A drawing calls Stage.run(canvas, draw); draw(ctx, view, clock, colours) is called about
// 30 times a second with view = { w, h, u, p, phone, cx, cy, R, opacity }:
//   u        0 at the top of the page, 1 once the swing is over
//   cx, cy   where the drawing is centred, in CSS pixels
//   R        its size: the radius of the circle it should fit in
//   opacity  how strongly to draw it
// Drawings open as a close-up wider than the header band and pull back during the swing. With the
// option { clearText: true } the part of the close-up lying over the header text is kept faint.
// Wherever a drawing passes behind text it is also drawn fainter; in the open it keeps its full strength.

window.Stage = (function () {
    "use strict";

    function smooth(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }
    function mix(a, b, u) { return a + (b - a) * u; }

    function run(canvas, draw, options) {
        const screen = Fig.sharpCanvas(canvas);
        const header = document.querySelector(".header");
        const textColumn = document.querySelector("main > section");
        const swingEnd = document.getElementById("honors") || document.getElementById("works");
        const page = Fig.colours(), colours = { ink: page.drawingInk, accent: page.drawingAccent };
        let clock = 0;

        // Where the header's text starts, measured from the top of the window. The band above it is for the drawing.
        function textTop() {
            return Math.min.apply(null, Array.prototype.map.call(header.children, function (el) { return el.getBoundingClientRect().top; }));
        }

        function view() {
            const w = screen.width, h = screen.height, sy = window.scrollY;
            const endTop = swingEnd ? swingEnd.getBoundingClientRect().top + sy : 0;
            const swing = Math.max(1.5 * h, endTop - 0.1 * h);
            const u = smooth(sy / swing);
            const left = document.documentElement.scrollHeight - h - swing;
            const p = Math.min(1, Math.max(0, (sy - swing) / Math.max(0.3 * h, left)));
            const phone = w <= 800;

            // Top of the page.
            const headerTop = header ? textTop() + sy : 0.3 * h;
            const topR = phone ? 0.44 * w : Math.max(90, Math.min(0.44 * headerTop, 0.17 * w, 200));
            const topX = phone ? 0.66 * w : 0.72 * w;
            const topY = phone ? 0.2 * h : 0.5 * headerTop;
            const topOpacity = phone ? 0.4 : 1;

            // After the swing: in the free margin right of the text if there is room, else behind it.
            const textRight = textColumn ? textColumn.getBoundingClientRect().right : w;
            const room = w - textRight;
            let endX, endR, endOpacity;
            if (room > 300) {
                endX = textRight + room / 2;
                endR = Math.min(room / 2 - 30, 0.32 * h, 230);
                endOpacity = 0.9;
            } else {
                endX = 0.5 * w;
                endR = Math.min(0.47 * w, 0.4 * h);
                endOpacity = 0.25;
            }

            return {
                w: w, h: h, u: u, p: p, phone: phone,
                cx: mix(topX, endX, u),
                cy: mix(topY, 0.5 * h, u),
                R: mix(topR, endR, u),
                opacity: mix(topOpacity, endOpacity, u) * (1 - 0.5 * Math.sin(Math.PI * u)),
            };
        }

        // Make the drawing fainter behind the text, with soft borders: the shadow of the text's boxes is
        // taken away from it. The boxes themselves are drawn out of sight, to the left.
        function fadeBehindText(ctx, w, h, strength) {
            if (strength < 0.01) return;
            const sharp = canvas.width / w, away = 3 * w, soft = 14;
            const boxes = Array.prototype.map.call(header.children, function (el) { return el.getBoundingClientRect(); });
            const above = Math.max.apply(null, boxes.map(function (b) { return b.bottom; })), column = textColumn.getBoundingClientRect();
            boxes.push({ left: column.left, right: column.right, top: above, bottom: document.querySelector("footer").getBoundingClientRect().bottom });
            ctx.save();
            ctx.globalCompositeOperation = "destination-out";
            ctx.shadowColor = "rgba(0,0,0," + strength.toFixed(3) + ")";
            ctx.shadowBlur = 2 * soft * sharp;
            ctx.shadowOffsetX = away * sharp;
            ctx.beginPath();
            boxes.forEach(function (b) {
                const top = Math.max(-100, b.top - soft), bottom = Math.min(h + 100, b.bottom + soft);
                if (bottom > top) ctx.rect(b.left - soft - away, top, b.right - b.left + 2 * soft, bottom - top);
            });
            ctx.fill();
            ctx.restore();
        }

        function frame() {
            const ctx = screen.ctx;
            ctx.clearRect(0, 0, screen.width, screen.height);
            ctx.save();
            const now = view();
            draw(ctx, now, clock, colours);
            ctx.restore();
            let cover = 0;
            if (options && options.clearText && header && !now.phone) {
                cover = 0.85 * (1 - smooth(window.scrollY / (0.6 * now.h)));
                const top = textTop();
                if (cover > 0.01) {
                    const veil = ctx.createLinearGradient(0, top - 70, 0, top + 30);
                    veil.addColorStop(0, "rgba(0,0,0,0)");
                    veil.addColorStop(1, "rgba(0,0,0," + cover.toFixed(3) + ")");
                    ctx.save();
                    ctx.globalCompositeOperation = "destination-out";
                    ctx.fillStyle = veil;
                    ctx.fillRect(0, top - 70, now.w, now.h);
                    ctx.restore();
                }
            }
            // On phones the drawing is faint already; where the header text has just been cleared, nothing more is needed.
            if (header && textColumn) fadeBehindText(ctx, now.w, now.h, (now.phone ? 0.2 : 0.5) * (1 - cover / 0.85));
        }

        // For checking a drawing at a given moment: Stage.show(seconds).
        Stage.show = function (seconds) { clock = seconds; frame(); };

        if (Fig.reduceMotion) {
            clock = 5;
            frame();
            window.addEventListener("scroll", frame, { passive: true });
            new ResizeObserver(frame).observe(canvas);
            return;
        }
        let sinceDraw = 0;
        Fig.animateWhileVisible(canvas, function (dt) {
            clock += dt;
            sinceDraw += dt;
            if (sinceDraw >= 1 / 30) { sinceDraw = 0; frame(); }
        });
    }

    // Small drawing helpers shared by the drawings.
    function polyline(ctx, pts) {
        ctx.beginPath();
        let pen = false;
        pts.forEach(function (q) {
            if (!q) { pen = false; return; }
            if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
            pen = true;
        });
        ctx.stroke();
    }
    function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); }

    // A camera looking at the origin of a 3D scene (Z is up).
    //   elev  0 = from the side, pi/2 = straight down the Z axis
    //   yaw   turns the scene about Z;  roll turns the finished picture
    //   dist  camera distance: small = strong perspective
    // Returns point(X, Y, Z) -> [screen x, screen y, nearness], or null behind the camera.
    function camera(c) {
        const se = Math.sin(c.elev), ce = Math.cos(c.elev);
        const sy = Math.sin(c.yaw || 0), cy = Math.cos(c.yaw || 0);
        const sr = Math.sin(c.roll || 0), cr = Math.cos(c.roll || 0);
        return function (X, Y, Z) {
            const x = X * cy - Y * sy, y = X * sy + Y * cy;
            const up = y * se + Z * ce, near = -y * ce + Z * se;
            if (c.dist - near < 0.25) return null;
            const k = (c.scale * c.dist) / (c.dist - near);
            return [c.cx + k * (x * cr - up * sr), c.cy - k * (x * sr + up * cr), near];
        };
    }

    // Collects lines whose strength varies along their length, then draws them all in a few strokes.
    // A point is [x, y, anything, strength]; strength defaults to 1; null breaks the line.
    function inker(ctx) {
        const paths = new Map();
        function line(pts, colour, width, alpha) {
            let last = null, lastKey = null;
            for (let i = 0; i < pts.length; i++) {
                const q = pts[i];
                if (!q) { last = lastKey = null; continue; }
                if (last) {
                    const s = ((q[3] === undefined ? 1 : q[3]) + (last[3] === undefined ? 1 : last[3])) / 2;
                    const level = Math.round(Math.min(1, alpha * s) * 32);
                    if (level > 0) {
                        const key = colour + "|" + width + "|" + level;
                        let path = paths.get(key);
                        if (!path) { path = { colour: colour, width: width, level: level, d: new Path2D() }; paths.set(key, path); }
                        if (key !== lastKey) path.d.moveTo(last[0], last[1]);
                        path.d.lineTo(q[0], q[1]);
                        lastKey = key;
                    } else lastKey = null;
                }
                last = q;
            }
        }
        function flush() {
            ctx.lineCap = "butt";
            ctx.lineJoin = "round";
            paths.forEach(function (p) {
                ctx.strokeStyle = p.colour; ctx.lineWidth = p.width; ctx.globalAlpha = p.level / 32;
                ctx.stroke(p.d);
            });
            paths.clear();
        }
        return { line: line, flush: flush };
    }

    // A small glowing point.
    function glow(ctx, q, r, alpha) {
        if (!q || alpha <= 0) return;
        ctx.globalAlpha = 0.18 * alpha; dot(ctx, q[0], q[1], 2.8 * r);
        ctx.globalAlpha = alpha; dot(ctx, q[0], q[1], r);
    }

    // Draws surfaces as fine see-through line work.
    function wire(ctx, colours) {
        const ink = inker(ctx), marks = [];
        // rows: a grid of points [x, y, near, strength], drawn as lines along the rows and columns.
        // through: how strongly the side facing away is drawn (1 = as strongly as the near side).
        // every: draw only every so many columns, so the rows can be smoother than the columns are dense.
        // open: leave out the last row (when a surface is drawn strip by strip).
        function sheet(rows, scale, rowTone, columnTone, through, open, every) {
            const n = rows.length, m = rows[0].length;
            const lit = rows.map(function (row, i) {
                return row.map(function (q, j) {
                    if (!q) return null;
                    const a = rows[Math.min(n - 1, i + 1)][j], b = rows[Math.max(0, i - 1)][j], c = row[Math.min(m - 1, j + 1)], d = row[Math.max(0, j - 1)];
                    if (!a || !b || !c || !d) return q;
                    const ux = a[0] - b[0], uy = b[1] - a[1], uz = (a[2] - b[2]) * scale, vx = c[0] - d[0], vy = d[1] - c[1], vz = (c[2] - d[2]) * scale;
                    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
                    const facing = smooth(0.5 - (1.4 * nz) / (Math.hypot(nx, ny, nz) || 1));
                    return [q[0], q[1], q[2], q[3] * mix(through, 1, facing)];
                });
            });
            lit.forEach(function (row, i) { if (!open || i < n - 1) ink.line(row, colours.ink, 0.85, rowTone); });
            for (let j = 0; j < m - 1; j += every || 1) ink.line(lit.map(function (row) { return row[j]; }), colours.ink, 0.75, columnTone);
        }
        function line(pts, colour, width, alpha) { ink.line(pts, colour, width, alpha); }
        function mark(q, r, colour, alpha) { if (q) marks.push([q, r, colour, alpha]); }
        function paint() {
            ink.flush();
            marks.forEach(function (m) { ctx.fillStyle = m[2]; glow(ctx, m[0], m[1], m[3]); });
            ctx.globalAlpha = 1;
        }
        return { sheet: sheet, line: line, mark: mark, paint: paint };
    }

    return { run: run, wire: wire, smooth: smooth, mix: mix, polyline: polyline, dot: dot, camera: camera, inker: inker, glow: glow };
})();
