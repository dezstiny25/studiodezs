let projects = window.StudioDezsSiteData.readProjects();

const imageUrl = (path, size = "full") => {
  if (typeof path !== "string" || !path) return "";
  if (
    !path.startsWith("assets/images/") &&
    !path.startsWith("assets/graphics/") &&
    !path.startsWith("assets/optimized/")
  ) {
    if (path.startsWith("data:image/")) return path;
    try {
      const url = new URL(path, window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  const optimizedPath = path
    .replace(/^assets\/images\//, "assets/optimized/")
    .replace(/^assets\/graphics\//, "assets/optimized/graphics/")
    .replace(/\.jpe?g$/i, size === "thumbnail" ? "-thumb.webp" : ".webp");
  return encodeURI(optimizedPath);
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function getYouTubeEmbedUrl(value) {
  if (!value) return "";
  let videoId = value.trim();
  try {
    const url = new URL(videoId);
    const segments = url.pathname.split("/").filter(Boolean);
    if (url.hostname === "youtu.be") videoId = segments[0] || "";
    else if (
      url.hostname.endsWith("youtube.com") ||
      url.hostname.endsWith("youtube-nocookie.com")
    ) {
      videoId =
        url.searchParams.get("v") || segments[segments.length - 1] || "";
      if (
        ["watch", "shorts", "live", "embed"].includes(
          segments[segments.length - 2],
        )
      ) {
        videoId = segments[segments.length - 1] || videoId;
      }
    }
  } catch {
    // A bare YouTube video ID is also accepted.
  }
  return /^[\w-]{11}$/.test(videoId)
    ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`
    : "";
}

const grid = document.querySelector("#project-grid");
const filters = document.querySelector(".filters");
const dialog = document.querySelector("#project-dialog");
const dialogContent = document.querySelector("#dialog-content");
const header = document.querySelector(".site-header");
const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".site-nav");

function renderProjects(category = "All") {
  const visible =
    category === "All"
      ? projects
      : projects.filter((project) => project.category === category);

  grid.innerHTML = visible
    .map((project) => {
      const index = projects.indexOf(project);
      return `
      <article class="project-card" tabindex="0" role="button" aria-label="View ${escapeHtml(project.title)} project details" data-project="${index}">
        <div class="project-card__image">
          <img src="${escapeHtml(imageUrl(project.image, "thumbnail"))}" alt="${escapeHtml(project.title)} ${getProjectImageDescription(project)}" loading="lazy" decoding="async">
          ${project.featured ? '<span class="project-card__featured">Featured</span>' : ""}
          <div class="project-card__overlay" aria-hidden="true"><span>↗</span></div>
        </div>
        <div class="project-card__meta">
          <div><h3 class="project-card__title">${escapeHtml(project.title)}</h3><p class="project-card__category">${escapeHtml(project.category)}</p></div>
          ${project.date ? `<p class="project-card__date">${escapeHtml(project.date)}</p>` : ""}
        </div>
      </article>`;
    })
    .join("");
}

function updateProjectFilterCounts() {
  filters.querySelectorAll("[data-filter]").forEach((button) => {
    const category = button.dataset.filter;
    const count = category === "All"
      ? projects.length
      : projects.filter((project) => project.category === category).length;
    const countLabel = button.querySelector("span");
    if (countLabel) countLabel.textContent = String(count);
  });
}

function getProjectImageDescription(project) {
  if (project.youtubeUrl) return "video thumbnail";
  if (project.category === "Graphic Design" || project.category === "Branding") {
    return "graphic design artwork";
  }
  return "portfolio photograph";
}

function openProject(index) {
  const project = projects[index];
  if (!project) return;
  const youtubeEmbedUrl = getYouTubeEmbedUrl(project.youtubeUrl);
  const youtubeVideoId = youtubeEmbedUrl
    ? new URL(youtubeEmbedUrl).pathname.split("/").pop()
    : "";
  const details = [project.client, project.date, project.credits].filter(
    Boolean,
  );
  dialogContent.innerHTML = `
    <img class="dialog-cover" src="${escapeHtml(imageUrl(project.image))}" alt="${escapeHtml(project.title)} ${getProjectImageDescription(project)}">
    <div class="dialog-body">
      <p class="eyebrow">${escapeHtml(project.category)}${project.date ? `<span>—</span>${escapeHtml(project.date)}` : ""}</p>
      <h2 id="dialog-title">${escapeHtml(project.title)}</h2>
      <p class="dialog-description">${escapeHtml(project.description)}</p>
      ${details.length ? `<div class="dialog-details">${details.map((detail) => `<span>${escapeHtml(detail)}</span>`).join("")}</div>` : ""}
      ${project.youtubeUrl && !youtubeEmbedUrl ? `<p class="dialog-video-error" role="status">This project's YouTube link is invalid. Add a YouTube video URL or 11-character video ID.</p>` : ""}
      ${youtubeEmbedUrl ? `<div class="dialog-video"><iframe src="${escapeHtml(youtubeEmbedUrl)}" title="${escapeHtml(project.title)} video" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>` : ""}
      ${youtubeEmbedUrl ? `<a class="text-link dialog-watch-link" href="https://www.youtube.com/watch?v=${youtubeVideoId}" target="_blank" rel="noopener noreferrer">Watch on YouTube <span aria-hidden="true">↗</span></a>` : ""}
      ${project.images.length ? `<div class="dialog-gallery">${project.images.map((image, imageIndex) => `<img src="${escapeHtml(imageUrl(image))}" alt="${escapeHtml(project.title)} gallery image ${imageIndex + 1}" loading="lazy" decoding="async">`).join("")}</div>` : ""}
    </div>`;
  dialog.showModal();
  document.body.classList.add("dialog-open");
  dialog.querySelector(".dialog-close").focus();
}

renderProjects();
updateProjectFilterCounts();
document.querySelector("#year").textContent = new Date().getFullYear();

filters.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  filters.querySelectorAll(".filter").forEach((filter) => {
    const active = filter === button;
    filter.classList.toggle("is-active", active);
    filter.setAttribute("aria-pressed", String(active));
  });
  renderProjects(button.dataset.filter);
});

grid.addEventListener("click", (event) => {
  const card = event.target.closest("[data-project]");
  if (card) openProject(Number(card.dataset.project));
});

grid.addEventListener("keydown", (event) => {
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target.matches("[data-project]")
  ) {
    event.preventDefault();
    openProject(Number(event.target.dataset.project));
  }
});

dialog
  .querySelector(".dialog-close")
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () =>
  document.body.classList.remove("dialog-open"),
);

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  nav.classList.toggle("is-open", !isOpen);
});
nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    menuToggle.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  }
});

const updateHeader = () =>
  header.classList.toggle("is-scrolled", window.scrollY > 24);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

const revealObserver =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 },
      )
    : null;
document.querySelectorAll(".reveal").forEach((element) => {
  if (revealObserver) revealObserver.observe(element);
  else element.classList.add("is-visible");
});

function applyStudioContacts() {
  const contacts = StudioDezsSiteData.readContacts();
  const email = contacts.email.trim();
  const phone = contacts.phone.trim();
  const facebook = contacts.facebook.trim();
  const emailLinks = [
    document.querySelector("#studio-email-link"),
    document.querySelector("#footer-email-link"),
  ];
  emailLinks.forEach((link) => {
    if (!link || !email) return;
    link.href = `mailto:${email}`;
    if (link.id === "studio-email-link") link.firstChild.textContent = email;
  });
  const phoneLink = document.querySelector("#studio-phone-link");
  if (phoneLink && phone) {
    phoneLink.href = `tel:${phone.replace(/[^\d+]/g, "")}`;
    phoneLink.textContent = phone;
  }
  [document.querySelector("#studio-facebook-link"), document.querySelector("#footer-facebook-link")].forEach((link) => {
    if (!link || !facebook) return;
    try {
      const url = new URL(facebook);
      if (url.protocol === "https:" || url.protocol === "http:") link.href = url.href;
    } catch {
      console.error("Studio Facebook URL is invalid.");
    }
  });
}

applyStudioContacts();

async function loadPublishedSiteContent() {
  const config = StudioDezsBackend.getConfig();
  if (!config.url || !config.anonKey) return;
  try {
    const content = await StudioDezsBackend.invoke("site-admin", { action: "public-read" });
    if (Array.isArray(content.projects)) {
      StudioDezsSiteData.saveProjects(content.projects);
      projects = StudioDezsSiteData.readProjects();
      renderProjects();
      updateProjectFilterCounts();
    }
    if (content.contacts && typeof content.contacts === "object") {
      StudioDezsSiteData.saveContacts(content.contacts);
      applyStudioContacts();
    }
  } catch (error) {
    console.error("Could not load published Studio Dezs content:", error);
  }
}

loadPublishedSiteContent();

document.querySelector("#inquiry-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = document.querySelector("#form-status");
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form).entries());
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  const config = StudioDezsBackend.getConfig();
  if (config.url && config.anonKey) {
    try {
      await StudioDezsBackend.invoke("site-admin", { action: "submit-inquiry", ...data });
      status.textContent = "Thank you — your inquiry was sent to Studio Dezs.";
      status.setAttribute("data-state", "notice");
      form.reset();
    } catch (error) {
      status.textContent = `Your inquiry could not be sent: ${error.message}`;
      status.setAttribute("data-state", "error");
    } finally {
      submitButton.disabled = false;
    }
    return;
  }

  const inquiry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    ...data,
    status: "new",
    createdAt: new Date().toISOString(),
  };
  let savedLocally = false;
  try {
    const inquiries = StudioDezsSiteData.readInquiries();
    StudioDezsSiteData.saveInquiries([inquiry, ...inquiries]);
    savedLocally = true;
  } catch (error) {
    console.error("Could not save this inquiry in the browser:", error);
  }
  const contacts = StudioDezsSiteData.readContacts();
  const subject = `Website inquiry — ${inquiry.name}`;
  const body = [
    `Name: ${inquiry.name}`,
    `Email: ${inquiry.email}`,
    `Phone: ${inquiry.phone || "Not provided"}`,
    `Company: ${inquiry.company || "Not provided"}`,
    `Service: ${inquiry.service}`,
    `Event date: ${inquiry.date || "Not provided"}`,
    `Location: ${inquiry.location || "Not provided"}`,
    `Budget: ${inquiry.budget || "Not provided"}`,
    "",
    inquiry.message,
  ].join("\n");
  status.textContent = savedLocally
    ? "Your email app will open with this inquiry. Please send it there. The dashboard copy is stored in this browser only."
    : "The dashboard copy could not be saved, but your email app will open so you can still send the inquiry.";
  status.setAttribute("data-state", savedLocally ? "notice" : "error");
  window.location.href = `mailto:${encodeURIComponent(contacts.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  submitButton.disabled = false;
});
