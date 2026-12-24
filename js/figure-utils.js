// Shared helpers for the live figures on the homepage.

window.Fig = (function () {
    "use strict";

    // Page colours, read from the CSS variables (so dark mode works).
    function colours() {
        const s = getComputedStyle(document.documentElement);
        const get = function (name) { return s.getPropertyValue(name).trim(); };
        return {
            ink: get("--ink"),
            accent: get("--accent"),
            muted: get("--muted"),
            paper: get("--paper"),
            rule: get("--rule"),
        };
    }

    // "#rrggbb" -> [r, g, b]
    function rgb(hex) {
        const h = hex.replace("#", "");
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }

    function onColourSchemeChange(callback) {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", callback);
    }

    // Keep a canvas sharp on high-resolution screens and track its size in CSS pixels.
    function sharpCanvas(canvas, onResize) {
        const ctx = canvas.getContext("2d");
        const state = { ctx: ctx, width: 0, height: 0 };
        function resize() {
            const dpr = window.devicePixelRatio || 1;
            state.width = canvas.clientWidth;
            state.height = canvas.clientHeight;
            canvas.width = Math.round(state.width * dpr);
            canvas.height = Math.round(state.height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            if (onResize) onResize(state);
        }
        // The observer also fires once right away, after the caller has finished setting up.
        new ResizeObserver(resize).observe(canvas);
        return state;
    }

    // Call step(dt) every frame, but only while the element is on screen.
    function animateWhileVisible(element, step) {
        let running = false, last = 0;
        function frame(now) {
            if (!running) return;
            const dt = Math.min(0.05, (now - (last || now)) / 1000);
            last = now;
            step(dt);
            requestAnimationFrame(frame);
        }
        new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) {
                if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
            } else {
                running = false;
            }
        }).observe(element);
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    return {
        colours: colours,
        rgb: rgb,
        onColourSchemeChange: onColourSchemeChange,
        sharpCanvas: sharpCanvas,
        animateWhileVisible: animateWhileVisible,
        reduceMotion: reduceMotion,
    };
})();
