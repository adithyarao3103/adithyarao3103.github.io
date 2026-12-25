// The rippling field of step 1, on both story pages: /quantum-gravity/ and /ads-cft/.
//
// Two compact wave packets meet, scatter to a new angle, and a faint ring of new ripples spreads
// out. (An illustration with packets that keep their shape, not a simulation.)
// Lengths are in units of the picture's width, measured on the sheet; the sheet is 0.84 by 0.6.
// Only the heights are worked out here; gravity-story.js and story.js draw them.

window.StoryField = function (NX, NY) {
    "use strict";
    const TAU = 2 * Math.PI;
    const ROUND = 4.8, SPEED = 0.18, START = 0.36;      // seconds per collision, speed, starting distance
    const SIZE = 0.047, WAVE = TAU / 0.046, HIGH = 0.034; // a packet's size, its ripples, its height
    const MEET = START / SPEED, VISIT = Math.floor(1000 * Math.random()); // VISIT: different directions on every visit
    const heights = new Float32Array(NX * NY), envelopes = new Float32Array(NX * NY);

    function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

    // Work out the field at a time in seconds.
    function update(time) {
        const t = time % ROUND, n = Math.floor(time / ROUND) + VISIT;
        const chance = function (k) { const x = Math.sin(91.7 * n + 37.3 * k + 2) * 4375.5; return x - Math.floor(x); }; // 0 to 1, new each round
        // They come in along any line and leave along any other, at least 25 degrees away from it.
        const angleIn = Math.PI * chance(1), angleOut = angleIn + 0.44 + (Math.PI - 0.88) * chance(2);
        // How far from the middle a packet can be before it would leave the sheet: it fades out there.
        const reach = function (a) { return Math.min(START + 0.01, 0.27 / Math.max(0.01, Math.abs(Math.sin(a)))); };
        const after = smooth((t - MEET) / 0.24 + 0.5), far = SPEED * (t - MEET); // after: 0 before the meeting, 1 after
        const packets = [];
        [[angleIn, 1 - after], [angleOut, after]].forEach(function (way) {
            const strength = way[1] * smooth((reach(way[0]) - Math.abs(far)) / 0.07);
            if (strength > 0) [1, -1].forEach(function (side) {
                const dx = side * Math.cos(way[0]), dy = side * Math.sin(way[0]);
                packets.push({ x: far * dx, y: far * dy, dx: dx, dy: dy, strength: strength });
            });
        });
        const ring = far > 0 ? smooth(far / 0.05) * (1 - smooth((far - 0.16) / 0.2)) : 0;
        for (let j = 0; j < NY; j++) {
            const y = 0.3 * ((2 * j) / (NY - 1) - 1);
            for (let i = 0; i < NX; i++) {
                const x = 0.42 * ((2 * i) / (NX - 1) - 1);
                let h = 0.0016 * (Math.sin(31 * x + 17 * y + 1.3 * time) + Math.sin(-23 * x + 29 * y - 1.1 * time)), felt = 0; // never quite still
                for (let k = 0; k < packets.length; k++) {
                    const p = packets[k], X = x - p.x, Y = y - p.y, d2 = (X * X + Y * Y) / (2 * SIZE * SIZE);
                    if (d2 > 7) continue;
                    const envelope = p.strength * Math.exp(-d2);
                    h += HIGH * envelope * Math.cos(WAVE * (X * p.dx + Y * p.dy) - 2.5 * t);
                    felt = Math.max(felt, envelope);
                }
                if (ring > 0) {
                    const d = Math.hypot(x, y) - far;
                    if (Math.abs(d) < 0.1) h += (0.014 * ring * Math.exp(-(d * d) / 0.0018) * Math.cos(130 * d)) / Math.sqrt(1 + far / 0.08);
                }
                heights[j * NX + i] = h;
                envelopes[j * NX + i] = felt;
            }
        }
    }
    update(0.9);

    return {
        NX: NX,
        NY: NY,
        STILL: 0.9, // a moment to show when nothing may move
        update: update,
        height: function (i, j) { return heights[j * NX + i]; },
        inPacket: function (i, j) { return envelopes[j * NX + i] > 0.22; },
    };
};
