import { animate, createTimeline } from "animejs";

/* ------------------------------- Plane flight ------------------------------
   The plane belongs to the apps section. Anime.js moves it in 3D from the
   right side of the viewport to its resting spot in the centre of the apps
   header as the section scrolls into view. A separate loop keeps it
   hovering while the page stands still.
   ------------------------------------------------------------------------- */

const FLIGHT_MS = 1000;

export function initPlaneFlight(options = {}) {
  const { onTick } = options;
  const plane = document.querySelector(".plane");
  const slot = document.querySelector(".apps__image");
  const apps = document.querySelector(".apps");
  const flightEl = plane?.querySelector(".plane__flight");
  const bobEl = plane?.querySelector(".plane__bob");

  if (!plane || !slot || !apps || !flightEl || !bobEl) return null;

  document.documentElement.classList.add("has-flight");

  // Idle hover: a slow bob and gentle roll, handled by anime.js.
  animate(bobEl, {
    translateY: [-6, 6],
    rotate: [-1.4, 1.4],
    duration: 2800,
    loop: true,
    alternate: true,
    ease: "inOutSine",
  });

  let timeline = null;
  let geometry = null;

  function build() {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const scrollY = window.scrollY;

    const slotRect = slot.getBoundingClientRect();
    const slotLeft = slotRect.left + window.scrollX;
    const slotTop = slotRect.top + scrollY;
    const slotCy = slotTop + slotRect.height / 2;

    // Resting spot: exactly the original slot.
    plane.style.left = `${slotLeft}px`;
    plane.style.top = `${slotTop}px`;

    const planeW = plane.offsetWidth || 696;
    const baseCx = slotLeft + planeW / 2;

    // Launch point: the right side of the viewport, a little lower.
    const startCx = Math.max(baseCx, viewW - planeW * 0.36);
    const startX = startCx - baseCx;
    const startY = Math.min(90, viewH * 0.1);

    timeline?.revert();
    timeline = createTimeline({ autoplay: false });

    // Start state: waiting at the right, tilted away in 3D.
    timeline.add(
      flightEl,
      {
        translateX: startX,
        translateY: startY,
        translateZ: -80,
        rotateX: 14,
        rotateY: -34,
        rotateZ: -12,
        scale: 0.9,
        duration: 0,
      },
      0,
    );

    // Fly to the centre of the apps header.
    timeline.add(
      flightEl,
      {
        translateX: 0,
        translateY: 0,
        translateZ: 0,
        rotateX: 0,
        rotateY: 0,
        rotateZ: 0,
        scale: 1,
        duration: FLIGHT_MS,
        ease: "outCubic",
      },
      0,
    );

    const appsTop = apps.getBoundingClientRect().top + scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - viewH);
    const start = Math.min(maxScroll - 1, Math.max(0, appsTop - viewH));
    const end = Math.max(start + 1, slotCy - viewH * 0.55);

    geometry = {
      start,
      end,
      total: timeline.duration || FLIGHT_MS,
      progress: -1,
    };
  }

  function update() {
    if (!timeline || !geometry) return;
    const progress = Math.min(1, Math.max(0, (window.scrollY - geometry.start) / (geometry.end - geometry.start)));
    if (Math.abs(progress - geometry.progress) < 0.00005) return;
    geometry.progress = progress;
    timeline.seek(geometry.total * progress);
  }

  build();
  update();
  if (onTick) onTick(update);

  let resizeTimer;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      build();
      update();
    }, 160);
  });

  return { update, rebuild: build };
}
