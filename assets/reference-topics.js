"use strict";

const searchPanel = document.querySelector("[data-reference-filter]");
const search = searchPanel.querySelector("input");
const status = searchPanel.querySelector("[data-reference-status]");
const groups = Array.from(document.querySelectorAll("[data-reference-group]"), (section) => ({
    section,
    link: document.querySelector(`[data-reference-link] a[href="#${section.id}"]`).parentElement,
    entries: Array.from(section.querySelectorAll("[data-reference-entry]"), (entry) => ({
        entry,
        text: fold(entry.textContent),
    })),
}));

function fold(text) {
    return text.toLocaleLowerCase("en-GB").normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ");
}

function filterCatalogue() {
    const terms = fold(search.value).trim().split(" ").filter(Boolean);
    let count = 0;
    for (const { section, link, entries } of groups) {
        let shown = 0;
        for (const { entry, text } of entries) {
            const match = terms.every((term) => text.includes(term));
            entry.hidden = !match;
            if (match) shown++;
        }
        section.hidden = link.hidden = shown === 0;
        count += shown;
    }
    status.textContent = count === 0 ? "No matching entries." : `${count} ${count === 1 ? "entry" : "entries"}`;
}

searchPanel.hidden = false;
search.addEventListener("input", filterCatalogue);
filterCatalogue();
