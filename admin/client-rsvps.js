const statusMessage = document.querySelector("#client-status");
const dashboard = document.querySelector("#rsvp-dashboard");
const list = document.querySelector("#rsvp-list");
const searchInput = document.querySelector("#rsvp-search");
const attendanceFilter = document.querySelector("#attendance-filter");
const exportButton = document.querySelector("#export-button");
const token = new URLSearchParams(window.location.search).get("token") || "";
let responses = [];
let questionLabels = new Map();

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.dataset.state = isError ? "error" : "notice";
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not available";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function responseText(response) {
  const answers = response.answers && typeof response.answers === "object"
    ? Object.entries(response.answers).map(([question, answer]) => `${questionLabels.get(question) || question}: ${String(answer)}`)
    : [];
  return [
    response.guest_name,
    response.guest_email,
    response.message,
    ...answers,
  ].join(" ").toLowerCase();
}

function visibleResponses() {
  const query = searchInput.value.trim().toLowerCase();
  const attendance = attendanceFilter.value;
  return responses.filter((response) => {
    const matchesAttendance = attendance === "all" || response.attendance === attendance;
    return matchesAttendance && (!query || responseText(response).includes(query));
  });
}

function renderResponses() {
  const filtered = visibleResponses();
  list.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "client-rsvp-empty";
    empty.textContent = responses.length ? "No replies match those filters." : "No RSVPs have been submitted yet.";
    list.append(empty);
    return;
  }

  filtered.forEach((response) => {
    const card = document.createElement("article");
    card.className = "client-rsvp-card";
    const identity = document.createElement("div");
    const name = document.createElement("h2");
    name.textContent = response.guest_name || "Guest";
    const email = document.createElement("p");
    email.className = "client-rsvp-card__email";
    email.textContent = response.guest_email || "";
    identity.append(name, email);

    const status = document.createElement("span");
    const accepts = response.attendance === "accepts";
    status.className = `client-rsvp-card__status${accepts ? "" : " client-rsvp-card__status--declines"}`;
    status.textContent = accepts ? "Accepts" : "Declines";
    card.append(identity, status);

    const meta = document.createElement("p");
    meta.className = "client-rsvp-card__meta";
    meta.textContent = `${accepts ? `${response.guest_count || 1} attending · ` : ""}Replied ${formatDate(response.created_at)}`;
    card.append(meta);

    const answers = [];
    if (response.message) answers.push(`Message: ${response.message}`);
    if (response.answers && typeof response.answers === "object") {
      Object.entries(response.answers).forEach(([question, answer]) => {
        answers.push(`${questionLabels.get(question) || question}: ${String(answer)}`);
      });
    }
    if (answers.length) {
      const details = document.createElement("p");
      details.className = "client-rsvp-card__answers";
      details.textContent = answers.join("\n");
      card.append(details);
    }
    list.append(card);
  });
}

function updateSummary() {
  const accepted = responses.filter((response) => response.attendance === "accepts");
  const declined = responses.filter((response) => response.attendance === "declines");
  document.querySelector("#total-replies").textContent = String(responses.length);
  document.querySelector("#accepted-count").textContent = String(accepted.length);
  document.querySelector("#declined-count").textContent = String(declined.length);
  document.querySelector("#attending-count").textContent = String(
    accepted.reduce((total, response) => total + Number(response.guest_count || 1), 0),
  );
  renderResponses();
  exportButton.disabled = responses.length === 0;
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function downloadCsv() {
  const rows = [
    ["Name", "Email", "Attendance", "Guest count", "Custom answers", "Message", "Submitted"],
    ...visibleResponses().map((response) => [
      response.guest_name,
      response.guest_email,
      response.attendance,
      response.guest_count,
      Object.entries(response.answers || {})
        .map(([id, answer]) => `${questionLabels.get(id) || id}: ${String(answer)}`)
        .join("; "),
      response.message,
      response.created_at,
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "invitation-rsvps.csv";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function loadResponses() {
  if (!token) {
    setStatus("This client RSVP page needs its unique access token.", true);
    return;
  }
  try {
    const result = await StudioDezsBackend.invoke("rsvps", { action: "list", token });
    responses = Array.isArray(result.responses) ? result.responses : [];
    questionLabels = new Map(
      (Array.isArray(result.questions) ? result.questions : []).map((question) => [question.id, question.label]),
    );
    document.querySelector("#event-title").textContent = result.eventTitle || "RSVP overview";
    document.title = `${result.eventTitle || "RSVP overview"} | Client RSVPs`;
    document.querySelector("#event-summary").textContent =
      `${responses.length} RSVP${responses.length === 1 ? "" : "s"} · Updated just now`;
    dashboard.hidden = false;
    setStatus(responses.length
      ? `${responses.length} RSVP${responses.length === 1 ? "" : "s"} loaded.`
      : "The RSVP list is ready. No responses have arrived yet.");
    updateSummary();
  } catch (error) {
    setStatus(`The RSVP list could not be loaded: ${error.message}`, true);
  }
}

searchInput.addEventListener("input", renderResponses);
attendanceFilter.addEventListener("change", renderResponses);
exportButton.addEventListener("click", downloadCsv);
document.querySelector("#print-button").addEventListener("click", () => window.print());
document.querySelector("#refresh-button").addEventListener("click", loadResponses);
loadResponses();
