// The travel page: a list of places, and a see-through globe that turns to the one being read.
//
// index.html defines `cities`, from cities.json, in page order. The photos of a city are in the folder that its
// "Photos" names: cover.webp is shown in the list, and opens the others, 1.webp, 2.webp and so on.
// countries-l.js defines `countriesData`, the outlines of the countries visited so far; those of newer ones
// come from borders.json, which is loaded only then. Only these borders are drawn; everything else is coastline.
// Needs figure-utils.js first.

(function () {
    "use strict";
    const ZOOM = { Germany: 6.5, Switzerland: 11, Austria: 8, Czechia: 8, Netherlands: 10, "On the way": 4.5, India: 2.6 };
    const START = { lon: 48, lat: 30, zoom: 1 };
    const still = Fig.reduceMotion;

    // ---- The list ----

    const box = document.getElementById("places"), places = [];
    function add(parent, tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        parent.appendChild(el);
        return el;
    }
    // The photos of each place, in order: the cover, then 1, 2, 3 and so on.
    const photos = {};
    cities.forEach(function (city) {
        if (!city.Photos) return;
        const folder = "/travel/" + city.Photos + "/";
        const number = function (file) { return parseInt(file.slice(folder.length), 10) || 0; }; // the cover counts as 0
        const files = photoFiles.filter(function (f) { return f.startsWith(folder); }).sort(function (a, b) { return number(a) - number(b); });
        if (files.length) photos[city.Name] = files;
    });

    // Pictures load only once they are about to come into view and stay there a moment,
    // so jumping down the page does not fetch everything on the way.
    const waiting = new Map();
    const nearby = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            const img = e.target;
            clearTimeout(waiting.get(img));
            if (!e.isIntersecting) return;
            waiting.set(img, setTimeout(function () {
                nearby.unobserve(img);
                waiting.delete(img);
                img.src = img.dataset.src;
            }, 120));
        });
    }, { rootMargin: "300px 0px" });

    // A place's wide picture; clicking it opens all of them.
    function addCover(parent, city, note) {
        const album = photos[city.Name], button = add(parent, "button", "cover"), img = add(button, "img"), n = album.length;
        button.type = "button";
        button.setAttribute("aria-label", "Open " + (n > 1 ? n + " photos" : "the photo") + " of " + city.Name);
        img.width = 840; img.height = 400; img.alt = ""; img.dataset.src = album[0];
        img.addEventListener("load", function () { img.classList.add("loaded"); });
        nearby.observe(img);
        if (n > 1) add(button, "span", "", "1 / " + n);
        button.addEventListener("click", function (e) { e.stopPropagation(); openAlbum(city, note); });
        return button;
    }

    // ---- The photos, large ----

    const viewer = document.getElementById("viewer"), picture = document.getElementById("viewer-image");
    let album = [], shown = 0;
    function show(i) {
        shown = (i + album.length) % album.length;
        picture.src = album[shown];
        picture.alt = document.getElementById("viewer-title").textContent + ", photo " + (shown + 1);
        document.getElementById("viewer-no").textContent = (shown + 1) + " / " + album.length;
        if (album.length > 1) new Image().src = album[(shown + 1) % album.length]; // have the next one ready
    }
    function openAlbum(city, note) {
        album = photos[city.Name];
        document.getElementById("viewer-title").textContent = city.Name;
        document.getElementById("viewer-place").textContent = city.Country + (city.Year ? ", " + city.Year : "");
        document.getElementById("viewer-desc").textContent = note;
        viewer.querySelector(".viewer-nav").hidden = album.length < 2;
        picture.removeAttribute("src"); // not the last place's photo while this one loads
        show(0);
        viewer.showModal();
    }
    picture.addEventListener("load", function () { viewer.style.setProperty("--ratio", picture.naturalWidth / picture.naturalHeight); });
    document.getElementById("viewer-prev").addEventListener("click", function () { show(shown - 1); });
    document.getElementById("viewer-next").addEventListener("click", function () { show(shown + 1); });
    document.getElementById("viewer-close").addEventListener("click", function () { viewer.close(); });
    picture.addEventListener("click", function () { if (album.length > 1) show(shown + 1); });
    viewer.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") show(shown - 1);
        if (e.key === "ArrowRight") show(shown + 1);
    });
    let startX = null; // swipe on phones
    viewer.addEventListener("touchstart", function (e) { startX = e.touches.length > 1 ? null : e.touches[0].clientX; }, { passive: true });
    viewer.addEventListener("touchend", function (e) {
        const dx = startX === null ? 0 : e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 50 && album.length > 1) show(shown + (dx < 0 ? 1 : -1));
    });

    const countries = cities.map(function (c) { return c.Country; }).filter(function (c, i, all) { return all.indexOf(c) === i; });
    countries.forEach(function (country) {
        const section = add(box, "section"), here = cities.filter(function (c) { return c.Country === country; });
        add(section, "h2", "", country);
        here.forEach(function (city) {
            const el = add(section, "article", "place"), title = add(el, "h3");
            add(title, "span", "", city.Name);
            if (city.Year) add(title, "span", "year", city.Year);
            // Nearly every note from 2023 starts with "DAAD."; the introduction already says so.
            const note = (city.Description || "").replace(/^DAAD\.\s*/, "");
            if (note) add(el, "p", "", note);
            const cover = photos[city.Name] ? addCover(el, city, note) : null;
            el.addEventListener("click", function () { goTo(el); });
            places.push({ city: city, el: el, cover: cover, seen: 1 });
        });
    });
    // The place being read is the one nearest this height: the middle, or on phones lower, under the map.
    function readingLine() { return window.innerHeight * (window.innerWidth <= 800 ? 0.6 : 0.5); }
    function goTo(el) {
        const r = el.getBoundingClientRect();
        window.scrollBy({ top: (r.top + r.bottom) / 2 - readingLine(), behavior: still ? "auto" : "smooth" });
    }

    const cue = document.querySelector(".scroll-cue");
    cue.querySelector("a").addEventListener("click", function (e) { e.preventDefault(); goTo(places[0].el); });

    // The map goes to that place. Pointing at a place only shows its
    // name: if the map moved too, the place would slip away from under the pointer.
    let current = null, pointed = null;
    // On phones the map is behind the upper half of the screen, so a photo fades out as it moves up over it.
    function fadeOverMap(p) {
        let seen = 1;
        if (window.innerWidth <= 800) {
            const r = p.cover.getBoundingClientRect();
            seen = clamp01(((r.top + r.bottom) / 2 / window.innerHeight - 0.4) / 0.14);
        }
        if (seen === p.seen) return;
        p.seen = seen;
        p.cover.style.opacity = seen;
        p.cover.style.pointerEvents = seen < 0.2 ? "none" : "";
    }
    function read() {
        cue.classList.toggle("gone", window.scrollY > 0.12 * window.innerHeight);
        const middle = readingLine();
        let best = null, distance = 0.45 * window.innerHeight;
        places.forEach(function (p) {
            const r = p.el.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - middle);
            if (d < distance) { distance = d; best = p; }
            if (p.cover) fadeOverMap(p);
        });
        // The whole globe while the title is in view; between two countries, keep the last place.
        if (window.scrollY < 0.3 * window.innerHeight) best = null;
        else if (!best) best = current;
        if (best === current) return;
        if (current) current.el.classList.remove("here");
        current = best;
        if (current) { current.el.classList.add("here"); held.lon = held.lat = 0; }
    }

    // ---- The globe ----

    const canvas = document.getElementById("globe"), colours = Fig.colours();
    const screen = Fig.sharpCanvas(canvas, function () { dirty = true; });
    const view = { lon: START.lon - 25, lat: START.lat, zoom: 0.92 }, held = { lon: 0, lat: 0 };
    // The map is drawn on its own layer, and only again when it has moved; the places go on top.
    const layer = document.createElement("canvas"), layerCtx = layer.getContext("2d");
    let dirty = true, drawn = "", clock = 0, coarse = [], fine = [], radius = 300;

    // The globe is seen from far away, so a point on the unit sphere simply loses its depth. Outlines are
    // kept as points on that sphere, each with a middle and a reach, to skip those out of sight at once.
    const DEG = Math.PI / 180;
    function onSphere(lon, lat) { const c = Math.cos(lat * DEG); return [c * Math.cos(lon * DEG), c * Math.sin(lon * DEG), Math.sin(lat * DEG)]; }
    function outline(ring) {
        const points = new Float32Array(3 * ring.length), sum = [0, 0, 0];
        ring.forEach(function (q, i) { onSphere(q[0], q[1]).forEach(function (x, k) { points[3 * i + k] = x; sum[k] += x; }); });
        const l = Math.hypot(sum[0], sum[1], sum[2]) || 1, middle = sum.map(function (x) { return x / l; });
        let reach = 0;
        for (let i = 0; i < points.length; i += 3) reach = Math.max(reach, Math.hypot(points[i] - middle[0], points[i + 1] - middle[1], points[i + 2] - middle[2]));
        return { points: points, middle: middle, reach: reach };
    }
    function outlines(shape) { // all rings of a country
        const g = shape.geometry;
        return [].concat.apply([], g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(outline);
    }
    // coast-*.json and borders.json: lines in hundredths of a degree, each point as the step from the one before.
    // Made from Natural Earth's maps (public domain).
    function unpack(steps) {
        const points = [];
        for (let k = 0, x = 0, y = 0; k < steps.length; k += 2) { x += steps[k]; y += steps[k + 1]; points.push([x / 100, y / 100]); }
        return outline(points);
    }
    const visited = countriesData.features.map(outlines);
    // Countries that are not in countries-l.js: find the outline that a city lies in, and how close to go.
    const known = countriesData.features.map(function (f) { return f.properties.admin; });
    const unknown = cities.filter(function (c) { return c.Country !== "On the way" && known.indexOf(c.Country) < 0; });
    const newZooms = {};
    function inside(city, steps) {
        let odd = false;
        for (let k = 0, x = 0, y = 0, px, py; k < steps.length; k += 2) {
            x += steps[k] / 100; y += steps[k + 1] / 100;
            if (k && (y > city.Lat) !== (py > city.Lat) && city.Long < px + (city.Lat - py) * (x - px) / (y - py)) odd = !odd;
            px = x; py = y;
        }
        return odd;
    }
    if (unknown.length) fetch("borders.json").then(function (r) { return r.json(); }).then(function (borders) {
        const drawn = known.slice();
        unknown.forEach(function (city) {
            const name = Object.keys(borders).find(function (n) { return borders[n].some(function (steps) { return inside(city, steps); }); });
            if (!name || drawn.indexOf(name) >= 0) return;
            drawn.push(name);
            visited.push(borders[name].map(unpack));
            const largest = borders[name].reduce(function (a, b) { return b.length > a.length ? b : a; });
            let x = 0, y = 0, left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
            for (let k = 0; k < largest.length; k += 2) {
                x += largest[k] / 100; y += largest[k + 1] / 100;
                left = Math.min(left, x); right = Math.max(right, x); low = Math.min(low, y); high = Math.max(high, y);
            }
            newZooms[city.Country] = Math.min(11, Math.max(2, 60 / Math.max(right - left, 1.5 * (high - low))));
        });
        dirty = true;
    }).catch(function () { /* the city still shows, without its border */ });
    function load(file) {
        return fetch(file).then(function (r) { return r.json(); }).then(function (pieces) {
            return pieces.map(unpack);
        });
    }
    load("coast-coarse.json").then(function (land) { coarse = land; dirty = true; return load("coast-fine.json"); })
        .then(function (land) { fine = land; dirty = true; })
        .catch(function () { /* without coastlines the grid, the countries and the places still show */ });

    const grids = {}; // lines of equal longitude and latitude, for each spacing in degrees
    function grid(step) {
        if (grids[step]) return grids[step];
        const lines = [], fineness = Math.min(2, step);
        for (let lon = -180; lon < 180; lon += step) { const l = []; for (let lat = -80; lat <= 80; lat += fineness) l.push([lon, lat]); lines.push(outline(l)); }
        for (let lat = -80; lat <= 80; lat += step) for (let lon = -180; lon < 180; lon += 40) { const l = []; for (let x = 0; x <= 40; x += fineness) l.push([lon + x, lat]); lines.push(outline(l)); }
        return (grids[step] = lines);
    }

    // How the globe is turned and placed now: right and up on the screen, and towards us.
    const eye = { x: [0, 1, 0], y: [0, 0, 1], z: [1, 0, 0], size: 300, cx: 0, cy: 0, w: 0, h: 0 };
    function aim(lon, lat, size, cx, cy, w, h) {
        const a = lon * DEG, b = lat * DEG;
        eye.x = [-Math.sin(a), Math.cos(a), 0];
        eye.y = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
        eye.z = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
        eye.size = size; eye.cx = cx; eye.cy = cy; eye.w = w; eye.h = h;
    }
    // Add outlines to the path: the near side (side = 1) or the far side (-1). Returns whether each was whole.
    function trace(ctx, list, side) {
        const X = eye.x, Y = eye.y, Z = eye.z, R = eye.size, cx = eye.cx, cy = eye.cy, w = eye.w, h = eye.h, PAD = 30, LEAST = 1.3;
        let whole = true;
        for (let n = 0; n < list.length; n++) {
            const m = list[n].middle, reach = list[n].reach, P = list[n].points;
            if (side * (m[0] * Z[0] + m[1] * Z[1] + m[2] * Z[2]) < -reach) { whole = false; continue; }
            const mx = cx + R * (m[0] * X[0] + m[1] * X[1]), my = cy - R * (m[0] * Y[0] + m[1] * Y[1] + m[2] * Y[2]), far = R * reach + PAD;
            if (mx < -far || mx > w + far || my < -far || my > h + far) continue;
            let pen = false, lastX = 0, lastY = 0, lastOut = true;
            for (let i = 0; i < P.length; i += 3) {
                const a = P[i], b = P[i + 1], c = P[i + 2];
                if (side * (a * Z[0] + b * Z[1] + c * Z[2]) < 0) { pen = false; whole = false; continue; }
                const x = cx + R * (a * X[0] + b * X[1]), y = cy - R * (a * Y[0] + b * Y[1] + c * Y[2]);
                const out = x < -PAD || x > w + PAD || y < -PAD || y > h + PAD;
                if (!pen) { ctx.moveTo(x, y); pen = true; }
                else if (out && lastOut && !list.filled) ctx.moveTo(x, y);
                else if (Math.abs(x - lastX) + Math.abs(y - lastY) < LEAST && i < P.length - 3) continue;
                else ctx.lineTo(x, y);
                lastX = x; lastY = y; lastOut = out;
            }
        }
        return whole;
    }
    visited.forEach(function (list) { list.filled = true; }); // to be hatched, so never cut at the window's edge

    // Visited countries are hatched, like an engraved map.
    const tile = document.createElement("canvas");
    tile.width = tile.height = 12;
    const pen = tile.getContext("2d");
    pen.strokeStyle = colours.accent; pen.lineWidth = 1.3;
    pen.beginPath(); pen.moveTo(-3, 9); pen.lineTo(9, -3); pen.moveTo(3, 15); pen.lineTo(15, 3); pen.stroke();
    const hatch = pen.createPattern(tile, "repeat");

    function mix(a, b, t) { return a + (b - a) * t; }
    function clamp01(x) { return Math.max(0, Math.min(1, x)); }

    function draw() {
        const w = screen.width, h = screen.height;
        if (!w) return;
        const phone = w <= 800, text = phone ? 0 : box.getBoundingClientRect().right;
        const middleX = phone ? w / 2 : (text + w) / 2 + 10;
        radius = phone ? 0.46 * w : Math.min(0.44 * (w - text), 0.42 * h);
        const near = clamp01((view.zoom - 1.2) / 1.5); // 0 = the whole globe, 1 = close up
        const lon = view.lon - held.lon, lat = view.lat + held.lat;
        aim(lon, lat, radius * view.zoom, middleX, phone ? mix(0.66, 0.27, near) * h : h / 2, w, h);
        const now = [lon.toFixed(3), lat.toFixed(3), view.zoom.toFixed(3), Math.round(text), w, h].join();
        if (dirty || now !== drawn) { drawMap(layerCtx, w, h, near); drawn = now; dirty = false; }
        const ctx = screen.ctx;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(layer, 0, 0, w, h);
        drawPlaces(ctx, near, phone);
        if (!phone) { // fade out behind the text
            const veil = ctx.createLinearGradient(text + 8, 0, text + 120, 0);
            veil.addColorStop(0, "rgba(0,0,0,1)"); veil.addColorStop(1, "rgba(0,0,0,0)");
            ctx.save(); ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = veil; ctx.fillRect(0, 0, text + 120, h); ctx.restore();
        }
    }

    function drawMap(ctx, w, h, near) {
        if (layer.width !== canvas.width || layer.height !== canvas.height) { layer.width = canvas.width; layer.height = canvas.height; }
        const sharp = canvas.width / w;
        ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.lineJoin = "round";
        function stroke(list, side, colour, width, alpha) {
            if (alpha <= 0) return;
            ctx.beginPath(); trace(ctx, list, side);
            ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.globalAlpha = alpha; ctx.stroke();
        }
        if (near < 1) { // see through to the far side
            stroke(grid(10), -1, colours.ink, 0.5, 0.07 * (1 - near));
            stroke(coarse, -1, colours.ink, 0.6, 0.13 * (1 - near));
        }
        stroke(grid(view.zoom > 7 ? 1 : view.zoom > 3.5 ? 2 : view.zoom > 1.8 ? 5 : 10), 1, colours.ink, 0.5, 0.15);
        stroke(fine.length ? fine : coarse, 1, colours.ink, 0.9, 0.62);
        visited.forEach(function (list) {
            ctx.beginPath();
            const whole = trace(ctx, list, 1);
            if (whole) { ctx.fillStyle = hatch; ctx.globalAlpha = 0.3; ctx.fill(); }
            ctx.strokeStyle = colours.ink; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.85; ctx.stroke();
        });
        ctx.beginPath(); ctx.arc(eye.cx, eye.cy, eye.size, 0, 2 * Math.PI);
        ctx.lineWidth = 1.3; ctx.globalAlpha = 0.8; ctx.stroke();
        ctx.globalAlpha = 1;
    }

    // The places; the one being read has a ring and its name.
    function drawPlaces(ctx, near, phone) {
        const active = current && current.city;
        cities.forEach(function (city) {
            const p = spot(city);
            if (!p || city === active || city === pointed) return;
            ctx.beginPath(); ctx.arc(p[0], p[1], mix(2.2, 3.4, near), 0, 2 * Math.PI);
            ctx.fillStyle = colours.accent; ctx.globalAlpha = 0.6; ctx.fill();
        });
        const p = active && spot(active);
        if (p) {
            const beat = still ? 0.4 : (clock / 1.8) % 1;
            ctx.fillStyle = ctx.strokeStyle = colours.accent;
            ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI); ctx.fill();
            ctx.globalAlpha = 0.8 * (1 - beat); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p[0], p[1], 6 + 16 * beat, 0, 2 * Math.PI); ctx.stroke();
        }
        const named = pointed || active, q = named && spot(named);
        if (q && pointed && pointed !== active) { ctx.globalAlpha = 1; ctx.fillStyle = colours.accent; ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, 2 * Math.PI); ctx.fill(); }
        if (q && !phone) {
            ctx.font = "italic 21px 'Computer Modern Serif', serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
            ctx.globalAlpha = 1; ctx.lineWidth = 5; ctx.strokeStyle = colours.paper; // paper round the letters, to read over lines
            ctx.strokeText(named.Name, q[0] + 14, q[1] - 15); ctx.fillStyle = colours.ink; ctx.fillText(named.Name, q[0] + 14, q[1] - 15);
        }
        ctx.globalAlpha = 1;
    }
    // Where a place is on the screen, or null on the far side.
    function spot(city) {
        const q = onSphere(city.Long, city.Lat), dot = function (a) { return a[0] * q[0] + a[1] * q[1] + a[2] * q[2]; };
        return dot(eye.z) > 0.02 ? [eye.cx + eye.size * dot(eye.x), eye.cy - eye.size * dot(eye.y)] : null;
    }

    function step(dt) {
        clock += dt;
        read();
        const city = current && current.city, goal = { lon: START.lon, lat: START.lat, zoom: START.zoom };
        if (city) {
            // Look between the place and the middle of its country, so its neighbours stay in view.
            const group = cities.filter(function (c) { return c.Country === city.Country; });
            const mean = function (key) { return group.reduce(function (s, c) { return s + c[key]; }, 0) / group.length; };
            goal.lon = mix(mean("Long"), city.Long, 0.55); goal.lat = mix(mean("Lat"), city.Lat, 0.55); goal.zoom = ZOOM[city.Country] || newZooms[city.Country] || 5;
        } else if (!still) goal.lon += 14 * Math.sin(0.16 * clock);
        const ease = still ? 1 : 1 - Math.exp(-2.6 * dt), far = Math.hypot(goal.lon - view.lon, goal.lat - view.lat);
        // On a long way, rise first: the zoom aims lower the further there is to go.
        const zoom = Math.max(1, goal.zoom / (1 + far / 9));
        view.lon = mix(view.lon, goal.lon, ease); view.lat = mix(view.lat, goal.lat, ease);
        view.zoom = Math.exp(mix(Math.log(view.zoom), Math.log(goal.zoom > 1 ? zoom : 1), ease));
        draw();
    }

    // ---- Dragging the globe, and clicking a place on it ----

    let from = null, moved = 0;
    function under(e) {
        let best = null, distance = 14;
        cities.forEach(function (c) { const p = spot(c), d = p ? Math.hypot(p[0] - e.clientX, p[1] - e.clientY) : 99; if (d < distance) { distance = d; best = c; } });
        return best;
    }
    canvas.addEventListener("pointerdown", function (e) { from = [e.clientX, e.clientY, held.lon, held.lat]; moved = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add("held"); });
    canvas.addEventListener("pointermove", function (e) {
        if (!from) { pointed = under(e); canvas.classList.toggle("on-dot", !!pointed); return; }
        const perPixel = 57.3 / (radius * view.zoom);
        moved = Math.hypot(e.clientX - from[0], e.clientY - from[1]);
        held.lon = from[2] + (e.clientX - from[0]) * perPixel;
        held.lat = Math.max(-85 - view.lat, Math.min(85 - view.lat, from[3] + (e.clientY - from[1]) * perPixel));
    });
    function release(e) {
        if (from && moved < 5) { const city = under(e), place = places.filter(function (p) { return p.city === city; })[0]; if (place) { pointed = null; goTo(place.el); } }
        from = null; canvas.classList.remove("held");
    }
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", function () { from = null; canvas.classList.remove("held"); });
    canvas.addEventListener("pointerleave", function () { if (!from) pointed = null; });

    Fig.animateWhileVisible(canvas, step);
})();
