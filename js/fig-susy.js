// Figure 4: supersymmetry families, starting from a gluon.
//
// Each supersymmetry lowers the spin (helicity) by 1/2. With N supersymmetries, starting
// from a gluon of helicity +1, there are "N choose k" states with helicity 1 - k/2.
// Unless N = 4, this family is lopsided and needs its mirror image (helicities flipped).
// At N = 4 the family is its own mirror image: 1, 4, 6, 4, 1 — N = 4 super Yang–Mills.

(function () {
    "use strict";
    const svg = document.getElementById("fig-susy");
    const readout = document.getElementById("fig-susy-readout");
    if (!svg) return;
    const NS = "http://www.w3.org/2000/svg";

    const helicities = ["+1", "+½", "0", "−½", "−1"];
    const names = ["gluon", "gluino", "scalar", "gluino", "gluon"];
    const columnX = function (i) { return 52 + i * 74; };
    const BASE = 214, STEP = 21, R = 7.5;

    const notes = {
        1: "One supersymmetry gives the gluon one partner, the gluino. The family is lopsided, so it needs a mirror family (open circles). Our 𝒩 = 1 paper gets the gluon's correlator from the gluino's.",
        2: "Two supersymmetries: more partners, but the family is still lopsided and needs its mirror.",
        3: "Three: almost balanced. The mirror family is still needed.",
        4: "Four: the family is its own mirror image. 16 states in one family; this is 𝒩 = 4 super Yang–Mills, where our 𝒩 = 2–4 paper finds a hidden symmetry in the flat-space limit.",
    };

    function choose(n, k) {
        let c = 1;
        for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
        return c;
    }

    function el(name, attrs, parent) {
        const e = document.createElementNS(NS, name);
        for (const key in attrs) e.setAttribute(key, attrs[key]);
        (parent || svg).appendChild(e);
        return e;
    }

    // Fixed parts: axis, arrow, labels.
    el("line", { x1: 30, y1: BASE + 16, x2: 372, y2: BASE + 16, class: "susy-axis" });
    el("path", { d: "M 366 " + (BASE + 12) + " L 374 " + (BASE + 16) + " L 366 " + (BASE + 20), class: "susy-axis" });
    helicities.forEach(function (h, i) {
        el("text", { x: columnX(i), y: BASE + 34, class: "susy-label" }).textContent = h;
        el("text", { x: columnX(i), y: BASE + 48, class: "susy-name" }).textContent = names[i];
    });
    el("text", { x: 372, y: BASE + 66, class: "susy-note", "text-anchor": "end" }).textContent =
        "spin →  each supersymmetry lowers it by ½";

    const layer = el("g", {});

    function show(N) {
        while (layer.firstChild) layer.removeChild(layer.firstChild);
        const selfMirror = N === 4;
        for (let i = 0; i < 5; i++) {
            const main = i <= N ? choose(N, i) : 0;
            // Mirror family: helicity -(1 - k/2) sits in column 4 - k.
            const k = 4 - i;
            const mirror = !selfMirror && k <= N ? choose(N, k) : 0;
            const column = el("g", { class: "susy-column" }, layer);
            column.style.transitionDelay = (i * 0.12) + "s";
            for (let m = 0; m < main; m++) {
                el("circle", { cx: columnX(i), cy: BASE - m * STEP, r: R, class: "susy-main" }, column);
            }
            for (let m = 0; m < mirror; m++) {
                const y = BASE - (main + m) * STEP - (main ? 6 : 0);
                el("circle", { cx: columnX(i), cy: y, r: R, class: "susy-mirror" }, column);
            }
            requestAnimationFrame(function () { requestAnimationFrame(function () { column.classList.add("shown"); }); });
        }
        readout.textContent = notes[N];
    }

    const buttons = document.querySelectorAll("[data-susy-n]");
    buttons.forEach(function (button) {
        button.addEventListener("click", function () {
            buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === button ? "true" : "false"); });
            show(parseInt(button.getAttribute("data-susy-n"), 10));
        });
    });
    show(1);
})();
