// The collection itself, shared by every page that shows it.
//
// It is in three files: coins.json, banknotes.json and stamps.json. To add a piece, copy a block there and give it
// the next number. Its pictures are found by that number:
//   photos/C-098-front.webp and photos/C-098-back.webp (a stamp has just photos/S-048.webp).
// Smaller copies in photos/small/ make the page load faster; without them, the large ones are used.
// The front is shown first. Add  "Show first": "back"  when the back is the more interesting side.
// Leave out any line you do not know. Every line that is there shows up in the details.

const COLLECTION = (function () {
    const HOME = "/collection/";

    function element(tag, className, text) {
        const e = document.createElement(tag);
        if (className) e.className = className;
        if (text !== undefined && text !== "") e.textContent = text;
        return e;
    }

    function piece(data, kind) {
        const year = String(data.Year || "").match(/\d{4}/);
        const country = data.Country.replace(/ \(.*\)/, "").split(",")[0]; // "India, Travancore" and "India (Republic)" are under India
        const shortYear = String(data.Year || "").replace(/ \(.*\)/, "");
        return {
            data: data, kind: kind, country: country, shortYear: shortYear,
            number: data["No."],
            fact: data["Fun fact"] || "",
            year: year ? Number(year[0]) : null,
            name: data.Denomination || data.Subject.split(/[,(:]/)[0].trim(), // a stamp goes by what it shows
            title: data.Denomination || data.Subject,
            from: [country, data["Face value"], shortYear].filter(Boolean).join(", "),
            place: [data.Country, data["Face value"], data.Year].filter(Boolean).join(", "),
            sides: kind === "stamp" ? [""] : data["Show first"] === "back" ? ["-back", "-front"] : ["-front", "-back"],
            text: Object.values(data).join(" ").toLowerCase()
        };
    }

    async function load() {
        const files = [["coins", "coin"], ["banknotes", "banknote"], ["stamps", "stamp"]];
        const lists = await Promise.all(files.map(function (f) { return fetch(HOME + f[0] + ".json").then(function (r) { return r.json(); }); }));
        return lists.flatMap(function (list, i) { return list.map(function (d) { return piece(d, files[i][1]); }); });
    }

    function address(p, side, small) { return HOME + "photos/" + (small ? "small/" : "") + p.number + side + ".webp"; }

    function picture(p, side, small) {
        const image = new Image();
        if (small) {
            image.loading = "lazy";
            image.onerror = function () { image.onerror = null; image.src = address(p, side); };
        }
        image.src = address(p, side, small);
        image.alt = p.name + ", " + p.country + (side ? ", " + side.slice(1) : "");
        image.draggable = false;
        return image;
    }

    // Everything known about a piece that is not already in its title.
    function details(p) {
        const list = element("dl", "details"), skip = ["Denomination", "Face value", "Subject", "Country", "Year", "Fun fact", "Show first"];
        Object.keys(p.data).forEach(function (key) {
            if (skip.includes(key) || (key === "Copies" && p.data[key] === 1)) return;
            list.append(element("dt", "", key === "No." ? "Number" : key), element("dd", "", String(p.data[key])));
        });
        return list;
    }

    // All the words have to be somewhere in the piece.
    function search(pieces, typed) {
        const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
        return pieces.filter(function (p) { return words.every(function (w) { return p.text.includes(w); }); });
    }

    return { load: load, element: element, picture: picture, address: address, details: details, search: search };
})();
