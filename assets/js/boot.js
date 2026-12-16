"use strict";

function insetFor(rect, width, height) {
    const edges = [rect.top, width - rect.right, height - rect.bottom, rect.left];
    return `inset(${edges.map((v) => `${Math.max(0, Math.round(v))}px`).join(" ")} round 20px)`;
}

function shouldBoot(reducedMotion) {
    return !reducedMotion;
}

// La couleur du site se rétracte dans la fiche
function runBoot() {
    const veil = document.createElement("div");
    veil.className = "boot";
    veil.setAttribute("aria-hidden", "true");
    document.body.appendChild(veil);

    const play = async () => {
        await new Promise((resolve) => setTimeout(resolve, 120));
        const card = document.querySelector(".masthead").getBoundingClientRect();
        await veil.animate(
            [{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: insetFor(card, veil.clientWidth, veil.clientHeight) }],
            { duration: 550, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" },
        ).finished;
        await veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished;
    };
    const remove = () => veil.remove();
    play().then(remove, remove);
}

if (typeof document !== "undefined") {
    document.documentElement.classList.add("js");
    if (shouldBoot(window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        runBoot();
    }
}

