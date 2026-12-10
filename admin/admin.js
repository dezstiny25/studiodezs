const DRAFTS_KEY = "studiodezsInvitationDrafts";
const SAMPLE_INVITATION_ID = "azibaptism-TL5BsYJGOwCbk_rWUB8p8g";
const PROJECT_CATEGORIES = [
  "Event Photography",
  "Event Videography",
  "Same Day Edit / Video Highlights",
  "Corporate Photography",
  "Graphic Design",
  "Branding",
];
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const loginScreen = document.querySelector("#login-screen");
const inviteActivationScreen = document.querySelector("#invite-activation-screen");
const dashboardShell = document.querySelector("#dashboard-shell");
const skipLink = document.querySelector(".skip-link");
const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const inviteActivationForm = document.querySelector("#invite-activation-form");
const inviteActivationStatus = document.querySelector("#invite-activation-status");
const makerStatus = document.querySelector("#maker-status");
const draftsStatus = document.querySelector("#drafts-status");
const draftList = document.querySelector("#draft-list");
const editor = document.querySelector("#invitation-form");
const sectionList = document.querySelector("#template-sections");
const preview = document.querySelector("#preview-page");
const projectForm = document.querySelector("#project-form");
const projectList = document.querySelector("#project-list");
const projectStatus = document.querySelector("#project-status");
const inquiryList = document.querySelector("#inquiry-list");
const inquiryStatus = document.querySelector("#inquiry-status");
let currentDraft;
let editingProjectId = "";
let currentUser = null;
let sharedContentEnabled = false;
let remoteInquiriesEnabled = false;

function randomHex(bytes = 24) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => value.toString(16).padStart(2, "0")).join("");
}

function createId() {
  return randomHex(6);
}

function createSection(type) {
  const section = {
    id: createId(),
    type,
    title: "",
    body: "",
    fields: [],
    customFields: [],
    images: [],
    imageUrl: "",
    allowGuestCount: true,
    allowMessage: true,
  };
  const titles = {
    hero: "You’re invited",
    text: "A note for your guests",
    details: "Event details",
    schedule: "The schedule",
    image: "A moment to remember",
    gallery: "Photo gallery",
    custom: "More to know",
    rsvp: "Kindly RSVP",
  };
  section.title = titles[type] || "Your section";
  if (type === "details") {
    section.fields = [
      { label: "Date & time", value: "Add the event date and time", valueType: "text" },
      { label: "Venue", value: "Add the venue and address", valueType: "text" },
    ];
  } else if (type === "schedule") {
    section.fields = [{ label: "Add a moment", value: "Time · Activity · Location", valueType: "text" }];
  } else if (type === "rsvp") {
    section.body = "Let us know if you can join us.";
  }
  return section;
}

function createDefaultPage() {
  return {
    version: 1,
    title: "A celebration to remember",
    eventType: "Celebration",
    eventDate: "",
    rsvpDeadline: "",
    rsvpOpen: true,
    theme: {
      background: "#f5f4f0",
      ink: "#0a3059",
      accent: "#206988",
      font: "Manrope",
      layout: "editorial",
    },
    sections: [
      createSection("hero"),
      createSection("details"),
      createSection("text"),
      createSection("rsvp"),
    ],
  };
}

function createDraft(page = createDefaultPage()) {
  const prefix = page.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return {
    slug: `${prefix || "event"}-${randomHex(8)}`,
    publicToken: randomHex(),
    clientToken: randomHex(),
    page,
    published: false,
    updatedAt: new Date().toISOString(),
  };
}

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.state = isError ? "error" : "notice";
}

async function loadSharedContent() {
  const config = StudioDezsBackend.getConfig();
  sharedContentEnabled = Boolean(config.url && config.anonKey);
  if (!sharedContentEnabled) throw new Error("Configure Supabase in Settings before opening the admin workspace.");
  const content = await StudioDezsBackend.invoke("site-admin", { action: "public-read" });
  if (Array.isArray(content.projects)) StudioDezsSiteData.saveProjects(content.projects);
  if (content.contacts && typeof content.contacts === "object") StudioDezsSiteData.saveContacts(content.contacts);
}

async function loadRemoteInquiries() {
  remoteInquiriesEnabled = sharedContentEnabled;
  if (!remoteInquiriesEnabled) return;
  const result = await StudioDezsBackend.invoke("site-admin", { action: "list-inquiries" });
  if (!Array.isArray(result.inquiries)) throw new Error("Supabase returned an invalid inquiry list.");
  StudioDezsSiteData.saveInquiries(result.inquiries.map((inquiry) => ({
    ...inquiry,
    createdAt: inquiry.created_at,
  })));
}

async function persistSiteContent(projects, contacts) {
  if (!sharedContentEnabled) throw new Error("Supabase is not connected.");
  await StudioDezsBackend.invoke("site-admin", {
    action: "save-site-content",
    projects,
    contacts,
  });
  StudioDezsSiteData.saveProjects(projects);
  StudioDezsSiteData.saveContacts(contacts);
}

async function showDashboard() {
  const check = await StudioDezsBackend.invoke("site-admin", { action: "admin-check" });
  currentUser = await StudioDezsBackend.getUser();
  if (!currentUser || currentUser.id !== check.id) throw new Error("The admin session could not be verified.");
  await loadSharedContent();
  try {
    await loadRemoteInquiries();
  } catch (error) {
    setStatus(inquiryStatus, `Could not load shared inquiries: ${error.message}`, true);
    StudioDezsSiteData.saveInquiries([]);
  }
  document.querySelector(".admin-demo-pill").textContent = "Supabase connected";
  document.querySelector(".admin-demo-banner").hidden = true;
  loginScreen.hidden = true;
  inviteActivationScreen.hidden = true;
  dashboardShell.hidden = false;
  skipLink.href = "#dashboard-main";
  renderDrafts();
  renderProjects();
  renderInquiries();
  renderProfile();
  renderContacts();
  renderRsvpControls();
  renderOverview();
  renderEditor();
}

async function signOut() {
  try {
    await StudioDezsBackend.signOut();
  } catch (error) {
    setStatus(loginStatus, `Could not sign out cleanly: ${error.message}`, true);
  }
  currentUser = null;
  dashboardShell.hidden = true;
  inviteActivationScreen.hidden = true;
  loginScreen.hidden = false;
  skipLink.href = "#login-screen";
  loginForm.reset();
  loginStatus.textContent = "";
  loginForm.elements.email.focus();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = loginForm.elements.email.value.trim();
  const password = loginForm.elements.password.value;
  const submitButton = loginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    await StudioDezsBackend.signIn(email, password);
    await showDashboard();
    loginStatus.textContent = "";
  } catch (error) {
    try {
      await StudioDezsBackend.signOut();
    } catch (signOutError) {
      console.error("Could not clear the rejected admin session:", signOutError);
    }
    setStatus(loginStatus, `Could not sign in: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
});

inviteActivationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const password = form.elements.password.value;
  const confirmation = form.elements.confirmPassword.value;
  if (password.length < 8) {
    setStatus(inviteActivationStatus, "Use at least 8 characters for your password.", true);
    return;
  }
  if (password !== confirmation) {
    setStatus(inviteActivationStatus, "The passwords do not match.", true);
    return;
  }

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  let passwordUpdated = false;
  try {
    await StudioDezsBackend.updateUser({ password });
    passwordUpdated = true;
    form.reset();
    await showDashboard();
  } catch (error) {
    const message = passwordUpdated
      ? `Your password was set, but admin access could not be verified: ${error.message}`
      : `Could not set your password: ${error.message}`;
    setStatus(inviteActivationStatus, message, true);
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector("#logout-button").addEventListener("click", () => void signOut());
document.querySelector("#mobile-logout").addEventListener("click", () => void signOut());

function activateView(viewName) {
  document.querySelectorAll("[data-view]").forEach((button) => {
    const active = button.dataset.view === viewName;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.panel !== viewName;
  });

  const activeButton = document.querySelector(`[data-view="${viewName}"]`);
  document.querySelector("#page-title").textContent =
    activeButton?.textContent.trim().replace(/^\S+\s*/, "") || "Overview";
  if (viewName === "projects") renderProjects();
  if (viewName === "inquiries") renderInquiries();
  if (viewName === "rsvps") renderRsvpControls();
  if (viewName === "settings") {
    renderProfile();
    renderContacts();
  }
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => activateView(button.dataset.view));
});

document.querySelectorAll("[data-open-view]").forEach((button) => {
  button.addEventListener("click", () => activateView(button.dataset.openView));
});

function migrateLegacyDraft(draft) {
  const page = createDefaultPage();
  page.title = draft.eventTitle || "Imported invitation draft";
  page.eventType = draft.eventType || "Celebration";
  page.eventDate = draft.eventDate || "";
  page.rsvpDeadline = draft.rsvpDeadline || "";
  const detailSection = page.sections.find((section) => section.type === "details");
  detailSection.fields = [
    { label: draft.ceremonyVenue || "Ceremony", value: [draft.ceremonyTime, draft.ceremonyAddress].filter(Boolean).join(" · "), valueType: "text" },
    { label: draft.receptionVenue || "Reception", value: [draft.receptionTime, draft.receptionAddress].filter(Boolean).join(" · "), valueType: "text" },
    { label: "Arrival note", value: draft.arrivalNote || "", valueType: "text" },
  ].filter((field) => field.value);
  const notes = [
    draft.godmothers && `Godmothers\n${draft.godmothers}`,
    draft.godfathers && `Godfathers\n${draft.godfathers}`,
    draft.dressCode && `Dress code\n${draft.dressCode}`,
    draft.giftNote && `Gift note\n${draft.giftNote}`,
    draft.healthNotes && `Health & safety\n${draft.healthNotes}`,
  ].filter(Boolean);
  page.sections.find((section) => section.type === "text").body = notes.join("\n\n");
  return {
    slug: draft.slug || createDraft(page).slug,
    publicToken: draft.publicToken || randomHex(),
    clientToken: draft.clientToken || randomHex(),
    page,
    published: Boolean(draft.published),
    updatedAt: draft.updatedAt || new Date().toISOString(),
  };
}

function normalizeDraft(draft) {
  if (!draft || typeof draft !== "object") {
    throw new Error("Saved draft data is not in the expected format.");
  }
  if (draft.page?.version !== 1 || !Array.isArray(draft.page.sections)) {
    return migrateLegacyDraft(draft);
  }
  if (typeof draft.slug !== "string" || typeof draft.page.title !== "string") {
    throw new Error("Saved draft data is not in the expected format.");
  }
  return {
    ...draft,
    publicToken: typeof draft.publicToken === "string" ? draft.publicToken : randomHex(),
    clientToken: typeof draft.clientToken === "string" ? draft.clientToken : randomHex(),
    published: Boolean(draft.published),
  };
}

function readDrafts() {
  const serializedDrafts = localStorage.getItem(DRAFTS_KEY);
  if (!serializedDrafts) return [];
  const drafts = JSON.parse(serializedDrafts);
  if (!Array.isArray(drafts)) {
    throw new Error("Saved draft data is not in the expected format.");
  }
  return drafts.map(normalizeDraft);
}

function getSiteUrl() {
  return StudioDezsBackend.getConfig().siteUrl || "https://studiodezs.com";
}

function linksForDraft(draft) {
  const base = getSiteUrl().replace(/\/+$/, "");
  const invitation = `${base}/invitations/view.html?token=${encodeURIComponent(draft.publicToken)}`;
  const client = `${base}/admin/client-rsvps.html?token=${encodeURIComponent(draft.clientToken)}`;
  return { invitation, client };
}

function renderDrafts() {
  let drafts;
  try {
    drafts = readDrafts();
  } catch (error) {
    setStatus(draftsStatus, `Could not read saved drafts: ${error.message}`, true);
    draftList.replaceChildren();
    return;
  }

  draftsStatus.textContent = drafts.length
    ? `${drafts.length} saved invitation${drafts.length === 1 ? "" : "s"} in this browser.`
    : "No local drafts yet. Create one with Template Maker.";
  draftsStatus.dataset.state = "notice";
  document.querySelector("#draft-count").textContent = String(drafts.length);
  draftList.replaceChildren();

  drafts.forEach((draft) => {
    const item = document.createElement("li");
    item.className = "admin-draft-item";
    const copy = document.createElement("div");
    copy.className = "admin-draft-item__copy";
    const title = document.createElement("h3");
    title.textContent = draft.page.title || "Untitled invitation";
    const state = document.createElement("p");
    state.textContent = draft.published ? "Published · Supabase" : "Local draft";
    copy.append(title, state);

    const actions = document.createElement("div");
    actions.className = "admin-draft-item__actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.dataset.editDraft = draft.slug;
    editButton.textContent = "Edit";
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.dataset.deleteDraft = draft.slug;
    deleteButton.textContent = "Delete";
    actions.append(editButton, deleteButton);

    if (draft.published) {
      const links = linksForDraft(draft);
      const invitationLink = document.createElement("a");
      invitationLink.href = links.invitation;
      invitationLink.target = "_blank";
      invitationLink.rel = "noopener noreferrer";
      invitationLink.textContent = "Invitation";
      const clientLink = document.createElement("a");
      clientLink.href = links.client;
      clientLink.target = "_blank";
      clientLink.rel = "noopener noreferrer";
      clientLink.textContent = "Client RSVP";
      actions.append(invitationLink, clientLink);
    }

    const rsvpOpen = StudioDezsSiteData.getRsvpOpen(
      draft.publicToken,
      draft.page.rsvpOpen !== false,
    );
    const rsvpButton = document.createElement("button");
    rsvpButton.type = "button";
    rsvpButton.dataset.rsvpDraft = draft.slug;
    rsvpButton.textContent = rsvpOpen ? "Close RSVP" : "Open RSVP";
    actions.append(rsvpButton);

    item.append(copy, actions);
    draftList.append(item);
  });
}

function updateOverviewCounts() {
  try {
    document.querySelector("#project-count").textContent =
      String(StudioDezsSiteData.readProjects().length);
    document.querySelector("#inquiry-count").textContent =
      String(StudioDezsSiteData.readInquiries().filter((item) => item.status !== "read").length);
    document.querySelector("#draft-count").textContent = String(readDrafts().length);
  } catch (error) {
    console.error("Could not update dashboard counts:", error);
  }
}

function renderOverview() {
  const name = currentUser?.user_metadata?.display_name ||
    currentUser?.email?.split("@")[0] ||
    "Admin";
  document.querySelector("#overview-admin-name").textContent = `${name}.`;
  document.querySelector("#admin-sidebar-name").textContent = name;
  document.querySelector("#admin-avatar").textContent = name.trim().slice(0, 1).toUpperCase() || "A";
  updateOverviewCounts();
}

function getProjectImageSource(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const image = value.trim();
  if (image.startsWith("data:image/")) return image;
  if (/^assets\/(images|graphics|optimized)\//.test(image)) {
    return `../${encodeURI(image)}`;
  }
  try {
    const url = new URL(image, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function renderProjects() {
  let projects;
  try {
    projects = StudioDezsSiteData.readProjects();
  } catch (error) {
    projectList.replaceChildren();
    setStatus(projectStatus, `Could not read projects: ${error.message}`, true);
    return;
  }
  projectList.replaceChildren();
  if (!projects.length) {
    const empty = document.createElement("div");
    empty.className = "admin-empty-state";
    empty.textContent = "No portfolio projects yet. Add a project using the form.";
    projectList.append(empty);
  }
  projects.forEach((project) => {
    const card = document.createElement("article");
    card.className = "admin-project-card";
    const image = document.createElement("img");
    image.src = getProjectImageSource(project.image);
    image.alt = "";
    image.loading = "lazy";
    const copy = document.createElement("div");
    copy.className = "admin-project-card__copy";
    const category = document.createElement("p");
    category.className = "admin-eyebrow";
    category.textContent = project.category || "Uncategorized";
    const title = document.createElement("h3");
    title.textContent = project.title || "Untitled project";
    const description = document.createElement("p");
    description.textContent = project.description || "";
    const metadata = document.createElement("small");
    metadata.textContent = [
      project.date,
      project.client,
      project.featured ? "Featured" : "Not featured",
    ].filter(Boolean).join(" · ");
    const actions = document.createElement("div");
    actions.className = "admin-project-card__actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.dataset.editProject = project.id;
    edit.textContent = "Edit";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.deleteProject = project.id;
    remove.textContent = "Delete";
    actions.append(edit, remove);
    copy.append(category, title, description, metadata, actions);
    card.append(image, copy);
    projectList.append(card);
  });
  updateOverviewCounts();
}

function projectImageIsAllowed(value) {
  return /^assets\/(images|graphics|optimized)\//.test(value) ||
    /^data:image\/(?:jpeg|png|webp|gif|avif);base64,/i.test(value) ||
    /^https:\/\/\S+$/i.test(value);
}

projectForm.elements.imageFile.addEventListener("change", (event) => {
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    setStatus(projectStatus, "Choose a JPEG, PNG, WebP, GIF, or AVIF image.", true);
    event.currentTarget.value = "";
    return;
  }
  if (file.size > 1024 * 1024) {
    setStatus(projectStatus, "Cover uploads must be 1 MB or smaller.", true);
    event.currentTarget.value = "";
    return;
  }
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    if (typeof reader.result !== "string") {
      setStatus(projectStatus, "Could not read the selected cover image.", true);
      return;
    }
    projectForm.elements.image.value = reader.result;
    setStatus(projectStatus, `${file.name} added as the cover image.`);
  });
  reader.addEventListener("error", () => setStatus(projectStatus, "Could not read the selected cover image.", true));
  reader.readAsDataURL(file);
});

function resetProjectForm() {
  projectForm.reset();
  projectForm.elements.id.value = "";
  projectForm.elements.featured.checked = true;
  editingProjectId = "";
  document.querySelector("#project-form-heading").textContent = "Add a project";
  document.querySelector("#cancel-project-edit").hidden = true;
}

function loadProjectIntoForm(project) {
  editingProjectId = project.id;
  projectForm.elements.id.value = project.id;
  projectForm.elements.title.value = project.title || "";
  projectForm.elements.category.value = project.category || PROJECT_CATEGORIES[0];
  projectForm.elements.date.value = project.date || "";
  projectForm.elements.description.value = project.description || "";
  projectForm.elements.image.value = project.image || "";
  projectForm.elements.images.value = (project.images || []).join("\n");
  projectForm.elements.youtubeUrl.value = project.youtubeUrl || "";
  projectForm.elements.client.value = project.client || "";
  projectForm.elements.credits.value = project.credits || "";
  projectForm.elements.featured.checked = project.featured !== false;
  document.querySelector("#project-form-heading").textContent = "Edit project";
  document.querySelector("#cancel-project-edit").hidden = false;
  projectForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!projectForm.reportValidity()) return;
  const form = projectForm.elements;
  const image = form.image.value.trim();
  const images = form.images.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
  if (!projectImageIsAllowed(image)) {
    setStatus(projectStatus, "Use a website image path, an HTTPS image URL, or a supported image data URL.", true);
    return;
  }
  if (images.some((item) => !projectImageIsAllowed(item))) {
    setStatus(projectStatus, "One or more gallery images use an unsupported URL.", true);
    return;
  }
  const submitButton = projectForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  const project = {
    id: editingProjectId || createId(),
    title: form.title.value.trim(),
    category: form.category.value,
    description: form.description.value.trim(),
    image,
    images,
    date: form.date.value.trim(),
    youtubeUrl: form.youtubeUrl.value.trim(),
    client: form.client.value.trim(),
    credits: form.credits.value.trim(),
    featured: form.featured.checked,
  };
  if (!project.title || !project.description) {
    setStatus(projectStatus, "Add a project title and description.", true);
    return;
  }
  try {
    if (project.image.startsWith("data:image/")) project.image = await uploadImage(project.image);
    for (let index = 0; index < project.images.length; index += 1) {
      if (project.images[index].startsWith("data:image/")) {
        project.images[index] = await uploadImage(project.images[index]);
      }
    }
    const projects = StudioDezsSiteData.readProjects();
    const existingIndex = projects.findIndex((item) => item.id === project.id);
    if (existingIndex < 0) projects.unshift(project);
    else projects[existingIndex] = project;
    await persistSiteContent(projects, StudioDezsSiteData.readContacts());
    resetProjectForm();
    setStatus(projectStatus, "Project saved and published to the website.");
    renderProjects();
  } catch (error) {
    setStatus(projectStatus, `Could not save this project: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector("#cancel-project-edit").addEventListener("click", resetProjectForm);

projectList.addEventListener("click", async (event) => {
  const edit = event.target.closest("[data-edit-project]");
  const remove = event.target.closest("[data-delete-project]");
  if (!edit && !remove) return;
  try {
    const projects = StudioDezsSiteData.readProjects();
    if (edit) {
      const project = projects.find((item) => item.id === edit.dataset.editProject);
      if (project) loadProjectIntoForm(project);
      else setStatus(projectStatus, "That project no longer exists.", true);
      return;
    }
    if (!window.confirm("Delete this project from the public homepage?")) return;
    const remaining = projects.filter((item) => item.id !== remove.dataset.deleteProject);
    await persistSiteContent(remaining, StudioDezsSiteData.readContacts());
    if (editingProjectId === remove.dataset.deleteProject) resetProjectForm();
    setStatus(projectStatus, "Project deleted from the public website.");
    renderProjects();
  } catch (error) {
    setStatus(projectStatus, `Could not update projects: ${error.message}`, true);
  }
});

function downloadFile(filename, contents, type) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

document.querySelector("#export-projects-button").addEventListener("click", () => {
  try {
    downloadFile(
      "studiodezs-projects.json",
      JSON.stringify(StudioDezsSiteData.readProjects(), null, 2),
      "application/json",
    );
    setStatus(projectStatus, "Project backup downloaded.");
  } catch (error) {
    setStatus(projectStatus, `Could not export projects: ${error.message}`, true);
  }
});

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function renderInquiries() {
  let inquiries;
  try {
    inquiries = StudioDezsSiteData.readInquiries();
  } catch (error) {
    inquiryList.replaceChildren();
    setStatus(inquiryStatus, `Could not read inquiries: ${error.message}`, true);
    return;
  }
  const query = document.querySelector("#inquiry-search").value.trim().toLowerCase();
  const filter = document.querySelector("#inquiry-filter").value;
  const filtered = inquiries.filter((inquiry) => {
    const text = [
      inquiry.name, inquiry.email, inquiry.phone, inquiry.company,
      inquiry.service, inquiry.message, inquiry.location,
    ].join(" ").toLowerCase();
    return (!query || text.includes(query)) &&
      (filter === "all" || (inquiry.status || "new") === filter);
  });
  inquiryList.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "admin-empty-state";
    empty.textContent = inquiries.length
      ? "No inquiries match this search."
      : "No website inquiries have been submitted yet.";
    inquiryList.append(empty);
  }
  filtered.forEach((inquiry) => {
    const card = document.createElement("article");
    card.className = "admin-inquiry-card";
    const copy = document.createElement("div");
    copy.className = "admin-inquiry-card__copy";
    const heading = document.createElement("div");
    heading.className = "admin-inquiry-card__heading";
    const title = document.createElement("h3");
    title.textContent = inquiry.name || "Unnamed inquiry";
    const state = document.createElement("span");
    state.className = `admin-inquiry-state${inquiry.status === "read" ? " is-read" : ""}`;
    state.textContent = inquiry.status === "read" ? "Read" : "New";
    heading.append(title, state);
    const email = document.createElement("a");
    email.href = `mailto:${encodeURIComponent(inquiry.email || "")}`;
    email.textContent = inquiry.email || "No email provided";
    const detail = document.createElement("p");
    detail.textContent = [
      inquiry.service,
      inquiry.date,
      inquiry.location,
      inquiry.phone,
      inquiry.company,
      inquiry.budget,
    ].filter(Boolean).join(" · ");
    const message = document.createElement("p");
    message.className = "admin-inquiry-card__message";
    message.textContent = inquiry.message || "";
    const created = document.createElement("small");
    const date = new Date(inquiry.createdAt || inquiry.created_at);
    created.textContent = Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
    copy.append(heading, email, detail, message, created);
    const actions = document.createElement("div");
    actions.className = "admin-inquiry-card__actions";
    if (inquiry.status !== "read") {
      const markRead = document.createElement("button");
      markRead.type = "button";
      markRead.dataset.readInquiry = inquiry.id;
      markRead.textContent = "Mark read";
      actions.append(markRead);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.deleteInquiry = inquiry.id;
    remove.textContent = "Delete";
    actions.append(remove);
    card.append(copy, actions);
    inquiryList.append(card);
  });
  updateOverviewCounts();
}

document.querySelector("#inquiry-search").addEventListener("input", renderInquiries);
document.querySelector("#inquiry-filter").addEventListener("change", renderInquiries);
inquiryList.addEventListener("click", async (event) => {
  const markRead = event.target.closest("[data-read-inquiry]");
  const remove = event.target.closest("[data-delete-inquiry]");
  if (!markRead && !remove) return;
  if (remove && !window.confirm("Delete this inquiry permanently?")) return;
  try {
    const inquiries = StudioDezsSiteData.readInquiries();
    const targetId = markRead ? markRead.dataset.readInquiry : remove.dataset.deleteInquiry;
    if (remoteInquiriesEnabled) {
      await StudioDezsBackend.invoke("site-admin", markRead
        ? { action: "update-inquiry", id: targetId, status: "read" }
        : { action: "delete-inquiry", id: targetId });
    }
    const updated = markRead
      ? inquiries.map((item) => item.id === targetId ? { ...item, status: "read" } : item)
      : inquiries.filter((item) => item.id !== targetId);
    StudioDezsSiteData.saveInquiries(updated);
    renderInquiries();
  } catch (error) {
    setStatus(inquiryStatus, `Could not update the inquiry: ${error.message}`, true);
  }
});

document.querySelector("#export-inquiries-button").addEventListener("click", () => {
  try {
    const inquiries = StudioDezsSiteData.readInquiries();
    const headers = ["Name", "Email", "Phone", "Company", "Service", "Event date", "Location", "Budget", "Message", "Status", "Created"];
    const rows = inquiries.map((item) => [
      item.name, item.email, item.phone, item.company, item.service,
      item.date, item.location, item.budget, item.message, item.status, item.createdAt,
    ].map(csvCell).join(","));
    downloadFile("studiodezs-inquiries.csv", [headers.map(csvCell).join(","), ...rows].join("\r\n"), "text/csv;charset=utf-8");
    setStatus(inquiryStatus, "Inquiry CSV downloaded.");
  } catch (error) {
    setStatus(inquiryStatus, `Could not export inquiries: ${error.message}`, true);
  }
});

async function renderProfile() {
  try {
    currentUser = await StudioDezsBackend.getUser();
    if (!currentUser) throw new Error("Your admin session has expired. Sign in again.");
    const form = document.querySelector("#profile-form");
    form.elements.displayName.value = currentUser.user_metadata?.display_name ||
      currentUser.email?.split("@")[0] ||
      "";
    form.elements.email.value = currentUser.email || "";
    renderOverview();
  } catch (error) {
    setStatus(document.querySelector("#profile-status"), `Could not load account details: ${error.message}`, true);
  }
}

document.querySelector("#profile-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const fields = form.elements;
  const currentPassword = fields.currentPassword.value;
  const newPassword = fields.newPassword.value;
  const confirmation = fields.confirmPassword.value;
  try {
    if (!currentUser?.email) throw new Error("Sign in again before changing your account details.");
    if (newPassword && newPassword.length < 8) {
      throw new Error("Use at least 8 characters for the new password.");
    }
    if (newPassword !== confirmation) {
      throw new Error("The new password and confirmation do not match.");
    }
    const displayName = fields.displayName.value.trim();
    const email = fields.email.value.trim();
    if (!displayName || !email) throw new Error("Display name and email are required.");
    await StudioDezsBackend.signIn(currentUser.email, currentPassword);
    const updates = { data: { display_name: displayName } };
    if (email !== currentUser.email) updates.email = email;
    if (newPassword) updates.password = newPassword;
    await StudioDezsBackend.updateUser(updates);
    currentUser = await StudioDezsBackend.getUser();
    fields.currentPassword.value = "";
    fields.newPassword.value = "";
    fields.confirmPassword.value = "";
    setStatus(
      document.querySelector("#profile-status"),
      email !== currentUser?.email
        ? "Profile and password updated. Check your current email inbox to confirm the new address."
        : "Account details updated.",
    );
    await renderProfile();
  } catch (error) {
    setStatus(document.querySelector("#profile-status"), `Could not save account details: ${error.message}`, true);
  }
});

function renderContacts() {
  try {
    const contacts = StudioDezsSiteData.readContacts();
    const form = document.querySelector("#contacts-form");
    form.elements.facebook.value = contacts.facebook;
    form.elements.email.value = contacts.email;
    form.elements.phone.value = contacts.phone;
  } catch (error) {
    setStatus(document.querySelector("#contacts-status"), `Could not load studio contacts: ${error.message}`, true);
  }
}

document.querySelector("#contacts-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  try {
    const facebook = new URL(form.elements.facebook.value.trim());
    if (!["https:", "http:"].includes(facebook.protocol)) throw new Error("Facebook must use an HTTP or HTTPS URL.");
    const contacts = {
      facebook: facebook.href,
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
    };
    await persistSiteContent(StudioDezsSiteData.readProjects(), contacts);
    setStatus(document.querySelector("#contacts-status"), "Studio contacts saved and published.");
  } catch (error) {
    setStatus(document.querySelector("#contacts-status"), `Could not save studio contacts: ${error.message}`, true);
  }
});

async function renderRsvpControls() {
  const isSampleOpen = StudioDezsSiteData.getRsvpOpen(SAMPLE_INVITATION_ID, true);
  document.querySelectorAll(`[data-rsvp-control="${SAMPLE_INVITATION_ID}"]`).forEach((button) => {
    button.textContent = isSampleOpen ? "Close RSVP" : "Open RSVP";
    button.dataset.rsvpOpen = String(isSampleOpen);
  });
  const list = document.querySelector("#rsvp-management-list");
  list.replaceChildren();
  const entries = [{
    id: SAMPLE_INVITATION_ID,
    title: "Azi’s Baptism Invitation",
    isOpen: isSampleOpen,
    isSample: true,
  }];
  try {
    const managed = await StudioDezsBackend.invoke("invitations", { action: "admin-list" });
    if (!Array.isArray(managed.invitations)) throw new Error("Supabase returned an invalid invitation list.");
    managed.invitations.forEach((invitation) => entries.push({
      id: invitation.slug,
      title: invitation.title || invitation.slug,
      isOpen: invitation.rsvpOpen !== false,
      isPublished: true,
    }));
    readDrafts().filter((draft) => !draft.published).forEach((draft) => entries.push({
      id: draft.slug,
      title: draft.page.title || "Untitled invitation",
      isOpen: StudioDezsSiteData.getRsvpOpen(draft.publicToken, draft.page.rsvpOpen !== false),
      isSample: false,
    }));
  } catch (error) {
    setStatus(draftsStatus, `Could not load RSVP controls: ${error.message}`, true);
  }
  entries.forEach((entry) => {
    const item = document.createElement("article");
    item.className = "admin-rsvp-item";
    const title = document.createElement("h3");
    title.textContent = entry.title;
    const state = document.createElement("span");
    state.className = `admin-rsvp-item__state${entry.isOpen ? " is-open" : ""}`;
    state.textContent = entry.isOpen ? "Open" : "Closed";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = entry.isOpen ? "Close RSVP" : "Open RSVP";
    if (entry.isSample) {
      button.dataset.rsvpControl = entry.id;
      button.dataset.rsvpOpen = String(entry.isOpen);
    } else if (entry.isPublished) {
      button.dataset.publishedRsvp = entry.id;
      button.dataset.rsvpOpen = String(entry.isOpen);
    } else {
      button.dataset.rsvpDraft = entry.id;
    }
    item.append(title, state, button);
    list.append(item);
  });
}

function toggleSampleRsvp(button) {
  const isOpen = button.dataset.rsvpOpen === "true";
  try {
    StudioDezsSiteData.setRsvpOpen(SAMPLE_INVITATION_ID, !isOpen);
    renderRsvpControls();
    setStatus(draftsStatus, `Sample RSVP is now ${isOpen ? "closed" : "open"} in this browser only.`);
  } catch (error) {
    setStatus(draftsStatus, `Could not update RSVP status: ${error.message}`, true);
  }
}

async function toggleDraftRsvp(slug) {
  try {
    const draft = readDrafts().find((item) => item.slug === slug);
    if (!draft) throw new Error("That invitation no longer exists.");
    const isOpen = StudioDezsSiteData.getRsvpOpen(draft.publicToken, draft.page.rsvpOpen !== false);
    if (draft.published) {
      await StudioDezsBackend.invoke("invitations", {
        action: "set-rsvp-open",
        slug,
        open: !isOpen,
      });
    }
    draft.page.rsvpOpen = !isOpen;
    StudioDezsSiteData.setRsvpOpen(draft.publicToken, !isOpen);
    const drafts = readDrafts().map((item) => item.slug === draft.slug ? draft : item);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    renderDrafts();
    renderRsvpControls();
    setStatus(draftsStatus, draft.published
      ? `Published invitation RSVPs are now ${isOpen ? "closed" : "open"}.`
      : `Draft RSVP preview is now ${isOpen ? "closed" : "open"} in this browser.`);
  } catch (error) {
    setStatus(draftsStatus, `Could not update RSVP status: ${error.message}`, true);
  }
}

document.querySelectorAll("[data-rsvp-control]").forEach((button) => {
  button.addEventListener("click", (event) => toggleSampleRsvp(event.currentTarget));
});

document.querySelector("#rsvp-management-list").addEventListener("click", (event) => {
  const sampleButton = event.target.closest("[data-rsvp-control]");
  const draftButton = event.target.closest("[data-rsvp-draft]");
  const publishedButton = event.target.closest("[data-published-rsvp]");
  if (sampleButton) toggleSampleRsvp(sampleButton);
  else if (draftButton) toggleDraftRsvp(draftButton.dataset.rsvpDraft);
  else if (publishedButton) {
    const button = publishedButton;
    const isOpen = button.dataset.rsvpOpen === "true";
    const slug = button.dataset.publishedRsvp;
    button.disabled = true;
    StudioDezsBackend.invoke("invitations", {
      action: "set-rsvp-open",
      slug,
      open: !isOpen,
    }).then(() => {
      let localDraftError = "";
      try {
        const drafts = readDrafts();
        const draft = drafts.find((item) => item.slug === slug);
        if (draft) {
          draft.page.rsvpOpen = !isOpen;
          localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
          renderDrafts();
        }
      } catch (error) {
        localDraftError = error.message;
      }
      renderRsvpControls();
      setStatus(
        draftsStatus,
        localDraftError
          ? `RSVP status updated live, but the local draft could not be refreshed: ${localDraftError}`
          : `Published invitation RSVPs are now ${isOpen ? "closed" : "open"}.`,
        Boolean(localDraftError),
      );
    }).catch((error) => {
      setStatus(draftsStatus, `Could not update RSVP status: ${error.message}`, true);
    }).finally(() => {
      button.disabled = false;
    });
  }
});

window.addEventListener("storage", (event) => {
  if (event.key === StudioDezsSiteData.keys.projects) renderProjects();
  if (event.key === StudioDezsSiteData.keys.inquiries) renderInquiries();
  if (event.key === StudioDezsSiteData.keys.rsvp) {
    renderRsvpControls();
    renderDrafts();
  }
  if (event.key === StudioDezsSiteData.keys.contacts) renderContacts();
});

draftList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-rsvp-draft]");
  if (!button) return;
  toggleDraftRsvp(button.dataset.rsvpDraft);
});

function makeLabel(text, control) {
  const label = document.createElement("label");
  label.className = "admin-field";
  label.append(document.createTextNode(text), control);
  return label;
}

function makeInput(value, dataset, options = {}) {
  const input = document.createElement(options.multiline ? "textarea" : "input");
  if (options.multiline) input.rows = options.rows || 3;
  else input.type = options.type || "text";
  input.value = value || "";
  Object.assign(input.dataset, dataset);
  if (options.maxLength) input.maxLength = options.maxLength;
  if (options.placeholder) input.placeholder = options.placeholder;
  return input;
}

function appendImageEditor(container, section, imageIndex = null) {
  const value = imageIndex === null ? section.imageUrl : section.images[imageIndex];
  const controls = document.createElement("div");
  controls.className = "admin-image-controls";
  const urlInput = makeInput(value, imageIndex === null
    ? { sectionId: section.id, sectionProp: "imageUrl" }
    : { sectionId: section.id, imageIndex: String(imageIndex) }, {
      placeholder: "Paste an image URL or upload an image",
    });
  urlInput.setAttribute("aria-label", imageIndex === null ? "Image URL" : `Gallery image ${imageIndex + 1} URL`);
  const uploadLabel = document.createElement("label");
  uploadLabel.className = "admin-upload-button";
  uploadLabel.textContent = "Choose image";
  const upload = document.createElement("input");
  upload.type = "file";
  upload.accept = "image/*";
  upload.className = "admin-visually-hidden";
  upload.dataset.sectionId = section.id;
  upload.dataset.imageUpload = imageIndex === null ? "single" : String(imageIndex);
  uploadLabel.append(upload);
  controls.append(urlInput, uploadLabel);
  if (imageIndex !== null) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-icon-button";
    remove.dataset.action = "remove-image";
    remove.dataset.sectionId = section.id;
    remove.dataset.imageIndex = String(imageIndex);
    remove.textContent = "Remove";
    controls.append(remove);
  }
  container.append(makeLabel(imageIndex === null ? "Image" : `Gallery image ${imageIndex + 1}`, controls));
}

function appendContentFields(container, section) {
  const heading = document.createElement("div");
  heading.className = "admin-field-list-heading";
  const text = document.createElement("strong");
  text.textContent = "Content fields";
  const add = document.createElement("button");
  add.type = "button";
  add.className = "admin-text-button";
  add.dataset.action = "add-content-field";
  add.dataset.sectionId = section.id;
  add.textContent = "Add field +";
  heading.append(text, add);
  container.append(heading);

  section.fields.forEach((field, index) => {
    const row = document.createElement("div");
    row.className = "admin-builder-field";
    const labelInput = makeInput(field.label, {
      sectionId: section.id,
      fieldIndex: String(index),
      fieldProp: "label",
    }, { placeholder: "Field label" });
    const type = document.createElement("select");
    type.dataset.sectionId = section.id;
    type.dataset.fieldIndex = String(index);
    type.dataset.fieldProp = "valueType";
    [
      ["text", "Short text"],
      ["multiline", "Paragraph"],
      ["date", "Date"],
      ["time", "Time"],
      ["url", "Link"],
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      type.append(option);
    });
    type.value = field.valueType || "text";
    const valueInput = makeInput(field.value, {
      sectionId: section.id,
      fieldIndex: String(index),
      fieldProp: "value",
    }, {
      multiline: field.valueType === "multiline",
      rows: 2,
      placeholder: "Add details",
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-icon-button";
    remove.dataset.action = "remove-content-field";
    remove.dataset.sectionId = section.id;
    remove.dataset.fieldIndex = String(index);
    remove.textContent = "Remove field";
    row.append(labelInput, type, valueInput, remove);
    container.append(row);
  });
}

function appendRsvpFields(container, section) {
  const settings = document.createElement("div");
  settings.className = "admin-rsvp-options";
  [
    ["allowGuestCount", "Ask guest count"],
    ["allowMessage", "Allow a message"],
  ].forEach(([property, text]) => {
    const label = document.createElement("label");
    label.className = "admin-check-field";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(section[property]);
    checkbox.dataset.sectionId = section.id;
    checkbox.dataset.rsvpToggle = property;
    label.append(checkbox, document.createTextNode(text));
    settings.append(label);
  });
  container.append(settings);

  const heading = document.createElement("div");
  heading.className = "admin-field-list-heading";
  const text = document.createElement("strong");
  text.textContent = "Custom RSVP questions";
  const add = document.createElement("button");
  add.type = "button";
  add.className = "admin-text-button";
  add.dataset.action = "add-rsvp-field";
  add.dataset.sectionId = section.id;
  add.textContent = "Add question +";
  heading.append(text, add);
  container.append(heading);

  section.customFields.forEach((field, index) => {
    const row = document.createElement("div");
    row.className = "admin-builder-field admin-builder-field--rsvp";
    row.append(makeInput(field.label, {
      sectionId: section.id,
      customIndex: String(index),
      customProp: "label",
    }, { placeholder: "Question", maxLength: 100 }));

    const type = document.createElement("select");
    type.dataset.sectionId = section.id;
    type.dataset.customIndex = String(index);
    type.dataset.customProp = "type";
    [
      ["text", "Short answer"],
      ["textarea", "Long answer"],
      ["number", "Number"],
      ["select", "Choose one"],
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      type.append(option);
    });
    type.value = field.type || "text";
    row.append(type);

    if (field.type === "select") {
      row.append(makeInput(field.options, {
        sectionId: section.id,
        customIndex: String(index),
        customProp: "options",
      }, { placeholder: "Options, separated by commas" }));
    }

    const requiredLabel = document.createElement("label");
    requiredLabel.className = "admin-check-field";
    const required = document.createElement("input");
    required.type = "checkbox";
    required.checked = Boolean(field.required);
    required.dataset.sectionId = section.id;
    required.dataset.customIndex = String(index);
    required.dataset.customProp = "required";
    requiredLabel.append(required, document.createTextNode("Required"));
    row.append(requiredLabel);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-icon-button";
    remove.dataset.action = "remove-rsvp-field";
    remove.dataset.sectionId = section.id;
    remove.dataset.customIndex = String(index);
    remove.textContent = "Remove";
    row.append(remove);
    container.append(row);
  });
}

function renderSections() {
  sectionList.replaceChildren();
  currentDraft.page.sections.forEach((section, index) => {
    const card = document.createElement("section");
    card.className = "admin-form-section admin-builder-section";
    card.dataset.sectionType = section.type;

    const header = document.createElement("div");
    header.className = "admin-builder-section__header";
    const heading = document.createElement("div");
    const number = document.createElement("span");
    number.className = "admin-builder-section__number";
    number.textContent = String(index + 1).padStart(2, "0");
    const type = document.createElement("span");
    type.className = "admin-eyebrow";
    type.textContent = section.type.replace(/-/g, " ");
    heading.append(number, type);
    const actions = document.createElement("div");
    actions.className = "admin-builder-section__actions";
    [
      ["up", "Move up", index === 0],
      ["down", "Move down", index === currentDraft.page.sections.length - 1],
      ["remove-section", "Remove section", false],
    ].forEach(([action, label, disabled]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "admin-icon-button";
      button.dataset.action = action;
      button.dataset.sectionId = section.id;
      button.textContent = label;
      button.disabled = disabled;
      actions.append(button);
    });
    header.append(heading, actions);
    card.append(header);

    const grid = document.createElement("div");
    grid.className = "admin-form-grid";
    const title = makeInput(section.title, {
      sectionId: section.id,
      sectionProp: "title",
    }, { maxLength: 120 });
    grid.append(makeLabel("Section heading", title));

    if (["hero", "text", "details", "schedule", "custom", "rsvp"].includes(section.type)) {
      const body = makeInput(section.body, {
        sectionId: section.id,
        sectionProp: "body",
      }, { multiline: true, rows: 3, placeholder: "Add a short description or note" });
      grid.append(makeLabel("Description", body));
    }
    if (section.type === "hero" || section.type === "image") {
      appendImageEditor(grid, section);
    }
    if (section.type === "gallery") {
      section.images.forEach((image, imageIndex) => appendImageEditor(grid, section, imageIndex));
      const addImage = document.createElement("button");
      addImage.type = "button";
      addImage.className = "admin-secondary-button";
      addImage.dataset.action = "add-gallery-image";
      addImage.dataset.sectionId = section.id;
      addImage.textContent = "Add gallery image +";
      grid.append(addImage);
    }
    if (["text", "details", "schedule", "custom"].includes(section.type)) {
      appendContentFields(grid, section);
    }
    if (section.type === "rsvp") appendRsvpFields(grid, section);
    card.append(grid);
    sectionList.append(card);
  });
}

function setEditorValues() {
  const page = currentDraft.page;
  document.querySelector("#template-title").value = page.title || "";
  document.querySelector("#template-event-type").value = page.eventType || "";
  document.querySelector("#template-event-date").value = page.eventDate || "";
  document.querySelector("#template-rsvp-deadline").value = page.rsvpDeadline || "";
  document.querySelector("#template-rsvp-open").checked =
    StudioDezsSiteData.getRsvpOpen(currentDraft.publicToken, page.rsvpOpen !== false);
  document.querySelector("#template-background").value = page.theme.background;
  document.querySelector("#template-ink").value = page.theme.ink;
  document.querySelector("#template-accent").value = page.theme.accent;
  document.querySelector("#template-font").value = page.theme.font;
  document.querySelector("#template-layout").value = page.theme.layout || "editorial";
}

function renderEditor() {
  setEditorValues();
  renderSections();
  updatePreview();
  updatePublishedLinks();
}

function safeColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function safeImageUrl(value) {
  if (!value) return "";
  if (value.startsWith("data:image/")) return value;
  try {
    const url = new URL(value, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function appendText(parent, tagName, text, className) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  element.textContent = text || "";
  parent.append(element);
  return element;
}

function renderPreviewSection(section) {
  const container = document.createElement("section");
  container.className = `invitation-preview-section invitation-preview-section--${section.type}`;

  if (section.type === "hero") {
    const imageUrl = safeImageUrl(section.imageUrl);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = "";
      container.append(image);
    }
    appendText(container, "p", currentDraft.page.eventType || "You’re invited", "invitation-preview-section__eyebrow");
    appendText(container, "h1", section.title, "");
    appendText(container, "p", section.body, "invitation-preview-section__body");
    return container;
  }
  if (section.type === "image") {
    const imageUrl = safeImageUrl(section.imageUrl);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = section.title || "Event image";
      container.append(image);
    }
    appendText(container, "h2", section.title, "");
    return container;
  }
  if (section.type === "gallery") {
    appendText(container, "h2", section.title, "");
    const gallery = document.createElement("div");
    gallery.className = "invitation-preview-gallery";
    section.images.forEach((url) => {
      const safeUrl = safeImageUrl(url);
      if (!safeUrl) return;
      const image = document.createElement("img");
      image.src = safeUrl;
      image.alt = "";
      gallery.append(image);
    });
    container.append(gallery);
    return container;
  }
  appendText(container, "h2", section.title, "");
  appendText(container, "p", section.body, "invitation-preview-section__body");
  if (section.type === "rsvp") {
    const formPreview = document.createElement("p");
    formPreview.className = "invitation-preview-section__rsvp";
    formPreview.textContent = "Guest name · Email · Accept / decline";
    container.append(formPreview);
    section.customFields.forEach((field) => {
      if (field.label) appendText(container, "p", `${field.label}${field.required ? " *" : ""}`, "invitation-preview-section__field");
    });
  } else if (section.fields.length) {
    const list = document.createElement("dl");
    list.className = "invitation-preview-fields";
    section.fields.forEach((field) => {
      const item = document.createElement("div");
      appendText(item, "dt", field.label, "");
      appendText(item, "dd", field.value, "");
      list.append(item);
    });
    container.append(list);
  }
  return container;
}

function updatePreview() {
  const page = currentDraft.page;
  const background = safeColor(page.theme.background, "#f5f4f0");
  const ink = safeColor(page.theme.ink, "#0a3059");
  const accent = safeColor(page.theme.accent, "#206988");
  preview.style.setProperty("--preview-background", background);
  preview.style.setProperty("--preview-ink", ink);
  preview.style.setProperty("--preview-accent", accent);
  preview.style.setProperty("--preview-font", `"${page.theme.font || "Manrope"}", sans-serif`);
  preview.dataset.layout = ["editorial", "centered", "minimal"].includes(page.theme.layout)
    ? page.theme.layout
    : "editorial";
  preview.replaceChildren();

  const date = document.createElement("p");
  date.className = "invitation-preview-date";
  date.textContent = page.eventDate ? new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
  }).format(new Date(`${page.eventDate}T12:00:00`)) : "Add your event date";
  preview.append(date);
  page.sections.forEach((section) => preview.append(renderPreviewSection(section)));
}

function getSection(sectionId) {
  return currentDraft.page.sections.find((section) => section.id === sectionId);
}

function readControlValue(target) {
  return target.type === "checkbox" ? target.checked : target.value;
}

function updatePageFromControl(target) {
  const value = readControlValue(target);
  if (target.dataset.pageProp) {
    currentDraft.page[target.dataset.pageProp] = value;
  } else if (target.dataset.themeProp) {
    currentDraft.page.theme[target.dataset.themeProp] = value;
  } else if (target.dataset.sectionId && target.dataset.sectionProp) {
    const section = getSection(target.dataset.sectionId);
    if (section) section[target.dataset.sectionProp] = value;
  } else if (target.dataset.fieldIndex !== undefined) {
    const section = getSection(target.dataset.sectionId);
    const field = section?.fields[Number(target.dataset.fieldIndex)];
    if (field) field[target.dataset.fieldProp] = value;
    if (target.dataset.fieldProp === "valueType") renderSections();
  } else if (target.dataset.customIndex !== undefined) {
    const section = getSection(target.dataset.sectionId);
    const field = section?.customFields[Number(target.dataset.customIndex)];
    if (field) field[target.dataset.customProp] = value;
    if (field && target.dataset.customProp === "type") renderSections();
  } else if (target.dataset.imageIndex !== undefined) {
    const section = getSection(target.dataset.sectionId);
    if (section) section.images[Number(target.dataset.imageIndex)] = value;
  } else if (target.dataset.rsvpToggle) {
    const section = getSection(target.dataset.sectionId);
    if (section) section[target.dataset.rsvpToggle] = value;
  }
  if (target.dataset.pageProp === "rsvpOpen") {
    StudioDezsSiteData.setRsvpOpen(currentDraft.publicToken, value);
    renderDrafts();
    renderRsvpControls();
  }
  updatePreview();
}

editor.addEventListener("input", (event) => {
  if (event.target.type !== "file") updatePageFromControl(event.target);
});
editor.addEventListener("change", (event) => {
  const target = event.target;
  if (target.type === "file") {
    const file = target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setStatus(makerStatus, "Choose a JPEG, PNG, WebP, GIF, or AVIF image.", true);
      target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setStatus(makerStatus, "Images must be 2 MB or smaller for local drafts.", true);
      target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const section = getSection(target.dataset.sectionId);
      if (!section || typeof reader.result !== "string") return;
      if (target.dataset.imageUpload === "single") section.imageUrl = reader.result;
      else section.images[Number(target.dataset.imageUpload)] = reader.result;
      renderSections();
      updatePreview();
      setStatus(makerStatus, `${file.name} added. Save a draft to keep this image in this browser.`);
    });
    reader.addEventListener("error", () => setStatus(makerStatus, "Could not read this image file.", true));
    reader.readAsDataURL(file);
    return;
  }
  updatePageFromControl(target);
});

function addContentField(section) {
  section.fields.push({ label: "New detail", value: "", valueType: "text" });
}

sectionList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const section = getSection(button.dataset.sectionId);
  if (!section) return;
  const index = currentDraft.page.sections.indexOf(section);

  switch (button.dataset.action) {
    case "up":
      if (index > 0) currentDraft.page.sections.splice(index - 1, 0, currentDraft.page.sections.splice(index, 1)[0]);
      break;
    case "down":
      if (index < currentDraft.page.sections.length - 1) currentDraft.page.sections.splice(index + 1, 0, currentDraft.page.sections.splice(index, 1)[0]);
      break;
    case "remove-section":
      currentDraft.page.sections.splice(index, 1);
      break;
    case "add-content-field":
      addContentField(section);
      break;
    case "remove-content-field":
      section.fields.splice(Number(button.dataset.fieldIndex), 1);
      break;
    case "add-rsvp-field":
      section.customFields.push({ id: createId(), label: "New question", type: "text", required: false, options: "" });
      break;
    case "remove-rsvp-field":
      section.customFields.splice(Number(button.dataset.customIndex), 1);
      break;
    case "add-gallery-image":
      section.images.push("");
      break;
    case "remove-image":
      section.images.splice(Number(button.dataset.imageIndex), 1);
      break;
    default:
      return;
  }
  renderSections();
  updatePreview();
});

document.querySelector("#add-section-button").addEventListener("click", () => {
  const type = document.querySelector("#new-section-type").value;
  currentDraft.page.sections.push(createSection(type));
  renderSections();
  updatePreview();
});

function updatePublishedLinks() {
  const invitationLink = document.querySelector("#invitation-link");
  const clientLink = document.querySelector("#client-rsvp-link");
  const invitationPlaceholder = document.querySelector("#invitation-link-placeholder");
  const clientPlaceholder = document.querySelector("#client-link-placeholder");
  const copyButtons = document.querySelectorAll("[data-copy-published]");
  invitationLink.hidden = !currentDraft.published;
  clientLink.hidden = !currentDraft.published;
  copyButtons.forEach((button) => { button.hidden = !currentDraft.published; });
  invitationPlaceholder.hidden = currentDraft.published;
  clientPlaceholder.hidden = currentDraft.published;
  if (!currentDraft.published) return;
  const links = linksForDraft(currentDraft);
  invitationLink.href = links.invitation;
  invitationLink.textContent = links.invitation;
  clientLink.href = links.client;
  clientLink.textContent = links.client;
}

document.querySelectorAll("[data-copy-published]").forEach((button) => {
  button.addEventListener("click", async () => {
    const link = document.querySelector(`#${button.dataset.copyPublished}`);
    if (!link || link.hidden) return;
    if (!navigator.clipboard?.writeText) {
      setStatus(makerStatus, "Clipboard access is unavailable. Select and copy the link manually.", true);
      return;
    }
    try {
      await navigator.clipboard.writeText(link.href);
      setStatus(makerStatus, "Share link copied to clipboard.");
    } catch (error) {
      setStatus(makerStatus, `Could not copy the link: ${error.message}`, true);
    }
  });
});

function saveDraft(showMessage = true) {
  currentDraft.page.title = document.querySelector("#template-title").value.trim() || "Untitled invitation";
  currentDraft.page.eventType = document.querySelector("#template-event-type").value.trim();
  currentDraft.page.eventDate = document.querySelector("#template-event-date").value;
  currentDraft.page.rsvpDeadline = document.querySelector("#template-rsvp-deadline").value;
  currentDraft.updatedAt = new Date().toISOString();
  try {
    const drafts = readDrafts().filter((draft) => draft.slug !== currentDraft.slug);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([currentDraft, ...drafts]));
  } catch (error) {
    setStatus(makerStatus, `Could not save this draft: ${error.message}`, true);
    return false;
  }
  renderDrafts();
  renderRsvpControls();
  updateOverviewCounts();
  if (showMessage) setStatus(makerStatus, "Draft saved in this browser only.");
  return true;
}

async function uploadImage(dataUrl) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  if (!ALLOWED_IMAGE_TYPES.has(blob.type) || blob.size > 2 * 1024 * 1024) {
    throw new Error("Uploaded images must be a supported image format no larger than 2 MB.");
  }
  const extension = blob.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "img";
  const formData = new FormData();
  formData.append("file", blob, `invitation-${randomHex(6)}.${extension}`);
  const uploaded = await StudioDezsBackend.invoke("invitation-media", formData);
  return uploaded.url;
}

async function uploadPageImages(page) {
  for (const section of page.sections) {
    if (section.imageUrl?.startsWith("data:image/")) section.imageUrl = await uploadImage(section.imageUrl);
    for (let index = 0; index < section.images.length; index += 1) {
      if (section.images[index]?.startsWith("data:image/")) {
        section.images[index] = await uploadImage(section.images[index]);
      }
    }
  }
  return page;
}

function updatePublishedDraft(page) {
  currentDraft.page = page;
  currentDraft.published = true;
  if (!saveDraft(false)) throw new Error("The invitation was published, but its local draft could not be updated.");
  updatePublishedLinks();
}

document.querySelector("#save-draft-button").addEventListener("click", () => {
  saveDraft();
});

document.querySelector("#new-invitation-button").addEventListener("click", () => {
  if (!saveDraft(false)) return;
  currentDraft = createDraft();
  renderEditor();
  setStatus(makerStatus, "New blank invitation started. The previous invitation was saved as a draft.");
});

document.querySelector("#publish-invitation-button").addEventListener("click", async () => {
  if (!saveDraft(false)) return;
  const button = document.querySelector("#publish-invitation-button");
  button.disabled = true;
  setStatus(makerStatus, "Publishing invitation and uploading images…");
  try {
    const page = await uploadPageImages(JSON.parse(JSON.stringify(currentDraft.page)));
    await StudioDezsBackend.invoke("invitations", {
      action: "publish",
      slug: currentDraft.slug,
      publicToken: currentDraft.publicToken,
      clientToken: currentDraft.clientToken,
      page,
    });
    updatePublishedDraft(page);
    setStatus(makerStatus, "Invitation published. Share the invitation link with guests and the separate RSVP link with your client.");
  } catch (error) {
    setStatus(makerStatus, `Could not publish this invitation: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
});

function loadDraft(slug) {
  let drafts;
  try {
    drafts = readDrafts();
  } catch (error) {
    setStatus(draftsStatus, `Could not read saved drafts: ${error.message}`, true);
    return;
  }
  const draft = drafts.find((savedDraft) => savedDraft.slug === slug);
  if (!draft) {
    setStatus(draftsStatus, "That invitation could not be found. Refresh the list.", true);
    return;
  }
  currentDraft = draft;
  renderEditor();
  setStatus(makerStatus, "Invitation loaded for editing.");
  activateView("maker");
}

draftList.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-draft]");
  const deleteButton = event.target.closest("[data-delete-draft]");
  if (editButton) {
    loadDraft(editButton.dataset.editDraft);
    return;
  }
  if (!deleteButton) return;

  try {
    const remaining = readDrafts().filter((draft) => draft.slug !== deleteButton.dataset.deleteDraft);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(remaining));
    if (currentDraft.slug === deleteButton.dataset.deleteDraft) {
      currentDraft = createDraft();
      renderEditor();
    }
    renderDrafts();
    renderRsvpControls();
    updateOverviewCounts();
  } catch (error) {
    setStatus(draftsStatus, `Could not delete the invitation: ${error.message}`, true);
  }
});

function loadBackendSettings() {
  try {
    const config = StudioDezsBackend.getConfig();
    document.querySelector("#supabase-url").value = config.url || "";
    document.querySelector("#supabase-anon-key").value = config.anonKey || "";
    document.querySelector("#public-site-url").value = config.siteUrl || "https://studiodezs.com";
    document.querySelector("#backend-status").textContent = config.url && config.anonKey
      ? "Public Supabase settings loaded. Keep the service-role key only in Supabase server secrets."
      : "Supabase is not configured. Add its public URL and publishable key, then sign in with an authorized account.";
  } catch (error) {
    setStatus(document.querySelector("#backend-status"), `Could not load Supabase settings: ${error.message}`, true);
  }
}

document.querySelector("#save-backend-settings").addEventListener("click", () => {
  const url = document.querySelector("#supabase-url").value.trim();
  const anonKey = document.querySelector("#supabase-anon-key").value.trim();
  const siteUrl = document.querySelector("#public-site-url").value.trim();
  try {
    if (!url || !anonKey || !siteUrl) throw new Error("Project URL, publishable key, and website URL are required.");
    const parsedUrl = new URL(url);
    const parsedSiteUrl = new URL(siteUrl);
    if (!["https:", "http:"].includes(parsedUrl.protocol) || !["https:", "http:"].includes(parsedSiteUrl.protocol)) {
      throw new Error("Use valid HTTP or HTTPS URLs.");
    }
    StudioDezsBackend.saveLocalConfig({ url: parsedUrl.origin, anonKey, siteUrl: parsedSiteUrl.origin });
    setStatus(document.querySelector("#backend-status"), "Public settings saved in this browser. Netlify needs the same public values as build environment variables.");
    updatePublishedLinks();
    sharedContentEnabled = true;
  } catch (error) {
    setStatus(document.querySelector("#backend-status"), error.message, true);
  }
});

function initializeEditor() {
  currentDraft = createDraft();
  loadBackendSettings();
  renderEditor();
}

initializeEditor();

async function initializeAuth() {
  const callback = StudioDezsBackend.consumeAuthCallback();
  if (callback?.error) {
    setStatus(loginStatus, callback.error, true);
    loginForm.elements.email.focus();
    return;
  }
  if (callback?.type === "set-password") {
    loginScreen.hidden = true;
    inviteActivationScreen.hidden = false;
    skipLink.href = "#invite-activation-screen";
    inviteActivationForm.elements.password.focus();
    return;
  }

  const session = await StudioDezsBackend.getSession();
  if (session) return showDashboard();
  loginForm.elements.email.focus();
}

initializeAuth().catch((error) => {
  setStatus(loginStatus, `Could not restore the admin session: ${error.message}`, true);
});
