// How long each photo shows (ms) when no accordion item is open.
const ROTATE_EVERY = 4000;


// ---------- Progress bar ----------
// Totals come from campaign.json, which a GitHub Action refreshes from
// Zeffy every 15 minutes (see scripts/update-campaign.mjs).
// If it can't load, the numbers already in the HTML stay as they are.
const fmt = (n) => n.toLocaleString("en-US");

fetch("campaign.json", { cache: "no-store" })
  .then((res) => res.json())
  .then(({ raised, goal, donors }) => {
    document.querySelector("[data-raised]").textContent = fmt(raised);
    document.querySelector("[data-goal]").textContent = fmt(goal);
    document.querySelector("[data-donors]").textContent = fmt(donors);

    const percent = goal ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
    document.querySelector("[data-progress]").setAttribute("aria-valuenow", percent);
    document.querySelector("[data-progress-bar]").style.width = percent + "%";
  })
  .catch(() => {});


// ---------- Accordion carousels ----------
// Builds the photo stack from each <details data-image="..."> item.
// Opening an item shows its photo; with nothing open, photos rotate.
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

document.querySelectorAll(".accordion-carousel").forEach((carousel) => {
  const frame = carousel.querySelector("[data-carousel-images]");
  const items = [...carousel.querySelectorAll("details")];

  const images = items.map((item, i) => {
    const img = document.createElement("img");
    img.src = item.dataset.image;
    img.alt = item.dataset.alt || "";
    img.loading = "lazy";
    img.className =
      "absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 " +
      (i === 0 ? "opacity-100" : "opacity-0");
    frame.appendChild(img);
    return img;
  });

  let current = 0;
  const show = (index) => {
    images[current].classList.replace("opacity-100", "opacity-0");
    images[index].classList.replace("opacity-0", "opacity-100");
    current = index;
  };

  // Auto-rotate only while every item is closed.
  setInterval(() => {
    if (reduceMotion || items.some((item) => item.open)) return;
    show((current + 1) % images.length);
  }, ROTATE_EVERY);

  items.forEach((item, i) => {
    item.addEventListener("toggle", () => {
      if (item.open) show(i);
    });
  });
});
