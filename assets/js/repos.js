"use strict";

const API_URL = "https://api.github.com/users/nullmess/repos?per_page=100";
const CACHE_KEY = "repos-v2";
const CACHE_TTL = 86400000;
const HIDDEN = ["nullmess", "nullmess.github.io"];

function isHttps(value) {
    return typeof value === "string" && value.startsWith("https://");
}

function selectRepos(items) {
    return items
        .filter((r) => !r.fork && !HIDDEN.includes(r.name.toLowerCase()) && isHttps(r.html_url))
        .map((r) => ({
            name: r.name,
            description: (r.description ?? "").replace(/^[\p{Extended_Pictographic}️\s]+/u, ""),
            language: r.language ?? "",
            url: r.html_url,
            stars: r.stargazers_count ?? 0,
            license: r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : "",
            pushedAt: r.pushed_at ?? "",
        }))
        .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
}

function nextPage(linkHeader) {
    return linkHeader?.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
}

function readCache(storage) {
    try {
        const { savedAt, repos } = JSON.parse(storage.getItem(CACHE_KEY));
        const valid = Number.isFinite(savedAt) && Array.isArray(repos) &&
            repos.every((r) => typeof r?.name === "string" && isHttps(r.url));
        return valid ? { savedAt, repos } : null;
    } catch {
        return null;
    }
}

async function fetchRepos(fetchFn) {
    const items = [];
    let url = API_URL;
    while (url) {
        const response = await fetchFn(url);
        if (!response.ok) throw new Error(`API GitHub ${response.status}`);
        items.push(...(await response.json()));
        url = nextPage(response.headers.get("link"));
        if (url && !url.startsWith("https://api.github.com/")) url = null;
    }
    return selectRepos(items);
}

async function loadRepos({ fetchFn, storage, now, fallback, render }) {
    const cache = readCache(storage);
    if (cache) {
        render(cache.repos);
        if (now - cache.savedAt < CACHE_TTL) return;
    }
    try {
        const repos = await fetchRepos(fetchFn);
        render(repos);
        try {
            storage.setItem(CACHE_KEY, JSON.stringify({ savedAt: now, repos }));
        } catch {
            // Stockage indisponible, la liste reste affichée
        }
    } catch {
        if (!cache) render(await fallback());
    }
}

function repoCard(repo) {
    const card = document.createElement("a");
    card.className = "card";
    card.href = repo.url;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.appendChild(thumbnail(repo));
    const facts = [repo.language, repo.license].filter(Boolean).join(" · ");
    for (const [tag, text, className] of [["h3", repo.name], ["p", repo.description], ["span", facts, "tag"]]) {
        if (!text) continue;
        const element = document.createElement(tag);
        element.textContent = text;
        if (className) element.className = className;
        card.appendChild(element);
    }
    card.addEventListener("click", (event) => {
        // Ctrl ou molette ouvrent toujours GitHub
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        openProject(repo);
    });
    return card;
}

// L'image n'est chargée que lorsque la carte devient visible
function thumbnail(repo) {
    const box = document.createElement("div");
    box.className = "thumb";
    box.textContent = repo.name.slice(0, 1);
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
        if (/\.gif($|\?)/i.test(url)) freeze(box, image);
    });
    observer.observe(box);
    return box;
}

// Un GIF ne se met pas en pause, sa première image le recouvre au repos
function freeze(box, image) {
    image.addEventListener("load", () => {
        const still = document.createElement("canvas");
        still.width = image.naturalWidth;
        still.height = image.naturalHeight;
        still.className = image.className;
        still.getContext("2d").drawImage(image, 0, 0);
        box.appendChild(still);
    }, { once: true });
}

async function readJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Lecture impossible ${path}`);
    return response.json();
}

async function initRepos() {
    const status = document.getElementById("repo-status");
    let storage = null;
    try {
        storage = window.localStorage;
    } catch {
        storage = null;
    }
    const featured = await readJson("assets/json/featured.json").catch(() => []);
    const render = (repos) => {
        const picked = featured.map((name) => repos.find((r) => r.name === name)).filter(Boolean);
        document.getElementById("featured-list").replaceChildren(...picked.map(repoCard));
        document.getElementById("repo-list").replaceChildren(...repos.filter((r) => !featured.includes(r.name)).map(repoCard));
        status.textContent = `${repos.length} ${say("dépôts publics", "public repositories")}`;
    };
    try {
        await loadRepos({
            fetchFn: (url) => fetch(url),
            storage,
            now: Date.now(),
            fallback: () => readJson("assets/json/fallback.json"),
            render,
        });
    } catch {
        status.textContent = say("Liste indisponible, consultez github.com/nullmess", "List unavailable, see github.com/nullmess");
    }
}

if (typeof document !== "undefined") initRepos();

