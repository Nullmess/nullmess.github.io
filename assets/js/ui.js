"use strict";

const tabs = document.querySelectorAll("[data-tab]");

function showTab(name) {
    for (const tab of tabs) tab.classList.toggle("active", tab.dataset.tab === name);
    for (const page of document.querySelectorAll("[data-page]")) {
        page.classList.toggle("active", page.dataset.page === name);
    }
}

for (const tab of tabs) {
    tab.addEventListener("click", () => {
        showTab(tab.dataset.tab);
        history.replaceState(null, "", `#${tab.dataset.tab}`);
        window.scrollTo(0, 0);
    });
}

const wanted = location.hash.slice(1);
if ([...tabs].some((tab) => tab.dataset.tab === wanted)) showTab(wanted);

// Copie au clic, avec la messagerie en secours
for (const button of document.querySelectorAll("[data-copy]")) {
    const title = button.parentElement.querySelector(".contact-label");
    const label = title.textContent;
    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(button.dataset.copy);
            title.textContent = "Copié ✓";
            setTimeout(() => { title.textContent = label; }, 1500);
        } catch {
            location.href = `mailto:${button.dataset.copy}`;
        }
    });
}
