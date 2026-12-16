"use strict";

const OWNER = "nullmess";
const OWN_HOSTS = ["raw.githubusercontent.com", "github.com", "user-images.githubusercontent.com"];
const DAY = 86400000;

// La langue suit celle de la page
function say(french, english) {
    return document.documentElement.lang === "en" ? english : french;
}

function resolveUrl(value, repo, kind) {
    if (!value) return null;
    if (value.startsWith("#")) return value;
    const base = kind === "image"
        ? `https://raw.githubusercontent.com/${OWNER}/${repo}/HEAD/`
        : `https://github.com/${OWNER}/${repo}/blob/HEAD/`;
    try {
        const url = new URL(value, base);
        return url.protocol === "https:" || url.protocol === "mailto:" ? url.href : null;
    } catch {
        return null;
    }
}

function pickPreview(text, repo) {
    const found = [...text.matchAll(/<img[^>]*?src="([^"]+)"|!\[[^\]]*\]\(([^)\s]+)/g)]
        .map((match) => resolveUrl(match[1] ?? match[2], repo, "image"))
        .filter((url) => url && OWN_HOSTS.includes(new URL(url).hostname) && !/badge|\.svg($|\?)/i.test(url));
    const shots = found.filter((url) => !/icon|logo|branding/i.test(url));
    return shots.find((url) => /\.gif($|\?)/i.test(url)) ?? shots[0] ?? found[0] ?? null;
}

// Le README brut ne consomme pas le quota de l'API
async function loadPreview(repo) {
    const key = `thumb2-${repo}`;
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Date.now() - saved.savedAt < DAY) return saved.url;
    } catch {
        // Cache absent ou illisible
    }
    const response = await fetch(`https://raw.githubusercontent.com/${OWNER}/${repo}/HEAD/README.md`);
    const url = response.ok ? pickPreview(await response.text(), repo) : null;
    try {
        localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), url }));
    } catch {
        // Stockage indisponible
    }
    return url;
}

// GitHub rend le HTML, on retire ce qui reste actif ou suivi
function cleanReadme(html, repo) {
    const body = new DOMParser().parseFromString(html, "text/html").body;
    body.querySelectorAll("script, style, iframe, object, embed, form, input, link, meta, base, svg")
        .forEach((element) => element.remove());
    for (const element of body.querySelectorAll("*")) {
        for (const { name } of [...element.attributes]) {
            if (name.startsWith("on") || ["style", "srcset", "id", "class"].includes(name)) element.removeAttribute(name);
        }
    }
    for (const media of body.querySelectorAll("img, video, source")) {
        const url = resolveUrl(media.getAttribute("src"), repo, "image");
        // GitHub masque l'adresse d'origine derrière son proxy
        const origin = media.getAttribute("data-canonical-src") ?? url;
        if (!url || origin.includes("hits.sh")) media.removeAttribute("src");
        else media.setAttribute("src", url);
        if (media.tagName === "IMG") {
            if (!media.hasAttribute("src")) media.remove();
            else media.setAttribute("loading", "lazy");
        }
    }
    for (const link of body.querySelectorAll("a[href]")) {
        const url = resolveUrl(link.getAttribute("href"), repo, "link");
        if (!url || url.startsWith("#")) {
            link.removeAttribute("href");
            continue;
        }
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
    }
    // GitHub enveloppe le rendu dans un article masqué par nos styles
    return body.querySelector("article") ?? body;
}

async function loadReadme(repo) {
    const key = `readme-${repo}`;
    let html = null;
    try {
        html = sessionStorage.getItem(key);
    } catch {
        html = null;
    }
    if (!html) {
        const response = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/readme`, {
            headers: { Accept: "application/vnd.github.html+json" },
        });
        if (!response.ok) throw new Error(`README ${response.status}`);
        html = await response.text();
        try {
            sessionStorage.setItem(key, html);
        } catch {
            // Stockage plein, le README reste affiché
        }
    }
    return cleanReadme(html, repo);
}

function openProject(repo) {
    const dialog = document.getElementById("project-dialog");
    const content = document.getElementById("dialog-readme");
    document.getElementById("dialog-title").textContent = repo.name;
    document.getElementById("dialog-link").href = repo.url;
    document.getElementById("dialog-meta").textContent = [
        repo.language, repo.license, repo.stars > 0 ? `★ ${repo.stars}` : "",
    ].filter(Boolean).join(" · ");
    document.getElementById("dialog-desc").textContent = repo.description;
    content.textContent = say("Chargement du README…", "Loading README…");
    dialog.dataset.repo = repo.name;
    dialog.showModal();
    dialog.scrollTop = 0;
    loadReadme(repo.name).then(
        (body) => { if (dialog.dataset.repo === repo.name) content.replaceChildren(...body.childNodes); },
        () => { content.textContent = say("README indisponible pour le moment, il reste lisible sur GitHub.", "README unavailable for now, you can still read it on GitHub."); },
    );
}

if (typeof document !== "undefined") {
    const dialog = document.getElementById("project-dialog");
    document.getElementById("dialog-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
}

