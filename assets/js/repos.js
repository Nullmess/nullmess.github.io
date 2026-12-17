const API_URL = `https://api.github.com/users/${OWNER}/repos?per_page=100`;
const CACHE_KEY = "repos-v2";
const CACHE_TTL = 24 * 60 * 60 * 1000;
const HIDDEN_REPOS = ["nullmess", "nullmess.github.io"];

const repoStatus = document.getElementById("repo-status");
let featured = [];

function isHttps(value) {
    return typeof value === "string" && value.startsWith("https://");
}

// Garde les dépôts utiles et ne conserve que les champs affichés
function selectRepos(items) {
    return items
        .filter((item) => !item.fork && !HIDDEN_REPOS.includes(item.name.toLowerCase()) && isHttps(item.html_url))
        .map((item) => ({
            name: item.name,
            description: (item.description ?? "").replace(/^[\p{Extended_Pictographic}️\s]+/u, ""),
            language: item.language ?? "",
            url: item.html_url,
            stars: item.stargazers_count ?? 0,
            license: item.license?.spdx_id && item.license.spdx_id !== "NOASSERTION" ? item.license.spdx_id : "",
            pushedAt: item.pushed_at ?? "",
        }))
        .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
}

function nextPageUrl(linkHeader) {
    return linkHeader?.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
}

async function fetchRepos() {
    const items = [];
    let url = API_URL;

    while (url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`GitHub API ${response.status}`);
        items.push(...await response.json());

        url = nextPageUrl(response.headers.get("link"));
        if (url && !url.startsWith("https://api.github.com/")) url = null;
    }
    return selectRepos(items);
}

function readCache() {
    try {
        const { savedAt, repos } = JSON.parse(localStorage.getItem(CACHE_KEY));
        const valid = Number.isFinite(savedAt) && Array.isArray(repos)
            && repos.every((repo) => typeof repo?.name === "string" && isHttps(repo.url));
        return valid ? { savedAt, repos } : null;
    } catch {
        return null;
    }
}

function writeCache(repos) {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), repos }));
    } catch {
        // Stockage indisponible, la liste reste affichée
    }
}

async function readJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Cannot read ${path}`);
    return response.json();
}

function addText(card, tag, text, className) {
    if (!text) return;
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    card.appendChild(element);
}

// L'image n'est chargée que lorsque la carte devient visible
function createThumbnail(repo) {
    const box = document.createElement("div");
    box.className = "thumb";
    box.textContent = repo.name[0];

    const observer = new IntersectionObserver(async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();

        const url = await loadPreview(repo.name).catch(() => null);
        if (!url) return;

        const image = document.createElement("img");
        image.src = url;
        image.alt = "";
        if (/icon|logo|branding/i.test(url)) image.className = "thumb-logo";
        box.replaceChildren(image);
        if (/\.gif($|\?)/i.test(url)) freezeGif(box, image);
    });
    observer.observe(box);
    return box;
}

// Un GIF ne se met pas en pause, sa première image le recouvre au repos
function freezeGif(box, image) {
    image.addEventListener("load", () => {
        const still = document.createElement("canvas");
        still.width = image.naturalWidth;
        still.height = image.naturalHeight;
        still.className = image.className;
        still.getContext("2d").drawImage(image, 0, 0);
        box.appendChild(still);
    }, { once: true });
}

function createCard(repo) {
    const card = document.createElement("a");
    card.className = "card";
    card.href = repo.url;
    card.target = "_blank";
    card.rel = "noopener noreferrer";

    card.appendChild(createThumbnail(repo));
    addText(card, "h3", repo.name);
    addText(card, "p", repo.description);
    addText(card, "span", [repo.language, repo.license].filter(Boolean).join(" · "), "tag");

    card.addEventListener("click", (event) => {
        // Ctrl ou Cmd ouvrent toujours GitHub
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        openProject(repo);
    });
    return card;
}

function renderRepos(repos) {
    const featuredRepos = featured.map((name) => repos.find((repo) => repo.name === name)).filter(Boolean);
    const otherRepos = repos.filter((repo) => !featured.includes(repo.name));

    document.getElementById("featured-list").replaceChildren(...featuredRepos.map(createCard));
    document.getElementById("repo-list").replaceChildren(...otherRepos.map(createCard));
    repoStatus.textContent = `${repos.length} public repositories`;
}

async function loadRepos() {
    const cache = readCache();
    if (cache) {
        renderRepos(cache.repos);
        if (Date.now() - cache.savedAt < CACHE_TTL) return;
    }

    try {
        const repos = await fetchRepos();
        renderRepos(repos);
        writeCache(repos);
    } catch {
        // Sans cache ni API, on retombe sur la liste embarquée
        if (!cache) renderRepos(await readJson("assets/json/fallback.json"));
    }
}

async function init() {
    featured = await readJson("assets/json/featured.json").catch(() => []);
    try {
        await loadRepos();
    } catch {
        repoStatus.textContent = "List unavailable, see github.com/nullmess";
    }
}

init();
