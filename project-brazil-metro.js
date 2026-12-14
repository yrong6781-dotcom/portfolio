"use strict";

const casePage = document.body;
const caseHeader = document.querySelector(".case-header");
const caseMain = document.querySelector(".case-main");
const menu = document.querySelector(".case-menu");
const chapters = document.querySelector(".case-chapters");
const layoutSwitch = document.querySelector(".case-layout");
const chapterLinks = Array.from(chapters.querySelectorAll("[data-chapter]"));
const sections = chapterLinks.map((link) => document.getElementById(link.hash.slice(1)));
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
  // Tall phases start when visible, with a minimum gap if several fit in the viewport.
  const tickets = document.querySelector("#tickets");
  const ticketSequence = [
    { name: "ticket-comment" },
    { name: "ticket-success", after: "ticket-comment", gap: 1300 },
    { name: "ticket-failure", after: "ticket-success", gap: 1870 },
  ];
  const ticketStartTimes = new Map();

  const cueObserver = new IntersectionObserver((entries, observer) => {
    const visibleTicketPhases = new Set();

    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      const target = entry.target;
      const flow = target.dataset.flowTrigger;
      if (flow && tickets.contains(target)) {
        visibleTicketPhases.add(flow);
      } else if (flow) {
        target.closest(".case-section").classList.add("case-flow-" + flow + "-in");
      } else {
        target.classList.add("is-cue-visible");
      }
      observer.unobserve(target);
    }

    const now = performance.now();
    for (const phase of ticketSequence) {
      if (!visibleTicketPhases.has(phase.name)) continue;

      const previousStart = ticketStartTimes.get(phase.after);
      const delay = previousStart === undefined ? 0 : Math.max(0, previousStart + phase.gap - now);
      ticketStartTimes.set(phase.name, now + delay);
      const reveal = () => tickets.classList.add("case-flow-" + phase.name + "-in");
      if (delay) setTimeout(reveal, delay);
      else reveal();
    }
  }, { rootMargin: "0px 0px -12% 0px" });

  for (const cue of caseMain.querySelectorAll(".case-reading .case-cue, [data-scroll-cue], [data-flow-trigger]")) {
    cueObserver.observe(cue);
  }
}
