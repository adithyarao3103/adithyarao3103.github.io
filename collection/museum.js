// The museum. The pieces come from pieces.js; which wall each one hangs on, and in what order, is in walls.json.
// The first piece of a wall is shown large, with its story. A piece that is on no wall gets one of its own at the end of its room.

Promise.all([COLLECTION.load(), fetch("/collection/walls.json").then(function (r) { return r.json(); })]).then(function (loaded) {
    const ALL = loaded[0], WALLS = loaded[1], element = COLLECTION.element;
    const byId = function (id) { return document.getElementById(id); };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const find = function (number) { return ALL.find(function (p) { return p.number === number; }); };
    const FRACTIONS = { "1/2": "½", "1/4": "¼" };
    const nice = function (text) { return text.replace(/\b(\d+)\/(\d+)\b/g, function (all, a, b) { return FRACTIONS[all] || a + "\u2044" + b; }); };
    function button(className, text, action) {
        const b = element("button", className, text);
        b.type = "button";
        b.addEventListener("click", action);
        return b;
    }
    // How wide a piece really is, in mm: your own measurement if there is one, else the catalogue's.
    function width(p) { return parseFloat(p.data["Diameter (mm)"] || p.data["Width (mm)"] || p.data["Catalogue size (mm)"]) || { coin: 22, banknote: 140, stamp: 0 }[p.kind]; }

    const ROOMS = [
        { id: "coins", title: "Coins", kind: "coin", scale: "Apart from the one that opens each wall, the coins keep their true sizes beside each other. A gold dot marks a piece with a story." },
        { id: "notes", title: "Banknotes", kind: "banknote", scale: "The notes, too, keep their true sizes beside each other." },
        { id: "stamps", title: "Stamps", kind: "stamp", scale: "" }
    ];
    ROOMS.forEach(function (room) {
        room.pieces = ALL.filter(function (p) { return p.kind === room.kind; });
        room.walls = WALLS.filter(function (w) { return w.Room === room.id; }).map(function (w) { return { title: w.Title, text: w.Text, pieces: w.Pieces.map(find).filter(Boolean) }; });
        const hung = new Set(room.walls.flatMap(function (w) { return w.pieces; })), rest = room.pieces.filter(function (p) { return !hung.has(p); });
        if (rest.length) room.walls.push({ title: "New arrivals", text: "", pieces: rest });
        room.walls.forEach(function (w, i) { w.id = room.id + "-" + (i + 1); w.room = room; w.pieces.forEach(function (p) { p.wall = w; }); });
    });
    const tour = ROOMS.flatMap(function (r) { return r.walls.flatMap(function (w) { return w.pieces; }); });

    // ---------- A coin with thickness: its two faces, and slices of its dark edge between them ----------
    function solid(p) {
        const coin = element("div", "solid"), slices = 14, thick = 15;
        for (let i = 0; i <= slices; i++) {
            const image = COLLECTION.picture(p, i === 0 ? p.sides[1] : p.sides[0], false), z = (i / slices - 0.5) * thick;
            image.style.transform = i === 0 ? "rotateY(180deg) translateZ(" + -z + "px)" : "translateZ(" + z + "px)";
            if (i === 0 || i === slices) image.style.backfaceVisibility = "hidden";
            else { image.alt = ""; image.style.filter = "brightness(" + (0.42 + 0.2 * Math.sin(i * 2.1)) + ") contrast(0.6)"; image.style.scale = "0.992"; }
            coin.append(image);
        }
        // No larger than its photo can carry: the files are the photos at their own size.
        const front = coin.lastChild;
        front.addEventListener("load", function () { coin.style.setProperty("--most", Math.max(250, front.naturalWidth * 0.95) + "px"); });
        return coin;
    }

    // ---------- The entrance ----------
    const countries = new Set(ALL.map(function (p) { return p.country; })).size, oldest = Math.min.apply(null, ALL.map(function (p) { return p.year || 9999; }));
    byId("about").textContent = ALL.length + " pieces of money and mail from " + countries + " countries, some of which no longer exist. The oldest was made in " + oldest + ".";
    // The coin that turns here always has a fun fact, and its photos are large enough. "Another coin" brings the next one.
    const LARGE = ["C-002", "C-003", "C-004", "C-005", "C-007", "C-016", "C-018", "C-022", "C-026", "C-033", "C-035", "C-040", "C-042", "C-043", "C-046", "C-048", "C-050", "C-067", "C-068", "C-095"];
    const turning = ALL.filter(function (p) { return p.fact && LARGE.includes(p.number); }).sort(function () { return Math.random() - 0.5; }), stage = byId("stage");
    let turn = 0;
    function present() {
        const star = turning[turn++ % turning.length], coin = solid(star), caption = element("div", "caption"), look = function () { open(star, tour); };
        coin.addEventListener("click", look);
        caption.append(button("fact", star.fact, look), element("p", "", nice(star.name) + ", " + star.from), button("link", "Another coin", function () {
            present();
            if (!still) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" });
        }));
        stage.replaceChildren(coin, caption);
    }
    present();
    byId("top").addEventListener("pointermove", function (e) { // the lamp leans towards the pointer
        stage.style.setProperty("--mx", (e.clientX / innerWidth * 2 - 1).toFixed(3));
        stage.style.setProperty("--my", (e.clientY / innerHeight * 2 - 1).toFixed(3));
    });
    function menu(id, title, extra) { const a = element("a", extra, title); a.href = "#" + id; byId("rooms-menu").append(a); }
    ROOMS.forEach(function (r) {
        const a = element("a"), link = element("a", "", r.title);
        a.href = link.href = "#" + r.id;
        a.append(element("b", "", r.title), element("span", "", String(r.pieces.length)), element("i", "", "↓"));
        byId("doors").append(a);
        byId("rooms-menu").append(link);
    });
    menu("lands", "Countries", "wide");
    const withStory = tour.filter(function (p) { return p.fact; });
    document.querySelectorAll(".surprise").forEach(function (b) { b.addEventListener("click", function () { open(withStory[Math.floor(Math.random() * withStory.length)], tour); }); });

    // ---------- The rooms ----------
    const lamps = new IntersectionObserver(function (list) { list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("on"); lamps.unobserve(e.target); } }); }, { threshold: 0.35 });
    ROOMS.forEach(function (room) {
        const section = element("section", "room");
        section.id = room.id;
        section.append(element("h2", "", room.title));
        if (room.scale) section.append(element("p", "scale", room.scale));
        room.walls.forEach(function (w, i) {
            const wall = element("section", "wall"), header = element("header"), cases = element("div", "cases " + room.id), mark = element("a", i ? "" : "opens");
            wall.id = w.id;
            header.append(element("h3", "", w.title));
            if (w.text) header.append(element("p", "", w.text));
            const first = w.pieces[0].fact ? w.pieces[0] : null;
            wall.append(header);
            if (first) wall.append(lead(first, w));
            w.pieces.slice(first ? 1 : 0).forEach(function (p) { cases.append(display(p, w)); });
            wall.append(cases);
            section.append(wall);
            mark.href = "#" + w.id;
            mark.append(element("span", "", w.title));
            byId("guide").append(mark);
        });
        byId("rooms").append(section);
    });
    function lead(p, w) {
        const b = button("lead", "", function () { open(p, tour, image); }), lit = element("span", "lit"), words = element("span"), image = COLLECTION.picture(p, p.sides[0], false);
        image.loading = "lazy";
        image.className = p.kind;
        if (p.kind === "coin") image.addEventListener("load", function () { image.style.maxWidth = Math.max(250, image.naturalWidth) + "px"; });
        lit.append(image);
        words.append(block("story", p.fact), block("name", nice(p.name)), block("sub", p.from));
        b.append(lit, words);
        lamps.observe(b);
        return b;
    }
    function block(className, text) { const e = element("span", className, text); e.style.display = "block"; return e; }
    function display(p) {
        const b = button("case", "", function () { open(p, tour, card.firstChild); }), object = element("span", "object");
        b.style.setProperty("--mm", width(p));
        const card = element("span", "card");
        card.append(COLLECTION.picture(p, p.sides[0], true));
        object.append(card);
        // Rest on a piece for a moment and it turns over.
        if (p.sides.length > 1 && !still) {
            let wait = 0;
            b.addEventListener("pointerenter", function (e) {
                if (e.pointerType !== "mouse") return;
                if (card.children.length < 2) { const other = COLLECTION.picture(p, p.sides[1], true); other.loading = "eager"; card.append(other); }
                wait = setTimeout(function () { b.classList.add("turned"); }, 650);
            });
            b.addEventListener("pointerleave", function () { clearTimeout(wait); b.classList.remove("turned"); });
        }
        if (p.kind === "coin") {
            const gleam = element("span", "gleam");
            gleam.style.setProperty("--shape", "url(" + COLLECTION.address(p, p.sides[0], true) + ")");
            object.append(gleam);
            b.addEventListener("pointermove", function (e) {
                const r = gleam.getBoundingClientRect();
                gleam.style.setProperty("--x", e.clientX - r.left + "px");
                gleam.style.setProperty("--y", e.clientY - r.top + "px");
            });
        }
        const name = block("name", nice(p.name));
        if (p.fact) { const dot = element("i", "dot"); dot.title = "Has a story"; name.append(dot); }
        b.append(object, name, block("sub", p.from));
        return b;
    }

    // ---------- The countries ----------
    const from = {};
    ALL.forEach(function (p) { from[p.country] = (from[p.country] || 0) + 1; });
    Object.keys(from).sort().forEach(function (c) {
        const b = button("", c, function () { openCatalogue(c); });
        b.style.setProperty("--much", Math.log2(from[c]).toFixed(2));
        b.append(element("sup", "", String(from[c])));
        byId("names").append(b, " ");
    });

    // Where you are: the room in the bar, the wall in the guide.
    const where = new IntersectionObserver(function (list) {
        list.forEach(function (e) {
            if (!e.isIntersecting) return;
            const id = e.target.id, room = id.split("-")[0];
            document.body.classList.toggle("away", id !== "top");
            document.querySelectorAll("#rooms-menu a").forEach(function (a) { a.classList.toggle("here", a.hash === "#" + room); });
            if (id !== room || id === "top") document.querySelectorAll("#guide a").forEach(function (a) { a.classList.toggle("here", a.hash === "#" + id); });
        });
    }, { rootMargin: "-45% 0px -50%" });
    document.querySelectorAll(".entrance, .room, .wall, .invite, .lands").forEach(function (s) { where.observe(s); });

    // ---------- One piece, close up ----------
    const alone = byId("alone"), spot = byId("spot"), lens = byId("lens"), plaque = byId("plaque");
    let current, among = tour, body = null, angle = 0, tilt = 0, goal = 0, moving = false, near = false, shift = [0, 0];
    function pose() { if (body) body.style.transform = "rotateX(" + tilt + "deg) rotateY(" + angle + "deg)"; }
    function glide() {
        angle += (goal - angle) * 0.13;
        tilt *= 0.9;
        pose();
        if (Math.abs(goal - angle) > 0.1 || Math.abs(tilt) > 0.1) requestAnimationFrame(glide); else { angle = goal; tilt = 0; pose(); moving = false; }
    }
    function settle() { if (still) { angle = goal; tilt = 0; pose(); } else if (!moving) { moving = true; requestAnimationFrame(glide); } }
    function turnOver() { if (current.sides.length > 1) { goal = Math.round(goal / 180) * 180 + 180; settle(); } }
    function look(closer) {
        near = closer;
        shift = [0, 0];
        lens.style.translate = "";
        spot.classList.toggle("near", near);
        byId("closer").textContent = near ? "Step back" : "Look closer";
        byId("copy").textContent = "Copy link";
    }

    function show(p) {
        current = p;
        const d = p.data;
        look(false);
        body = p.kind === "coin" ? solid(p) : element("div", "flat");
        if (p.kind !== "coin") p.sides.forEach(function (s) { body.append(COLLECTION.picture(p, s, false)); });
        lens.replaceChildren(body);
        spot.style.setProperty("--closer", p.kind === "coin" ? 1.45 : 2); // the photos of the coins are smaller
        byId("over").hidden = p.sides.length < 2;
        byId("rub-this").hidden = !CLEAR.includes(p.number);
        angle = still ? 0 : -50;
        goal = 0;
        settle();

        plaque.replaceChildren(element("p", "on-wall", p.wall.room.title + ", " + p.wall.title), element("h2", "", nice(p.title)), element("p", "where", p.place));
        if (p.fact) plaque.append(element("p", "story", p.fact));
        // The two sides in words, in the order they are shown
        const faces = element("div", "faces");
        p.sides.forEach(function (s) {
            const text = d[s === "-back" ? "Back design" : "Front design"];
            if (!text) return;
            const line = element("p");
            line.append(element("b", "", s === "-back" ? "Back. " : "Front. "), text);
            faces.append(line);
        });
        if (faces.children.length) plaque.append(faces);
        const list = element("dl", "details");
        Object.keys(d).forEach(function (key) {
            if (["Denomination", "Face value", "Subject", "Country", "Year", "Fun fact", "Show first", "Front design", "Back design", "Status"].includes(key) || (key === "Copies" && d[key] === 1)) return;
            const long = key === "Notes" ? "long" : "", name = { "No.": "Number", "Catalogue size (mm)": p.kind === "coin" ? "Across" : "Size" }[key] || key;
            list.append(element("dt", long, name), element("dd", long, String(d[key]).replace(" x ", " × ") + (name === "Across" || name === "Size" ? " mm" : "")));
        });
        plaque.append(list);
        const others = p.wall.pieces, at = others.indexOf(p), few = [];
        for (let i = 1; i < others.length && few.length < 5; i++) few.push(others[(at + i) % others.length]);
        if (few.length) {
            const more = element("div", "more"), row = element("div");
            more.append(element("p", "", "On the same wall"), row);
            few.forEach(function (o) { const b = button("", "", function () { show(o); }); b.append(COLLECTION.picture(o, o.sides[0], true)); b.setAttribute("aria-label", o.name + ", " + o.from); row.append(b); });
            plaque.append(more);
        }
        plaque.scrollTop = alone.scrollTop = 0;
        history.replaceState(null, "", "#" + p.number);
        [1, -1].forEach(function (by) { const n = neighbour(by); n.sides.forEach(function (s) { new Image().src = COLLECTION.address(n, s, false); }); }); // ready for the next step
    }
    function open(p, list, seen) {
        const was = seen && !alone.open && !still ? seen.getBoundingClientRect() : null;
        among = list.includes(p) ? list : tour;
        if (!alone.open) alone.showModal();
        document.querySelector("#alone .shut").focus({ preventScroll: true });
        show(p);
        if (!was || !was.width) return;
        // The piece comes to you from where it was. Its small picture stands in until the large one is ready.
        const large = body.lastChild.tagName === "IMG" && p.kind === "coin" ? body.lastChild : body.firstChild;
        Promise.race([large.decode().catch(function () {}), new Promise(function (r) { setTimeout(r, 300); })]).then(function () {
            if (current !== p) return;
            const is = body.getBoundingClientRect(), size = was.width / (body.offsetWidth || is.width);
            lens.animate([
                { transform: "translate(" + (was.x + was.width / 2 - is.x - is.width / 2) + "px," + (was.y + was.height / 2 - is.y - is.height / 2) + "px) scale(" + size + ")" },
                { transform: "none" }
            ], { duration: 650, easing: "cubic-bezier(0.2, 0.75, 0.2, 1)" });
        });
    }
    function neighbour(by) { return among[(among.indexOf(current) + by + among.length) % among.length]; }
    function step(by) { show(neighbour(by)); }

    // Drag to turn it in your hand; up close, drag to move over it.
    let hold = null;
    spot.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button")) return;
        hold = { x: e.clientX, y: e.clientY, angle: angle, tilt: tilt, shift: shift, moved: false };
        spot.setPointerCapture(e.pointerId);
        spot.classList.add("held");
    });
    spot.addEventListener("pointermove", function (e) {
        if (!hold) return;
        const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
        if (Math.hypot(dx, dy) > 5) hold.moved = true;
        if (near) {
            const mx = body.offsetWidth / 2, my = body.offsetHeight / 2;
            shift = [Math.max(-mx, Math.min(mx, hold.shift[0] + dx)), Math.max(-my, Math.min(my, hold.shift[1] + dy))];
            lens.style.translate = shift[0] + "px " + shift[1] + "px";
            return;
        }
        angle = goal = hold.angle + dx * 0.5;
        tilt = Math.max(-35, Math.min(35, hold.tilt - dy * 0.3));
        pose();
    });
    ["pointerup", "pointercancel"].forEach(function (t) { spot.addEventListener(t, function () {
        if (!hold) return;
        const moved = hold.moved;
        hold = null;
        spot.classList.remove("held");
        if (!moved && t === "pointerup") { if (near) look(false); else turnOver(); return; } // a plain click turns it over
        if (near) return;
        const whole = current.sides.length > 1 ? 180 : 360; // a stamp always comes back to its front
        goal = Math.round(angle / whole) * whole;
        settle();
    }); });
    spot.addEventListener("wheel", function (e) { if (e.deltaY < 0 !== near) look(e.deltaY < 0); }, { passive: true });
    byId("over").addEventListener("click", turnOver);
    byId("closer").addEventListener("click", function () { look(!near); });
    byId("copy").addEventListener("click", function () {
        navigator.clipboard.writeText(location.origin + location.pathname + "#" + current.number).then(function () { byId("copy").textContent = "Copied"; }, function () { byId("copy").textContent = "Could not copy"; });
    });
    byId("before").addEventListener("click", function () { step(-1); });
    byId("after").addEventListener("click", function () { step(1); });
    alone.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
        if (e.key === " " && !e.target.closest("button:not(.shut)")) { e.preventDefault(); turnOver(); }
    });
    alone.addEventListener("close", function () {
        history.replaceState(null, "", location.pathname + location.search);
        if (!byId("catalogue").open && among === tour && !inView(current)) byId(current.wall.id).scrollIntoView({ behavior: "instant" }); // the room follows where you walked
    });
    function inView(p) { const r = byId(p.wall.id).getBoundingClientRect(); return (r.top < innerHeight && r.bottom > 0) || scrollY < innerHeight / 2; }
    document.querySelectorAll(".shut").forEach(function (b) { b.addEventListener("click", function () { b.closest("dialog").close(); }); });

    // ---------- The rubbing ----------
    const CLEAR = ["C-004", "C-018", "C-040", "C-043", "C-044", "C-053", "C-054", "C-062", "C-068", "C-070", "C-079", "C-080", "C-082", "C-085", "C-090"]; // the coins that come out best
    const clear = ALL.filter(function (p) { return CLEAR.includes(p.number); }).sort(function () { return Math.random() - 0.5; });
    const rubbing = byId("rubbing"), sheetCanvas = byId("sheet"), STICKS = { gold: "Gold", silver: "Silver", copper: "Copper" };
    let paper = null, under = null, known = false, stick = "gold", last = null, moves = 0, turnOf = 0, demo = 0;
    Object.keys(STICKS).forEach(function (name) {
        const b = button("stick " + name, STICKS[name], function () { useStick(name); });
        b.dataset.stick = name;
        byId("sticks").append(b);
    });
    function useStick(name) {
        stick = name;
        if (paper) paper.colour(name);
        document.querySelectorAll(".stick").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.stick === name); });
    }
    function reveal() {
        known = true;
        byId("rub-title").textContent = nice(under.name);
        byId("rub-hint").textContent = under.from;
        byId("rub-story").textContent = under.fact;
        byId("rub-see").hidden = false;
        if (!still) document.querySelector(".beside").animate([{ opacity: 0, translate: "0 0.6rem" }, { opacity: 1, translate: "0 0" }], { duration: 700, easing: "ease-out" });
    }
    async function lay(p, named) {
        const me = ++demo;
        under = p;
        known = false;
        moves = 0;
        byId("rub-title").textContent = "What is under here?";
        byId("rub-hint").textContent = matchMedia("(hover: none)").matches ? "Rub the black paper with your finger." : "Hold the mouse button down and rub the black paper.";
        byId("rub-story").textContent = "";
        byId("rub-see").hidden = true;
        if (named) reveal();
        if (!paper) paper = RUBBING.sheet(sheetCanvas);
        paper.clear();
        const image = COLLECTION.picture(p, p.sides[0], false);
        await image.decode();
        if (me !== demo) return;
        paper.lay(image);
        paper.colour(stick);
        // A first short stroke shows how it goes.
        if (still) return;
        const n = RUBBING.SIZE, line = [[0.3, 0.52], [0.44, 0.36], [0.4, 0.58], [0.56, 0.4]], begun = performance.now();
        let was = [line[0][0] * n, line[0][1] * n];
        (function frame(t) {
            if (me !== demo || last) return;
            const k = Math.min(2.999, Math.max(0, (t - begun) / 260)), i = Math.floor(k), f = k - i;
            const to = [(line[i][0] + (line[i + 1][0] - line[i][0]) * f) * n, (line[i][1] + (line[i + 1][1] - line[i][1]) * f) * n];
            paper.rub(was[0], was[1], to[0], to[1], 0.9);
            was = to;
            if (k < 2.99) requestAnimationFrame(frame);
        })(begun);
    }
    function startRubbing(p) {
        if (!rubbing.open) rubbing.showModal();
        useStick(stick);
        lay(p || clear[turnOf++ % clear.length], Boolean(p));
    }
    const onSheet = function (e) { const r = sheetCanvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * RUBBING.SIZE, (e.clientY - r.top) / r.height * RUBBING.SIZE]; };
    sheetCanvas.addEventListener("pointerdown", function (e) {
        last = onSheet(e);
        sheetCanvas.setPointerCapture(e.pointerId);
        paper.rub(last[0], last[1], last[0], last[1], 1);
    });
    sheetCanvas.addEventListener("pointermove", function (e) {
        if (!last) return;
        const to = onSheet(e);
        paper.rub(last[0], last[1], to[0], to[1], 1);
        last = to;
        if (!known && ++moves % 12 === 0 && paper.done() > 0.5) reveal();
    });
    ["pointerup", "pointercancel"].forEach(function (t) { sheetCanvas.addEventListener(t, function () { last = null; if (!known && paper.done() > 0.5) reveal(); }); });
    byId("rub-next").addEventListener("click", function () { lay(clear[turnOf++ % clear.length], false); });
    byId("rub-clear").addEventListener("click", function () { demo++; paper.clear(); });
    byId("rub-see").addEventListener("click", function () { const p = under; rubbing.close(); open(p, tour); });
    byId("rub-save").addEventListener("click", function () {
        const c = element("canvas"), pen = c.getContext("2d"), a = element("a");
        c.width = c.height = RUBBING.SIZE;
        pen.fillStyle = "#0c0b0a";
        pen.fillRect(0, 0, c.width, c.height);
        pen.drawImage(sheetCanvas, 0, 0);
        c.toBlob(function (blob) { a.href = URL.createObjectURL(blob); a.download = "rubbing.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); });
    });
    document.querySelectorAll(".to-rubbing").forEach(function (b) { b.addEventListener("click", function () { startRubbing(); }); });
    byId("rub-this").addEventListener("click", function () { const p = current; alone.close(); startRubbing(p); });
    // The one on the page is rubbed halfway, when it comes near.
    const taste = new IntersectionObserver(function (list) {
        if (!list[0].isIntersecting) return;
        taste.disconnect();
        const p = find("C-054") || clear[0], image = COLLECTION.picture(p, p.sides[0], false), s = RUBBING.sheet(byId("taste")), n = RUBBING.SIZE;
        image.decode().then(function () {
            s.lay(image);
            for (let i = 0; i < 9; i++) { const x = (0.1 + i * 0.052) * n, up = i % 2; s.rub(x, (up ? 0.86 : 0.2) * n, x + 0.1 * n, (up ? 0.14 : 0.84) * n, 1.05 - i * 0.05); }
        });
    }, { rootMargin: "600px" });
    taste.observe(byId("invite"));

    // ---------- The catalogue ----------
    const catalogue = byId("catalogue"), chosen = { kind: "" };
    [["", "All"]].concat(ROOMS.map(function (r) { return [r.kind, r.title]; })).forEach(function (k) {
        const b = button("", k[1], function () { chosen.kind = k[0]; fillCountries(); fill(); });
        b.dataset.kind = k[0];
        byId("kinds").append(b);
    });
    function fillCountries() {
        const count = {}, select = byId("country"), before = select.value;
        ALL.forEach(function (p) { if (!chosen.kind || p.kind === chosen.kind) count[p.country] = (count[p.country] || 0) + 1; });
        select.replaceChildren(new Option("Every country", ""));
        Object.keys(count).sort().forEach(function (c) { select.append(new Option(c + " (" + count[c] + ")", c)); });
        select.value = count[before] ? before : "";
    }
    const ORDERS = {
        number: function () { return 0; },
        old: function (a, b) { return (a.year || 9999) - (b.year || 9999); },
        new: function (a, b) { return (b.year || 0) - (a.year || 0); },
        country: function (a, b) { return a.country.localeCompare(b.country) || (a.year || 9999) - (b.year || 9999); }
    };
    function fill() {
        const country = byId("country").value, rows = byId("rows");
        const found = COLLECTION.search(ALL, byId("find").value).filter(function (p) { return (!chosen.kind || p.kind === chosen.kind) && (!country || p.country === country); }).sort(ORDERS[byId("order").value]);
        document.querySelectorAll("#kinds button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.kind === chosen.kind); });
        byId("found").textContent = found.length === ALL.length ? ALL.length + " pieces" : found.length + " of " + ALL.length;
        rows.replaceChildren();
        found.forEach(function (p) {
            const row = button("row", "", function () { open(p, found); });
            row.append(COLLECTION.picture(p, p.sides[0], true), element("span", "number", p.number), element("span", "name", nice(p.name)), element("span", "from", p.country + (p.data["Face value"] ? ", " + p.data["Face value"] : "")), element("span", "year", p.shortYear), element("span", "made", p.data.Metal || p.data.Issuer || p.data["Series or occasion"]));
            rows.append(row);
        });
        if (!found.length) {
            const none = element("p", "none", "Nothing in the collection matches that.");
            none.append(button("link", "Clear the search", function () { byId("find").value = ""; chosen.kind = ""; byId("country").value = ""; fillCountries(); fill(); }));
            rows.append(none);
        }
    }
    ["find", "country", "order"].forEach(function (id) { byId(id).addEventListener("input", function () { fill(); catalogue.scrollTop = 0; }); });
    function openCatalogue(country) {
        if (typeof country === "string") { chosen.kind = ""; byId("find").value = ""; }
        fillCountries();
        if (typeof country === "string") byId("country").value = country;
        fill();
        catalogue.showModal();
        catalogue.scrollTop = 0;
        if (typeof country === "string") return;
        if (matchMedia("(hover: hover)").matches) byId("find").focus();
    }
    document.querySelectorAll(".to-catalogue").forEach(function (b) { b.addEventListener("click", openCatalogue); });
    addEventListener("keydown", function (e) { if (e.key === "/" && !document.querySelector("dialog[open]")) { e.preventDefault(); openCatalogue(); } });

    // A link such as /collection/#C-048 opens that piece.
    function fromAddress() {
        const p = ALL.find(function (x) { return "#" + x.number === location.hash; });
        if (p) { open(p, tour); return; }
        if (location.hash && !alone.open) { const there = document.querySelector(location.hash); if (there) there.scrollIntoView(); }
    }
    addEventListener("hashchange", function () { if (/^#[CNS]-\d/.test(location.hash)) fromAddress(); });
    fromAddress();
});
