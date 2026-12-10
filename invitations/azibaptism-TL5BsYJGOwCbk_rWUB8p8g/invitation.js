const rsvpForm = document.querySelector("#rsvp-form");
const rsvpStatus = document.querySelector("#rsvp-status");
const rsvpOpen = StudioDezsSiteData.getRsvpOpen(
  "azibaptism-TL5BsYJGOwCbk_rWUB8p8g",
  true,
);

if (!rsvpOpen) {
  rsvpForm.querySelectorAll("input, textarea, select, button").forEach((control) => {
    control.disabled = true;
  });
  rsvpStatus.textContent = "RSVPs are closed for this event.";
}

rsvpForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!rsvpOpen) return;
  if (!rsvpForm.reportValidity()) return;

  const formData = new FormData(rsvpForm);
  const subject = `RSVP — Azi's Baptism — ${formData.get("name")}`;
  const body = [
    `Name: ${formData.get("name")}`,
    `Email: ${formData.get("email")}`,
    `Response: ${formData.get("attendance")}`,
  ].join("\n");
  const email = StudioDezsSiteData.readContacts().email;
  const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  rsvpStatus.textContent =
    "Your email app should open with your RSVP ready. Send that email to confirm.";
  window.location.href = mailto;
});
