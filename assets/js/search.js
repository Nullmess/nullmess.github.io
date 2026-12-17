const searchInput = document.getElementById("project-search");
const emptyMessage = document.getElementById("project-empty");
const repoGrids = document.querySelectorAll(".repo-grid");

// Ignore les accents et la casse
function normalize(text) {
    return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function filterRepos() {
    const query = normalize(searchInput.value.trim());
    const cards = [...repoGrids].flatMap((grid) => [...grid.children]);

    for (const card of cards) {
        card.hidden = !normalize(card.textContent).includes(query);
    }
    emptyMessage.hidden = !cards.length || cards.some((card) => !card.hidden);
}

searchInput.addEventListener("input", filterRepos);

// Les dépôts arrivent après le chargement de la page
const observer = new MutationObserver(filterRepos);
for (const grid of repoGrids) observer.observe(grid, { childList: true });
