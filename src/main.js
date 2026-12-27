import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { mountDepthParallax } from "./depth-parallax.js";
import { initPlaneFlight } from "./plane-flight.js";
import "./style.css";

gsap.registerPlugin(ScrollTrigger);

/* ------------------------------- Environment ------------------------------ */

const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* --------------------------------- Lenis ---------------------------------- */

let lenis = null;

if (!reduceMotion) {
  lenis = new Lenis({
    lerp: 0.08,
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false,
    touchMultiplier: 1.4,
  });

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---------------------------------- Toast --------------------------------- */

const toast = document.querySelector(".toast");
const toastText = document.querySelector(".toast__text");
let toastTimer;

function showToast(message) {
  if (!toast || !toastText) return;
  toastText.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3800);
}

/* ------------------------------- Demo links ------------------------------- */

const demoMessages = {
  auth: "Sign-up is not part of this design rebuild.",
  discovery: "Discovery is not part of this design rebuild.",
  docs: "Developer docs are not part of this design rebuild.",
};

document.querySelectorAll("[data-demo]").forEach((el) => {
  el.addEventListener("click", (event) => {
    event.preventDefault();

    const kind = el.dataset.demo;
    const label = el.textContent.trim().replace(/\s+/g, " ");

    if (kind === "app") {
      showToast(`${el.dataset.name} is not in this design rebuild.`);
    } else if (kind === "footer") {
      showToast(`${label} is not part of this design rebuild.`);
    } else {
      showToast(demoMessages[kind] ?? "This page is a design rebuild.");
    }
  });
});

/* --------------------------- Smooth anchor links -------------------------- */

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  if (link.dataset.demo) return;

  link.addEventListener("click", (event) => {
    const hash = link.getAttribute("href");
    const top = hash === "#top";
    const target = top ? 0 : document.querySelector(hash);

    if (!top && !target) return;
    event.preventDefault();

    if (lenis) {
      lenis.scrollTo(target, { duration: 1.4 });
    } else if (top) {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    } else {
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    }
  });
});

/* ------------------------------- Hero intro ------------------------------- */

function splitTitle(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute("aria-label", words.join(" "));
  el.innerHTML = words
    .map(
      (word) =>
        `<span class="word" aria-hidden="true">${[...word].map((char) => `<span class="char">${char}</span>`).join("")}</span>`,
    )
    .join(" ");
}

const heroTitle = document.querySelector(".hero__title");
if (heroTitle) splitTitle(heroTitle);

const sparkles = gsap.utils.toArray(".sparkle");

function startAmbientMotion() {
  // Gentle twinkle for the hero sparkles.
  sparkles.forEach((el) => {
    const svg = el.querySelector("svg");
    if (!svg) return;
    gsap.to(svg, {
      opacity: gsap.utils.random(0.35, 0.68),
      scale: gsap.utils.random(0.84, 1.06),
      duration: gsap.utils.random(1.7, 3.4),
      delay: gsap.utils.random(0, 1.3),
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
  });

  // Slow float for the app icons inside the canvas.
  gsap.utils.toArray(".canvas__icon img").forEach((img, index) => {
    gsap.to(img, {
      y: index % 2 === 0 ? -5 : 5,
      rotation: index % 2 === 0 ? 1.6 : -1.6,
      duration: 2.5 + index * 0.35,
      delay: 0.15 + index * 0.16,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
  });
}

if (!reduceMotion) {
  const intro = gsap.timeline({
    defaults: { ease: "power3.out" },
    delay: 0.12,
    onComplete: startAmbientMotion,
  });

  intro
    .fromTo(".hero__bg", { scale: 1.16 }, { scale: 1, duration: 2.6, ease: "power2.out" }, 0)
    .fromTo(".header__logo", { y: -18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 }, 0.12)
    .fromTo(".header__link", { y: -14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.08 }, 0.2)
    .fromTo(".hero__subtitle", { y: 26, opacity: 0, rotation: -5 }, { y: 0, opacity: 1, rotation: 0, duration: 0.9 }, 0.22)
    .set(".hero__title", { opacity: 1 }, 0.3)
    .fromTo(
      ".hero__title .char",
      { yPercent: 120, rotation: 6, opacity: 0 },
      { yPercent: 0, rotation: 0, opacity: 1, stagger: 0.034, duration: 1.05, ease: "power4.out" },
      0.3,
    )
    .fromTo(".hero__text", { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9 }, 0.64)
    .fromTo(
      ".hero__cta",
      { y: 20, opacity: 0, scale: 0.9 },
      { y: 0, opacity: 1, scale: 1, duration: 0.8, ease: "back.out(1.7)" },
      0.78,
    )
    .fromTo(
      ".sparkle svg",
      { scale: 0, rotation: -45, opacity: 0 },
      {
        scale: 1,
        rotation: 0,
        opacity: 1,
        duration: 0.9,
        stagger: { each: 0.055, from: "random" },
        ease: "back.out(2)",
      },
      0.18,
    );
}

/* Keep the hero sparkles answering the pointer. */
if (!reduceMotion && finePointer && sparkles.length) {
  const layers = sparkles.map((el, index) => ({
    depth: 0.45 + (index % 4) * 0.22,
    x: gsap.quickTo(el, "x", { duration: 1.1, ease: "power3.out" }),
    y: gsap.quickTo(el, "y", { duration: 1.1, ease: "power3.out" }),
  }));

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const nx = event.clientX / window.innerWidth - 0.5;
    const ny = event.clientY / window.innerHeight - 0.5;

    layers.forEach(({ x, y, depth }) => {
      x(nx * 30 * depth);
      y(ny * 22 * depth);
    });
  });
}

/* ---------------------------- Scroll reveals -----------------------------
   Content is visible by default. Each reveal plays with gsap.from() only
   when the element enters the viewport, so a static render is never blank.
   ------------------------------------------------------------------------- */

function revealOnEnter(selector, vars, start = "top 88%") {
  ScrollTrigger.batch(selector, {
    start,
    onEnter: (batch) => {
      const fresh = batch.filter((el) => el.dataset.revealed !== "true");
      if (!fresh.length) return;
      fresh.forEach((el) => {
        el.dataset.revealed = "true";
      });
      gsap.from(fresh, vars);
    },
  });
}

if (!reduceMotion) {
  revealOnEnter("[data-reveal]", {
    y: 32,
    opacity: 0,
    duration: 0.85,
    ease: "power3.out",
    stagger: 0.09,
  });

  revealOnEnter(".canvas__icon", {
    y: 28,
    opacity: 0,
    scale: 0.86,
    duration: 0.8,
    ease: "back.out(1.5)",
    stagger: 0.08,
  });

  revealOnEnter(".apps__card", {
    y: 46,
    opacity: 0,
    scale: 0.94,
    duration: 0.85,
    ease: "power3.out",
    stagger: 0.06,
  });

  revealOnEnter(".teamwork__card", {
    y: 38,
    opacity: 0,
    duration: 0.85,
    ease: "power3.out",
    stagger: 0.1,
  });

  revealOnEnter(".developers__image, .vision__image", {
    y: 40,
    opacity: 0,
    duration: 1,
    ease: "power3.out",
    stagger: 0.1,
  });

  revealOnEnter(".footer__left, .footer__right", {
    y: 24,
    opacity: 0,
    duration: 0.85,
    ease: "power3.out",
    stagger: 0.1,
  });
}

/* ------------------- Image parallax with depth maps -----------------------
   Scenes render on WebGL canvases. A depth map drives a per-pixel warp so
   near and far parts of each illustration move at different speeds while
   scrolling and with the pointer. If WebGL is unavailable, the CSS / GSAP
   fallback below takes over.
   ------------------------------------------------------------------------- */

// Public files live under the deploy base (the repo path on GitHub Pages).
const asset = (file) => `${import.meta.env.BASE_URL}assets/${file}`;

const depthScenes = [
  {
    trigger: ".hero",
    target: ".hero__bg",
    image: asset("hero.webp"),
    vertical: 0.55,
    luma: 0.35,
    zoom: 1.1,
    scrollAmount: 0.24,
    pointerAmount: 0.03,
  },
  { trigger: ".data__image", target: ".data__image", image: asset("data.webp"), vertical: 1.05, luma: 0.55 },
  { trigger: ".teamwork__image", target: ".teamwork__image", image: asset("teamwork.webp"), vertical: 1.1, luma: 0.45 },
  { trigger: ".developers", target: ".developers__image", image: asset("developers.webp"), vertical: 0.65, luma: 0.8 },
  { trigger: ".vision", target: ".vision__image", image: asset("vision.webp"), vertical: 1.0, luma: 0.6 },
  {
    trigger: ".footer",
    target: ".footer__bg",
    image: asset("hero.webp"),
    vertical: 0.55,
    luma: 0.35,
    zoom: 1.1,
    scrollAmount: 0.22,
    pointerAmount: 0.03,
  },
];

async function initImageParallax() {
  if (reduceMotion) return;

  // The plane flies in from the right to its spot as the apps section enters.
  initPlaneFlight({ onTick: (update) => gsap.ticker.add(update) });

  let depthReady = false;
  try {
    depthReady = await mountDepthParallax(depthScenes);
  } catch {
    depthReady = false;
  }

  if (depthReady) {
    root.classList.add("has-depth");
    return;
  }

  /* Fallback: flat CSS parallax for browsers without WebGL. */
  gsap.utils.toArray([".hero__bg img", ".footer__bg img"]).forEach((img) => {
    gsap.to(img, {
      yPercent: 8,
      ease: "none",
      scrollTrigger: {
        trigger: img.closest(".hero, .footer"),
        start: "top top",
        end: "bottom top",
        scrub: true,
      },
    });
  });

  gsap.utils.toArray([".data__image", ".teamwork__image"]).forEach((el) => {
    gsap.fromTo(
      el,
      { backgroundPosition: "50% 42%" },
      {
        backgroundPosition: "50% 58%",
        ease: "none",
        immediateRender: false,
        scrollTrigger: {
          trigger: el,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      },
    );
  });

  const sceneTweens = [
    { trigger: ".developers", target: ".developers__image img", y: 3.5, scale: 1.09 },
    { trigger: ".vision", target: ".vision__image img", y: 3, scale: 1.08 },
  ];

  sceneTweens.forEach(({ trigger, target, y, scale }) => {
    gsap.fromTo(
      target,
      { yPercent: -y, scale },
      {
        yPercent: y,
        scale,
        ease: "none",
        immediateRender: false,
        scrollTrigger: {
          trigger,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      },
    );
  });
}

initImageParallax();

/* ------------------------- Canvas icon → navigator ------------------------ */

const navText = document.querySelector(".navigator-text");
const canvasIcons = gsap.utils.toArray(".canvas__icon");
const sleep = (ms) => new Promise((resolve) => gsap.delayedCall(ms / 1000, resolve));
let navToken = 0;
let reducedNavTimer;

async function typeCommand(text) {
  if (!navText) return;
  const token = ++navToken;

  // Erase whatever is in the bar.
  while (navText.textContent.length > 0) {
    if (token !== navToken) return;
    navText.textContent = navText.textContent.slice(0, -1);
    await sleep(16);
  }
  if (token !== navToken) return;
  await sleep(140);

  // Type the new command.
  for (const char of text) {
    if (token !== navToken) return;
    navText.textContent += char;
    await sleep(34 + Math.random() * 30);
  }
  if (token !== navToken) return;
  await sleep(1500);
  if (token !== navToken) return;

  // Return to the idle label from the design.
  while (navText.textContent.length > 0) {
    if (token !== navToken) return;
    navText.textContent = navText.textContent.slice(0, -1);
    await sleep(14);
  }
  if (token !== navToken) return;

  for (const char of "Run actions...") {
    if (token !== navToken) return;
    navText.textContent += char;
    await sleep(26);
  }
}

canvasIcons.forEach((icon) => {
  icon.addEventListener("pointerenter", (event) => {
    if (reduceMotion || event.pointerType !== "mouse") return;
    gsap.to(icon, { y: -5, scale: 1.05, duration: 0.35, ease: "power2.out" });
  });

  icon.addEventListener("pointerleave", (event) => {
    if (reduceMotion || event.pointerType !== "mouse") return;
    gsap.to(icon, { y: 0, scale: 1, duration: 0.4, ease: "power2.out" });
  });

  icon.addEventListener("click", () => {
    const command = `Open ${icon.dataset.app}...`;

    if (!reduceMotion) {
      gsap
        .timeline()
        .to(icon, { scale: 0.92, duration: 0.12, ease: "power2.in" })
        .to(icon, { scale: 1.06, duration: 0.22, ease: "back.out(2)" })
        .to(icon, { scale: 1, duration: 0.3, ease: "power2.out" });
    }

    if (reduceMotion) {
      if (!navText) return;
      navText.textContent = command;
      window.clearTimeout(reducedNavTimer);
      reducedNavTimer = window.setTimeout(() => {
        if (navText) navText.textContent = "Run actions...";
      }, 1600);
    } else {
      typeCommand(command);
    }
  });
});

/* ------------------------------- Magnetic CTAs ---------------------------- */

if (!reduceMotion && finePointer) {
  gsap.utils.toArray(".button").forEach((btn) => {
    const moveX = gsap.quickTo(btn, "x", { duration: 0.45, ease: "power3.out" });
    const moveY = gsap.quickTo(btn, "y", { duration: 0.45, ease: "power3.out" });

    btn.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      gsap.to(btn, { opacity: 0.86, scale: 1.04, duration: 0.3, ease: "power2.out" });
    });

    btn.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const rect = btn.getBoundingClientRect();
      moveX((event.clientX - (rect.left + rect.width / 2)) * 0.16);
      moveY((event.clientY - (rect.top + rect.height / 2)) * 0.28);
    });

    btn.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse") return;
      gsap.to(btn, { scale: 0.96, duration: 0.14, ease: "power2.out" });
    });

    btn.addEventListener("pointerup", (event) => {
      if (event.pointerType !== "mouse") return;
      gsap.to(btn, { scale: 1.04, duration: 0.26, ease: "back.out(2)" });
    });

    const release = () => {
      moveX(0);
      moveY(0);
      gsap.to(btn, { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out" });
    };

    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  });
}

/* ------------------------------ App cards tilt ---------------------------- */

if (!reduceMotion && finePointer) {
  gsap.utils.toArray(".apps__card").forEach((card) => {
    gsap.set(card, {
      transformPerspective: 900,
      boxShadow: "0 0px 0px 0px rgba(44, 30, 18, 0)",
    });

    const rotX = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power3.out" });
    const rotY = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power3.out" });
    const lift = gsap.quickTo(card, "y", { duration: 0.4, ease: "power3.out" });

    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      gsap.to(card, {
        boxShadow: "0 24px 40px -28px rgba(44, 30, 18, 0.38)",
        duration: 0.35,
        ease: "power2.out",
      });
    });

    card.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;

      rotX(-py * 7);
      rotY(px * 9);
      lift(-8);
    });

    const reset = () => {
      rotX(0);
      rotY(0);
      lift(0);
      gsap.to(card, {
        boxShadow: "0 0px 0px 0px rgba(44, 30, 18, 0)",
        duration: 0.4,
        ease: "power2.out",
      });
    };

    card.addEventListener("pointerleave", reset);
    card.addEventListener("pointercancel", reset);
  });
}

/* ---------------------------- Teamwork cards ------------------------------ */

if (!reduceMotion && finePointer) {
  gsap.utils.toArray(".teamwork__card").forEach((card) => {
    const icons = card.querySelectorAll(".teamwork__cardIcon");
    gsap.set(card, { boxShadow: "0 0px 0px 0px rgba(60, 40, 20, 0)" });

    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;

      gsap.to(card, {
        y: -6,
        boxShadow: "0 22px 36px -28px rgba(60, 40, 20, 0.32)",
        duration: 0.4,
        ease: "power2.out",
      });

      if (icons[0]) gsap.to(icons[0], { y: -4, rotation: -5, duration: 0.45, ease: "power2.out" });
      if (icons[1]) gsap.to(icons[1], { y: 3, x: -5, rotation: 4, duration: 0.45, ease: "power2.out" });
    });

    card.addEventListener("pointerleave", () => {
      gsap.to(card, {
        y: 0,
        boxShadow: "0 0px 0px 0px rgba(60, 40, 20, 0)",
        duration: 0.45,
        ease: "power2.out",
      });
      gsap.to(icons, { y: 0, x: 0, rotation: 0, duration: 0.45, ease: "power2.out" });
    });
  });
}

/* ------------------------------- Housekeeping ----------------------------- */

const refresh = () => ScrollTrigger.refresh();
window.addEventListener("load", refresh);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(refresh);
}

// If the user switches on reduced motion while the page is open, reload once
// so every tween and Lenis are torn down cleanly.
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
if (motionQuery.addEventListener) {
  motionQuery.addEventListener("change", () => {
    root.classList.toggle("reduce-motion", motionQuery.matches);
    window.location.reload();
  });
}
