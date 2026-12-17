document.documentElement.classList.add("js");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!reducedMotion) playBoot();

// Découpe le voile autour de la fiche d'identité
function insetAround(rect, veil) {
    const top = Math.max(0, Math.round(rect.top));
    const right = Math.max(0, Math.round(veil.clientWidth - rect.right));
    const bottom = Math.max(0, Math.round(veil.clientHeight - rect.bottom));
    const left = Math.max(0, Math.round(rect.left));
    return `inset(${top}px ${right}px ${bottom}px ${left}px round 20px)`;
}

// La couleur du site se rétracte dans la fiche
async function playBoot() {
    const veil = document.createElement("div");
    veil.className = "boot";
    veil.setAttribute("aria-hidden", "true");
    document.body.appendChild(veil);

    try {
        await new Promise((resolve) => setTimeout(resolve, 120));
        const card = document.querySelector(".masthead").getBoundingClientRect();
        await veil.animate(
            [
                { clipPath: "inset(0px 0px 0px 0px round 0px)" },
                { clipPath: insetAround(card, veil) },
            ],
            { duration: 550, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" },
        ).finished;
        await veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished;
    } finally {
        veil.remove();
    }
}
