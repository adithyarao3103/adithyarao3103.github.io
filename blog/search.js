// The blog's search box: show the posts whose title, date, tags or summary have words starting with
// every word typed. A word with # in front looks at the tags only; clicking a tag searches that way.
// Escape clears; Ctrl+K (or Cmd+K) jumps to the box.
(function () {
    "use strict";
    const box = document.getElementById("search-input"), posts = Array.from(document.querySelectorAll(".post"));

    function search() {
        const words = box.value.toLowerCase().split(/\s+/).filter(Boolean);
        let found = 0;
        posts.forEach(function (post) {
            const text = post.textContent.toLowerCase().split(/[^\p{L}\p{N}-]+/u), tags = Array.from(post.querySelectorAll(".tag"), function (t) { return t.textContent.toLowerCase(); });
            const match = words.every(function (w) {
                return w[0] === "#" ? tags.includes(w.slice(1)) : text.some(function (x) { return x.startsWith(w); });
            });
            post.hidden = !match;
            if (match) found++;
        });
        document.getElementById("no-results").hidden = found > 0;
    }
    box.addEventListener("input", search);
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") { box.value = ""; search(); box.blur(); } });
    document.querySelectorAll(".tag").forEach(function (tag) {
        tag.addEventListener("click", function () { box.value = "#" + tag.textContent; search(); });
    });
    document.addEventListener("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); box.focus(); }
    });
})();
