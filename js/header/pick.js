// Homepage background: each visit shows one of these scenes, chosen at random,
// but never the same one twice in a row. The footer says what it is. Needs figure-utils.js and stage.js first.

(function () {
    "use strict";
    const NOTES = {
        throat: "the throat of a stack of D3-branes, turning into AdS with a CFT on its rim.",
        blackhole: "a black hole swallows its disk and evaporates, its late light entangled with the early.",
        strings: "strings joining and splitting; from afar, a Feynman diagram.",
        calabiyau: "a Calabi\u2013Yau shape, the hidden extra dimensions at every point of space.",
        merger: "two black holes spiralling together and sending out gravitational waves.",
        collider: "a particle collision, and the bump in the data that reveals a new particle.",
        box: "bits packed into a box until it collapses into a black hole, whose surface has room for every one of them.",
    };
    const SCENES = Object.keys(NOTES);

    let last = null;
    try { last = localStorage.getItem("header-scene"); } catch (e) { /* storage blocked: any scene will do */ }
    const choices = SCENES.filter(function (name) { return name !== last; });
    const scene = choices[Math.floor(Math.random() * choices.length)];
    try { localStorage.setItem("header-scene", scene); } catch (e) { /* as above */ }

    const note = document.getElementById("scene-note");
    if (note) note.textContent = "In the background: " + NOTES[scene];

    const script = document.createElement("script");
    script.src = "/js/header/" + scene + ".js";
    document.body.appendChild(script);
})();
