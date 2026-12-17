const tabs = document.querySelectorAll("[data-tab]");
const pages = document.querySelectorAll("[data-page]");

function showTab(name) {
    for (const tab of tabs) tab.classList.toggle("active", tab.dataset.tab === name);
    for (const page of pages) page.classList.toggle("active", page.dataset.page === name);
}

for (const tab of tabs) {
    tab.addEventListener("click", () => {
        showTab(tab.dataset.tab);
        history.replaceState(null, "", `#${tab.dataset.tab}`);
        window.scrollTo(0, 0);
    });
}

// Ouvre l'onglet demandé dans l'adresse
const wanted = location.hash.slice(1);
if ([...tabs].some((tab) => tab.dataset.tab === wanted)) showTab(wanted);
