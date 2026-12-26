// The thin line at the left of the two stories: one mark for each step, the current one in red.
// Clicking a mark goes to its step. Only on wide screens; phones have the arrows and "3 / 10".
(function () {
    "use strict";
    const story = document.getElementById("story"), steps = Array.from(document.querySelectorAll(".story-step"));
    if (!story || !steps.length) return;
    const line = document.createElement("nav");
    line.className = "story-progress";
    line.setAttribute("aria-label", "Steps of the story");
    const marks = steps.map(function (step, i) {
        const mark = document.createElement("button"), title = step.querySelector("h3").textContent;
        mark.type = "button";
        mark.title = title;
        mark.setAttribute("aria-label", "Step " + (i + 1) + ": " + title);
        mark.addEventListener("click", function () {
            const r = step.getBoundingClientRect();
            window.scrollBy({ top: (r.top + r.bottom - window.innerHeight) / 2, behavior: "smooth" });
        });
        line.appendChild(mark);
        return mark;
    });
    document.body.appendChild(line);

    function update() {
        const middle = window.innerHeight / 2, box = story.getBoundingClientRect();
        let current = 0, least = Infinity;
        steps.forEach(function (step, i) {
            const r = step.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - middle);
            if (d < least) { least = d; current = i; }
        });
        marks.forEach(function (mark, i) {
            mark.classList.toggle("passed", i < current);
            if (i === current) mark.setAttribute("aria-current", "step"); else mark.removeAttribute("aria-current");
        });
        line.classList.toggle("shown", box.top < middle && box.bottom > middle);
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
})();
