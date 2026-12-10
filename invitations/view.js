const statusMessage = document.querySelector("#invitation-status");
const invitationRoot = document.querySelector("#invitation-page");
const token = new URLSearchParams(window.location.search).get("token") || "";

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.dataset.state = isError ? "error" : "notice";
}

function makeElement(tagName, text, className) {
  const element = document.createElement(tagName);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function safeColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
}

function safeImageUrl(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function appendImage(parent, url, alt = "") {
  const safeUrl = safeImageUrl(url);
  if (!safeUrl) return;
  const image = document.createElement("img");
  image.src = safeUrl;
  image.alt = alt;
  image.loading = "lazy";
  image.decoding = "async";
  parent.append(image);
}

function renderFields(section) {
  if (!Array.isArray(section.fields) || !section.fields.length) return null;
  const list = document.createElement("dl");
  list.className = "published-fields";
  section.fields.forEach((field) => {
    if (!field.label && !field.value) return;
    const item = document.createElement("div");
    item.append(makeElement("dt", field.label || "Details"));
    item.append(makeElement("dd", field.value || ""));
    list.append(item);
  });
  return list;
}

function renderSection(section, rsvpEnabled, eventType) {
  const element = document.createElement("section");
  element.className = `published-section published-section--${section.type || "text"}`;
  if (section.type === "hero") {
    appendImage(element, section.imageUrl);
    element.append(makeElement("p", eventType || "You’re invited", "published-section__eyebrow"));
    element.append(makeElement("h1", section.title || "You’re invited"));
    if (section.body) element.append(makeElement("p", section.body));
    return element;
  }
  if (section.type === "image") {
    appendImage(element, section.imageUrl, section.title || "Event image");
    if (section.title) element.append(makeElement("p", section.title, "published-section__eyebrow"));
    return element;
  }
  if (section.type === "gallery") {
    if (section.title) element.append(makeElement("h2", section.title));
    const gallery = document.createElement("div");
    gallery.className = "published-gallery";
    (section.images || []).forEach((url) => appendImage(gallery, url));
    element.append(gallery);
    return element;
  }
  element.append(makeElement("h2", section.title || ""));
  if (section.body) element.append(makeElement("p", section.body));
  const fields = renderFields(section);
  if (fields) element.append(fields);
  if (section.type === "rsvp" && rsvpEnabled) {
    const link = document.createElement("a");
    link.className = "published-rsvp-link";
    link.href = "#rsvp-form";
    link.textContent = "Reply to invitation";
    element.append(link);
  }
  return element;
}

function renderCustomInput(field) {
  const label = document.createElement("label");
  label.append(document.createTextNode(field.label || "Your answer"));
  let input;
  if (field.type === "textarea") {
    input = document.createElement("textarea");
    input.rows = 3;
  } else if (field.type === "select") {
    input = document.createElement("select");
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose one";
    input.append(placeholder);
    String(field.options || "").split(",").map((option) => option.trim()).filter(Boolean).forEach((optionText) => {
      const option = document.createElement("option");
      option.value = optionText;
      option.textContent = optionText;
      input.append(option);
    });
  } else {
    input = document.createElement("input");
    input.type = field.type === "number" ? "number" : "text";
    if (field.type === "number") {
      input.min = "0";
      input.max = "50";
    }
  }
  input.name = `custom-${field.id}`;
  input.dataset.answerId = field.id;
  input.required = Boolean(field.required);
  label.append(input);
  return label;
}

function renderRsvpForm(page, publicToken, rsvpOpen) {
  const sections = page.sections.filter((section) => section.type === "rsvp");
  if (!sections.length || !rsvpOpen) return null;
  const formSection = document.createElement("section");
  formSection.className = "published-section published-rsvp";
  formSection.id = "rsvp-form";
  formSection.append(makeElement("p", "Save your place", "published-section__eyebrow"));
  formSection.append(makeElement("h2", "Kindly RSVP"));
  if (page.rsvpDeadline) {
    const deadline = new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(
      new Date(`${page.rsvpDeadline}T12:00:00`),
    );
    formSection.append(makeElement("p", `Please reply by ${deadline}.`));
  }
  const form = document.createElement("form");
  form.className = "published-rsvp-form";
  form.noValidate = false;
  const name = document.createElement("input");
  name.name = "name";
  name.autocomplete = "name";
  name.required = true;
  const email = document.createElement("input");
  email.type = "email";
  email.name = "email";
  email.autocomplete = "email";
  email.required = true;
  form.append(
    wrapInput("Full name", name),
    wrapInput("Email address", email),
  );

  const attendance = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = "Will you be joining us?";
  attendance.append(legend);
  [
    ["accepts", "Happily accept"],
    ["declines", "Regretfully decline"],
  ].forEach(([value, text]) => {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "attendance";
    radio.value = value;
    radio.required = true;
    label.append(radio, document.createTextNode(text));
    attendance.append(label);
  });
  form.append(attendance);

  if (sections.some((section) => section.allowGuestCount !== false)) {
    const count = document.createElement("input");
    count.type = "number";
    count.name = "guestCount";
    count.min = "1";
    count.max = "50";
    count.value = "1";
    count.required = true;
    form.append(wrapInput("Number attending, including you", count));
  }
  const customFields = sections.flatMap((section) => section.customFields || []);
  customFields.forEach((field) => form.append(renderCustomInput(field)));
  if (sections.some((section) => section.allowMessage !== false)) {
    const message = document.createElement("textarea");
    message.name = "message";
    message.rows = 3;
    form.append(wrapInput("Message (optional)", message));
  }
  const button = document.createElement("button");
  button.type = "submit";
  button.textContent = "Send RSVP";
  const status = makeElement("p", "", "published-rsvp-form__status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  form.append(button, status);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    button.disabled = true;
    status.textContent = "Sending your RSVP…";
    const formData = new FormData(form);
    const answers = {};
    form.querySelectorAll("[data-answer-id]").forEach((input) => {
      answers[input.dataset.answerId] = input.value;
    });
    try {
      await StudioDezsBackend.invoke("rsvps", {
        action: "submit",
        token: publicToken,
        name: formData.get("name"),
        email: formData.get("email"),
        attendance: formData.get("attendance"),
        guestCount: Number(formData.get("guestCount") || 1),
        answers,
        message: formData.get("message") || "",
      });
      form.reset();
      status.textContent = "Thank you. Your RSVP has been received.";
    } catch (error) {
      status.textContent = `Your RSVP could not be sent: ${error.message}`;
      status.dataset.state = "error";
    } finally {
      button.disabled = false;
    }
  });
  formSection.append(form);
  return formSection;
}

function wrapInput(labelText, input) {
  const label = document.createElement("label");
  label.append(document.createTextNode(labelText), input);
  return label;
}

function renderPage(page, rsvpOpen) {
  const theme = page.theme || {};
  document.querySelector(".published-invitation").style.setProperty(
    "--page-background",
    safeColor(theme.background, "#f5f4f0"),
  );
  document.querySelector(".published-invitation").style.setProperty(
    "--page-ink",
    safeColor(theme.ink, "#0a3059"),
  );
  document.querySelector(".published-invitation").style.setProperty(
    "--page-accent",
    safeColor(theme.accent, "#206988"),
  );
  document.querySelector(".published-invitation").style.setProperty(
    "--page-font",
    `"${["Manrope", "DM Sans", "Georgia"].includes(theme.font) ? theme.font : "Manrope"}", sans-serif`,
  );

  invitationRoot.dataset.layout = ["editorial", "centered", "minimal"].includes(theme.layout)
    ? theme.layout
    : "editorial";
  invitationRoot.replaceChildren();
  const heading = document.createElement("header");
  heading.className = "published-event-heading";
  const eventType = document.createElement("p");
  eventType.className = "published-event-type";
  eventType.textContent = page.eventType || "You’re invited";
  heading.append(eventType);
  heading.append(makeElement("h1", page.title || "Invitation"));
  if (page.eventDate) {
    const eventDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(
      new Date(`${page.eventDate}T12:00:00`),
    );
    heading.append(makeElement("p", eventDate, "published-event-date"));
  }
  invitationRoot.append(heading);
  const sections = Array.isArray(page.sections) ? page.sections : [];
  const hasRsvp = sections.some((section) => section.type === "rsvp");
  const rsvpEnabled = hasRsvp && rsvpOpen;
  sections.forEach((section) => invitationRoot.append(renderSection(section, rsvpEnabled, page.eventType)));
  if (hasRsvp && !rsvpOpen) {
    const closed = document.createElement("section");
    closed.className = "published-section published-rsvp-closed";
    closed.append(makeElement("p", "RSVPs are closed for this event."));
    invitationRoot.append(closed);
  }
  const formSection = renderRsvpForm(page, token, rsvpOpen);
  if (formSection) invitationRoot.append(formSection);
  document.title = `${page.title || "Invitation"} | Studio Dezs`;
  invitationRoot.hidden = false;
  statusMessage.hidden = true;
}

async function loadInvitation() {
  if (!token) {
    setStatus("This invitation link is missing its access token.", true);
    return;
  }
  try {
    const result = await StudioDezsBackend.invoke("invitations", { action: "read", token });
    if (!result.page || !Array.isArray(result.page.sections)) {
      throw new Error("The invitation data is incomplete.");
    }
    const rsvpOpen = result.page.rsvpOpen !== false;
    renderPage(result.page, rsvpOpen);
  } catch (error) {
    setStatus(`This invitation could not be loaded: ${error.message}`, true);
  }
}

loadInvitation();
