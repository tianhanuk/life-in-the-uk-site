(() => {
    "use strict";
    const video = document.getElementById("phone-video");
    const controls = document.getElementById("demo-controls");
    const pause = document.getElementById("demo-pause");
    const sound = document.getElementById("demo-sound");
    const captions = document.getElementById("demo-captions");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const english = video.textTracks[0];

    function showPlaybackState() {
        pause.textContent = video.paused ? "Play" : "Pause";
    }

    function play() {
        video.play().catch(showPlaybackState);
    }

    video.muted = true;
    video.controls = false;
    controls.hidden = false;
    pause.addEventListener("click", () => {
        if (video.paused) play();
        else video.pause();
    });
    sound.addEventListener("click", () => {
        video.muted = !video.muted;
        sound.setAttribute("aria-pressed", String(!video.muted));
    });
    captions.addEventListener("click", () => {
        english.mode = english.mode === "showing" ? "disabled" : "showing";
        captions.setAttribute("aria-pressed", String(english.mode === "showing"));
    });
    video.addEventListener("play", showPlaybackState);
    video.addEventListener("pause", showPlaybackState);
    motion.addEventListener("change", () => {
        video.autoplay = !motion.matches;
        if (motion.matches) video.pause();
    });
    video.autoplay = !motion.matches;
    if (motion.matches) video.pause();
    showPlaybackState();
})();
