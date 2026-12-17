const OWNER = "nullmess";
const IMAGE_HOSTS = ["raw.githubusercontent.com", "github.com", "user-images.githubusercontent.com"];
const ONE_DAY = 24 * 60 * 60 * 1000;

const dialog = document.getElementById("project-dialog");
const dialogReadme = document.getElementById("dialog-readme");

// Transforme un lien relatif du README en adresse absolue, null si elle est douteuse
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

// Choisit l'image du README qui illustre le mieux la carte
function pickPreview(readme, repo) {
    const images = [...readme.matchAll(/<img[^>]*?src="([^"]+)"|!\[[^\]]*\]\(([^)\s]+)/g)]
        .map((match) => resolveUrl(match[1] ?? match[2], repo, "image"))
        .filter((url) => url && IMAGE_HOSTS.includes(new URL(url).hostname) && !/badge|\.svg($|\?)/i.test(url));

    const screenshots = images.filter((url) => !/icon|logo|branding/i.test(url));
    const gif = screenshots.find((url) => /\.gif($|\?)/i.test(url));
    return gif ?? screenshots[0] ?? images[0] ?? null;
}

// Le README brut ne consomme pas le quota de l'API
async function loadPreview(repo) {
    const key = `thumb2-${repo}`;
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Date.now() - saved.savedAt < ONE_DAY) return saved.url;
    } catch {
        // Pas de cache valide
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
            const forbidden = ["style", "srcset", "id", "class"].includes(name);
            if (forbidden || name.startsWith("on")) element.removeAttribute(name);
        }
    }

    for (const media of body.querySelectorAll("img, video, source")) {
        const url = resolveUrl(media.getAttribute("src"), repo, "image");
        // GitHub masque l'adresse d'origine derrière son proxy
        const origin = media.getAttribute("data-canonical-src") ?? url;

        if (!url || origin.includes("hits.sh")) media.removeAttribute("src");
        else media.setAttribute("src", url);

        if (media.tagName !== "IMG") continue;
        if (media.hasAttribute("src")) media.setAttribute("loading", "lazy");
        else media.remove();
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
        // Stockage indisponible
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
            // Stockage plein
        }
    }
    return cleanReadme(html, repo);
}

function openProject(repo) {
    const stars = repo.stars > 0 ? `★ ${repo.stars}` : "";

    document.getElementById("dialog-title").textContent = repo.name;
    document.getElementById("dialog-link").href = repo.url;
    document.getElementById("dialog-meta").textContent = [repo.language, repo.license, stars].filter(Boolean).join(" · ");
    document.getElementById("dialog-desc").textContent = repo.description;
    dialogReadme.textContent = "Loading README…";

    dialog.dataset.repo = repo.name;
    dialog.showModal();
    dialog.scrollTop = 0;

    loadReadme(repo.name).then(
        (body) => {
            // Ignore une réponse tardive si un autre projet est ouvert
            if (dialog.dataset.repo === repo.name) dialogReadme.replaceChildren(...body.childNodes);
        },
        () => {
            dialogReadme.textContent = "README unavailable for now, you can still read it on GitHub.";
        },
    );
}

document.getElementById("dialog-close").addEventListener("click", () => dialog.close());

// Un clic sur le fond ferme la fenêtre
dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
});
