// Small behaviours for the homepage.

// "How to say it": play the recording of the name.
(function () {
    const button = document.getElementById("say-it");
    if (!button) return;
    const audio = new Audio("/assets/pronounce.mp3");
    button.addEventListener("click", function () {
        audio.currentTime = 0;
        audio.play();
        button.classList.add("playing");
    });
    audio.addEventListener("ended", function () {
        button.classList.remove("playing");
    });
})();

// Papers: show or hide an abstract.
document.querySelectorAll(".abstract-button").forEach(function (button) {
    const abstract = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", function () {
        abstract.hidden = !abstract.hidden;
        button.setAttribute("aria-expanded", String(!abstract.hidden));
    });
});

// Other pages link here as /?section=research etc. Scroll there and tidy the URL.
(function () {
    const section = new URLSearchParams(window.location.search).get("section");
    if (!section) return;
    const target = document.getElementById(section);
    if (target) target.scrollIntoView();
    history.replaceState(null, "", window.location.pathname + (target ? "#" + section : ""));
})();

// Visitor counter (counts one visit per page load).
(function () {
    const counter = document.createElement("iframe");
    counter.src = "https://visitor-counter-adithyarao3103.vercel.app/increment?name=website";
    counter.hidden = true;
    counter.title = "visitor counter";
    document.body.appendChild(counter);
})();

// An older version of this site installed a service worker. Remove it for returning visitors.
if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (registrations) {
        registrations.forEach(function (registration) { registration.unregister(); });
    });
}
