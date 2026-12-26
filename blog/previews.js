// The small pictures in the blog list come alive while a post is pointed at. Each starts from the
// picture itself (thumb.svg in the post's folder) and runs the post's own rule on it.
(function () {
    "use strict";
    if (!window.matchMedia("(hover: hover)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const css = getComputedStyle(document.documentElement);
    const INK = css.getPropertyValue("--ink").trim(), RED = css.getPropertyValue("--accent").trim();

    // The pictures are drawn as rows of cells: "M x y h length ..." for each run.
    function cells(svg, n) {
        const grid = Array.from({ length: n }, function () { return new Array(n).fill(0); });
        svg.querySelectorAll("path").forEach(function (path, k) {
            for (const run of path.getAttribute("d").matchAll(/M(\d+) (\d+)h(\d+)/g)) for (let i = 0; i < +run[3]; i++) grid[+run[2]][+run[1] + i] = k + 1;
        });
        return grid;
    }
    function paint(ctx, size, grid) {
        const n = grid.length, s = size / n;
        ctx.clearRect(0, 0, size, size);
        grid.forEach(function (row, y) { row.forEach(function (c, x) {
            if (!c) return;
            ctx.fillStyle = c === 2 ? RED : INK;
            ctx.fillRect(Math.round(x * s), Math.round(y * s), Math.ceil(s), Math.ceil(s));
        }); });
    }

    // Each returns a function that takes one step and draws; "every" is the time between steps.
    const RUN = {
        "Monte-Carlo": { every: 60, start: function (svg) { // Ising spins near the critical temperature
            const g = cells(svg, 64), n = 64, spin = function (y, x) { return g[(y + n) % n][(x + n) % n] ? 1 : -1; };
            return function (ctx, size) {
                for (let k = 0; k < n * n; k++) {
                    const y = Math.random() * n | 0, x = Math.random() * n | 0;
                    const cost = 2 * spin(y, x) * (spin(y + 1, x) + spin(y - 1, x) + spin(y, x + 1) + spin(y, x - 1));
                    if (cost <= 0 || Math.random() < Math.exp(-cost / 2.3)) g[y][x] = g[y][x] ? 0 : 1;
                }
                paint(ctx, size, g);
            };
        } },
        "Hopfield-Network": { every: 45, start: function (svg) { // each cell in turn returns to the stored letter
            const A = ["..........", "...####...", "...####...", "..##..##..", "..##..##..", ".##....##.", ".########.", ".########.", ".##....##.", ".........."];
            const noisy = cells(svg, 10);
            let g = noisy.map(function (r) { return r.slice(); }), at = 0;
            return function (ctx, size) {
                if (at < 100) g[at / 10 | 0][at % 10] = A[at / 10 | 0][at % 10] === "#" ? 1 : 0;
                else if (at > 130) { g = noisy.map(function (r) { return r.slice(); }); at = -12; } // rest, then again
                at++;
                paint(ctx, size, g);
            };
        } },
        "Spanning-Trees-on-Lattice": { every: 45, start: function (svg) { // the tree grows link by link
            const paths = svg.querySelectorAll("path"), root = svg.querySelector("circle");
            const lattice = new Path2D(paths[0].getAttribute("d")), links = paths[1].getAttribute("d").match(/M[^M]+/g);
            let at = 0;
            return function (ctx, size) {
                ctx.save();
                ctx.clearRect(0, 0, size, size);
                ctx.scale(size / 100, size / 100);
                ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.globalAlpha = 0.22; ctx.stroke(lattice);
                ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.globalAlpha = 1;
                ctx.stroke(new Path2D(links.slice(0, at).join("")));
                ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(+root.getAttribute("cx"), +root.getAttribute("cy"), 3.4, 0, 7); ctx.fill();
                ctx.restore();
                at = at > links.length + 30 ? 0 : at + 1;
            };
        } },
        "Game-Of-Life": { every: 260, start: function (svg) {
            let g = cells(svg, 21);
            const n = 21;
            return function (ctx, size) {
                g = g.map(function (row, y) { return row.map(function (c, x) {
                    let sum = 0, red = 0;
                    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) { const v = g[(y + a + n) % n][(x + b + n) % n]; if (v) sum++; if (v === 2) red++; }
                    return sum === 3 || (c && sum === 2) ? (c || (red > 1 ? 2 : 1)) : 0;
                }); });
                paint(ctx, size, g);
            };
        } },
    };

    document.querySelectorAll(".post").forEach(function (post) {
        const link = post.querySelector(".post-image"), img = link && link.querySelector("img");
        const name = img && Object.keys(RUN).find(function (k) { return img.src.includes("/" + k + "/"); });
        if (!name) return;
        let timer = null, canvas = null, inside = false;
        post.addEventListener("pointerenter", function () {
            inside = true;
            fetch(img.src).then(function (r) { return r.text(); }).then(function (text) {
                if (!inside || canvas) return;
                const step = RUN[name].start(new DOMParser().parseFromString(text, "image/svg+xml")), size = Math.round(img.clientWidth * (window.devicePixelRatio || 1));
                canvas = document.createElement("canvas");
                canvas.width = canvas.height = size;
                link.appendChild(canvas);
                img.style.visibility = "hidden";
                const ctx = canvas.getContext("2d");
                step(ctx, size);
                timer = setInterval(function () { step(ctx, size); }, RUN[name].every);
            });
        });
        post.addEventListener("pointerleave", function () { // back to the still picture
            inside = false;
            clearInterval(timer);
            if (canvas) canvas.remove();
            canvas = null;
            img.style.visibility = "";
        });
    });
})();
