// The field used in step 1 of the research story.
//
// A 2D grid of field values obeying a nonlinear wave equation (a "phi to the fourth" field):
//   next = 2 now - previous + c^2 (sum of 4 neighbours - 4 now) - m^2 now - lambda now^3
// The m^2 term makes lumps travel like massive particles; the lambda term makes
// ripples interact, so colliding lumps scatter instead of passing through each other.
// (Checked offline: with lambda = 0 two packets pass through each other untouched;
// with lambda = 0.3 the outcome differs from free passage as much as the packets themselves.)
// Only the simulation lives here; js/story.js draws it.

window.StoryField = function () {
    "use strict";
    const NX = 110, NY = 44;
    const C2 = 0.25;      // (wave speed)^2 in grid units; must stay below 0.5 for stability
    const MASS2 = 0.02;
    const LAMBDA = 0.3;
    const SPONGE = 7;     // cells near the edge that absorb waves
    let now = new Float32Array(NX * NY);
    let previous = new Float32Array(NX * NY);
    let next = new Float32Array(NX * NY);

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
                const k = j * NX + i, u = now[k];
                const laplacian = now[k - 1] + now[k + 1] + now[k - NX] + now[k + NX] - 4 * u;
                let v = (2 * u - previous[k] + C2 * laplacian - MASS2 * u - LAMBDA * u * u * u) * damping[k];
                if (v > 3) v = 3; else if (v < -3) v = -3; // safety net
                next[k] = v;
            }
        }
        const t = previous; previous = now; now = next; next = t;
    }

    // A wave packet ("particle") at (x0, y0) moving in direction (dx, dy).
    // Wavenumber K; its frequency w comes from the grid's own wave equation,
    //   2 - 2 cos w = c^2 (2 - 2 cos K) + m^2,
    // and it moves at the group velocity  vg = c^2 sin K / sin w  (cells per step).
    const K = 0.9;
    const OMEGA = Math.acos(1 - (C2 * (2 - 2 * Math.cos(K)) + MASS2) / 2);
    const SPEED = (C2 * Math.sin(K)) / Math.sin(OMEGA);

    function addPacket(x0, y0, dx, dy, amplitude) {
        for (let j = 1; j < NY - 1; j++) {
            for (let i = 1; i < NX - 1; i++) {
                // Along / across the direction of motion.
                const a = (i - x0) * dx + (j - y0) * dy;
                const b = -(i - x0) * dy + (j - y0) * dx;
                const envelopeNow = Math.exp(-(a * a) / 22 - (b * b) / 30);
                const aBefore = a + SPEED; // one step ago the packet was SPEED cells further back
                const envelopeBefore = Math.exp(-(aBefore * aBefore) / 22 - (b * b) / 30);
                now[j * NX + i] += amplitude * envelopeNow * Math.cos(K * a);
                previous[j * NX + i] += amplitude * envelopeBefore * Math.cos(K * a + OMEGA);
            }
        }
    }

    // Two particles aimed at each other so that they meet at a random point.
    function collide() {
        const mx = NX * (0.35 + 0.3 * Math.random());
        const my = NY * (0.35 + 0.3 * Math.random());
        const angle = (Math.random() - 0.5) * 0.9; // mostly left-right, a little tilted
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const gap = 22;
        addPacket(mx - gap * dx, my - gap * dy, dx, dy, 1.1);
        addPacket(mx + gap * dx, my + gap * dy, -dx, -dy, 1.1);
    }

    return {
        NX: NX,
        NY: NY,
        height: function (i, j) { return now[j * NX + i]; },
        step: step,
        collide: collide,
    };
};
