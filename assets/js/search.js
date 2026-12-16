"use strict";

const plain = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const matches = (text, query) => plain(text).includes(plain(query.trim()));

// Masque les dépôts qui ne contiennent pas la recherche
function bindRepoSearch() {
    const input = document.getElementById("project-search");
    const boxes = [...document.querySelectorAll(".repo-grid")];
    const show = () => {
        const cards = boxes.flatMap((box) => [...box.children]);
        for (const card of cards) card.hidden = !matches(card.textContent, input.value);
        document.getElementById("project-empty").hidden = !cards.length || cards.some((card) => !card.hidden);
    };
    input.addEventListener("input", show);
    // Les dépôts arrivent après le chargement de la page
    const observer = new MutationObserver(show);
    boxes.forEach((box) => observer.observe(box, { childList: true }));
}

if (typeof document !== "undefined") bindRepoSearch();

