(() => {
  "use strict";

  const root = document.getElementById("wedding-site");
  if (!root) return;

  // ===== Smooth invitation opening =====
  const openButton = document.getElementById("openInvitation");
  const invitationSection = document.getElementById("invitation");

  openButton?.addEventListener("click", () => {
    invitationSection?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ===== Wedding countdown =====
  // Change this date/time for the real wedding.
  // Timezone below is India Standard Time (+05:30).
  const weddingDate = new Date("2026-12-20T18:00:00+05:30").getTime();

  const days = document.getElementById("days");
  const hours = document.getElementById("hours");
  const minutes = document.getElementById("minutes");
  const seconds = document.getElementById("seconds");

  function updateCountdown() {
    const difference = Math.max(0, weddingDate - Date.now());

    const d = Math.floor(difference / 86400000);
    const h = Math.floor((difference % 86400000) / 3600000);
    const m = Math.floor((difference % 3600000) / 60000);
    const s = Math.floor((difference % 60000) / 1000);

    if (days) days.textContent = d;
    if (hours) hours.textContent = String(h).padStart(2, "0");
    if (minutes) minutes.textContent = String(m).padStart(2, "0");
    if (seconds) seconds.textContent = String(s).padStart(2, "0");
  }

  updateCountdown();
  const countdownTimer = setInterval(updateCountdown, 1000);

  // ===== Scroll reveal =====
  const revealElements = root.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("show");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    revealElements.forEach((element) => observer.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add("show"));
  }

  // ===== Magical RSVP =====
  const rsvpCard = document.getElementById("rsvpCard");
  const comingButton = document.getElementById("comingButton");
  const effects = document.getElementById("effects");

  const reducedMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  function createMagicalBurst() {
    if (reducedMotion || !effects) return;

    // Golden magical sparkles.
    for (let i = 0; i < 34; i++) {
      const spark = document.createElement("i");
      spark.className = "spark";

      spark.style.left = `${44 + Math.random() * 12}%`;
      spark.style.top = `${40 + Math.random() * 22}%`;
      spark.style.setProperty("--sx", `${(Math.random() - 0.5) * 340}px`);
      spark.style.setProperty("--sy", `${(Math.random() - 0.6) * 280}px`);
      spark.style.animationDelay = `${Math.random() * 0.25}s`;

      effects.appendChild(spark);
    }

    // Party-popper style confetti.
    const confettiColors = ["#d9b76b", "#fff0bd", "#a65472", "#c88d43"];

    for (let i = 0; i < 48; i++) {
      const piece = document.createElement("i");
      piece.className = "confetti";

      piece.style.left = "50%";
      piece.style.top = "50%";
      piece.style.background = confettiColors[i % confettiColors.length];
      piece.style.setProperty("--tx", `${(Math.random() - 0.5) * 560}px`);
      piece.style.setProperty("--ty", `${(Math.random() - 0.72) * 450}px`);
      piece.style.setProperty("--rot", `${(Math.random() - 0.5) * 900}deg`);
      piece.style.animationDelay = `${Math.random() * 0.15}s`;

      effects.appendChild(piece);
    }

    window.setTimeout(() => {
      effects.innerHTML = "";
    }, 2400);
  }

  comingButton?.addEventListener("click", () => {
    if (!rsvpCard || rsvpCard.classList.contains("confirmed")) return;

    rsvpCard.classList.add("confirmed");
    createMagicalBurst();
    comingButton.setAttribute("aria-pressed", "true");
  });

  // Stop the interval when the page is being left.
  window.addEventListener("pagehide", () => clearInterval(countdownTimer));
})();
