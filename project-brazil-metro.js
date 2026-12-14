"use strict";

const casePage = document.body;
const caseHeader = document.querySelector(".case-header");
const caseMain = document.querySelector(".case-main");
const menu = document.querySelector(".case-menu");
const chapters = document.querySelector(".case-chapters");
const layoutSwitch = document.querySelector(".case-layout");
const chapterLinks = Array.from(chapters.querySelectorAll("[data-chapter]"));
const sections = chapterLinks.map((link) => document.getElementById(link.hash.slice(1)));
const lightbox = document.querySelector(".case-lightbox");
const lightboxImage = lightbox.querySelector("img");
const lightboxCaption = lightbox.querySelector("figcaption");
const closeLightbox = lightbox.querySelector("[data-close]");
const previousFigure = lightbox.querySelector("[data-previous]");
const nextFigure = lightbox.querySelector("[data-next]");

casePage.classList.add("case-ready");
layoutSwitch.hidden = false;
menu.hidden = false;

function setMenuOpen(open) {
  menu.setAttribute("aria-expanded", String(open));
}

menu.addEventListener("click", () => setMenuOpen(menu.getAttribute("aria-expanded") === "false"));

chapters.addEventListener("click", (event) => {
  const link = event.target.closest("[data-chapter]");
  if (!link) return;
  setMenuOpen(false);
  menu.focus({ preventScroll: true });
});

document.addEventListener("click", (event) => {
  if (!caseHeader.contains(event.target)) setMenuOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
    menu.focus();
  }
});

let scrollFrame = 0;
let activeChapter = -1;

function updateReadingPosition() {
  scrollFrame = 0;
  const headerHeight = caseHeader.offsetHeight;
  const marker = Math.max(headerHeight + 36, window.innerHeight * 0.24);
  let nextChapter = 0;
  for (const [index, section] of sections.entries()) {
    if (section.getBoundingClientRect().top > marker) break;
    nextChapter = index;
  }
  if (activeChapter !== nextChapter) {
    if (activeChapter >= 0) chapterLinks[activeChapter].removeAttribute("aria-current");
    chapterLinks[nextChapter].setAttribute("aria-current", "location");
    activeChapter = nextChapter;
  }
  const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  caseHeader.style.setProperty("--case-progress", Math.min(1, Math.max(0, window.scrollY / maxScroll)));
}

function queueReadingPosition() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateReadingPosition);
}

window.addEventListener("scroll", queueReadingPosition, { passive: true });
window.addEventListener("resize", queueReadingPosition);
if ("ResizeObserver" in window) new ResizeObserver(queueReadingPosition).observe(caseMain);
updateReadingPosition();

layoutSwitch.addEventListener("click", () => {
  const currentSection = sections[activeChapter];
  const artMode = casePage.classList.toggle("case-show-art");
  layoutSwitch.setAttribute("aria-pressed", String(artMode));
  layoutSwitch.textContent = artMode ? "切换易读版" : "查看原版排版";
  currentSection.scrollIntoView({ behavior: "instant", block: "start" });
  queueReadingPosition();
});

// Match the other cases' cover zoom on browsers without a shared transition.
if ("onpagereveal" in window) {
  window.addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) {
      document.documentElement.classList.add("enter-zoom");
      return;
    }
    event.viewTransition.ready.catch(() => {});
    event.viewTransition.finished.catch(() => {});
  }, { once: true });
} else {
  document.documentElement.classList.add("enter-zoom");
}

let gallery = [];
let figureIndex = 0;
let opener = null;

function showFigure(index) {
  figureIndex = (index + gallery.length) % gallery.length;
  const { figure, caption } = gallery[figureIndex].dataset;
  lightboxImage.src = figure;
  lightboxImage.alt = caption;
  lightboxCaption.textContent = caption + " · " + (figureIndex + 1) + " / " + gallery.length;
  previousFigure.hidden = nextFigure.hidden = gallery.length < 2;
}

caseMain.addEventListener("click", (event) => {
  const figure = event.target.closest("[data-figure]");
  if (!figure) return;
  const layout = figure.closest(".case-stage, .case-reading");
  gallery = Array.from(layout.querySelectorAll("[data-figure]"));
  opener = figure;
  showFigure(gallery.indexOf(figure));
  lightbox.showModal();
  closeLightbox.focus();
});

previousFigure.addEventListener("click", () => showFigure(figureIndex - 1));
nextFigure.addEventListener("click", () => showFigure(figureIndex + 1));
closeLightbox.addEventListener("click", () => lightbox.close());

lightbox.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    showFigure(figureIndex - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    showFigure(figureIndex + 1);
  }
});

lightbox.addEventListener("click", (event) => {
  if (event.target !== lightbox) return;
  const bounds = lightbox.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) lightbox.close();
});

lightbox.addEventListener("close", () => {
  lightboxImage.removeAttribute("src");
  opener?.focus({ preventScroll: true });
});

const painSection = document.querySelector(".case-section--pain-points");
const folders = Array.from(painSection.querySelectorAll(".case-folder"));
const painHighlights = painSection.querySelectorAll("[data-pain-drop], [data-pain-question]");
const motionPreference = window.matchMedia("(prefers-reduced-motion: no-preference)");

if (motionPreference.matches && "IntersectionObserver" in window) {
  painSection.classList.add("case-pain-motion");
  for (const folder of folders) folder.setAttribute("aria-expanded", "false");

  const painSequence = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (entry.target.matches(".case-folder")) {
        entry.target.click();
      } else if (entry.target.dataset.painDrop) {
        if (!painSection.classList.contains("case-pain-open")) openPainPoints();
        painSection.classList.add("case-pain-drop--" + entry.target.dataset.painDrop);
      } else {
        painSection.classList.add("case-pain-question-in");
      }
    }
  }, { rootMargin: "0px 0px -14% 0px" });

  function openPainPoints() {
    painSection.classList.add("case-pain-open");
    for (const folder of folders) {
      folder.setAttribute("aria-expanded", "true");
      painSequence.unobserve(folder);
    }
  }

  for (const folder of folders) {
    folder.addEventListener("click", openPainPoints, { once: true });
    painSequence.observe(folder);
  }
  for (const highlight of painHighlights) painSequence.observe(highlight);
  for (const arrow of painSection.querySelectorAll('a[href="#strategy"]')) {
    arrow.addEventListener("click", () => painSection.classList.add("case-pain-question-in"), { once: true });
  }
}

if (motionPreference.matches && "IntersectionObserver" in window) {
  // Reflowed groups and the route bubble animate when the reader reaches them.
  const cueObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-cue-visible");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -12% 0px" });

  for (const cue of caseMain.querySelectorAll(".case-reading .case-cue, [data-scroll-cue]")) {
    cueObserver.observe(cue);
  }
}
