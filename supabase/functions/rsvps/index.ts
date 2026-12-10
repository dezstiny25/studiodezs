import {
  errorResponse,
  HttpError,
  jsonResponse,
  optionsResponse,
  readJson,
  sha256,
  supabaseRequest,
} from "../_shared/common.ts";

type InvitationRow = {
  id: string;
  page: {
    sections?: Array<{
      type?: string;
      customFields?: Array<{
        id?: string;
        label?: string;
        required?: boolean;
      }>;
    }>;
  };
};

async function findInvitation(token: string, tokenColumn: "public_token_hash" | "client_token_hash") {
  if (token.length < 40 || token.length > 200) throw new HttpError(400, "The access link is invalid.");
  const params = new URLSearchParams({
    select: "id,page",
    [tokenColumn]: `eq.${await sha256(token)}`,
    limit: "1",
  });
  const rows = await supabaseRequest(`/rest/v1/invitations?${params}`) as InvitationRow[];
  if (!rows.length) throw new HttpError(404, "This RSVP link is not available.");
  return rows[0];
}

async function listResponses(invitationId: string) {
  const allResponses: unknown[] = [];
  for (let offset = 0; ; offset += 1000) {
    const params = new URLSearchParams({
      select: "id,guest_name,guest_email,attendance,guest_count,answers,message,created_at",
      invitation_id: `eq.${invitationId}`,
      order: "created_at.desc",
    });
    const rows = await supabaseRequest(`/rest/v1/rsvps?${params}`, {
      headers: { Range: `${offset}-${offset + 999}`, "Range-Unit": "items" },
    }) as unknown[];
    allResponses.push(...rows);
    if (rows.length < 1000) return allResponses;
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "POST") return jsonResponse({ error: "Use POST for this endpoint." }, 405);

  try {
    const body = await readJson(request);
    if (typeof body.token !== "string") throw new HttpError(400, "An access token is required.");

    if (body.action === "list") {
      const invitation = await findInvitation(body.token, "client_token_hash");
      const responses = await listResponses(invitation.id);
      const questions = (invitation.page.sections || [])
        .filter((section) => section.type === "rsvp")
        .flatMap((section) => section.customFields || [])
        .filter((field) => field.id && field.label)
        .map((field) => ({ id: field.id, label: field.label }));
      return jsonResponse({
        eventTitle: invitation.page.title || "RSVP overview",
        questions,
        responses,
      });
    }

    if (body.action === "submit") {
      const invitation = await findInvitation(body.token, "public_token_hash");
      if (invitation.page.rsvpOpen === false) {
        throw new HttpError(409, "RSVPs are closed for this event.");
      }
      const sections = invitation.page.sections || [];
      const rsvpSections = sections.filter((section) => section.type === "rsvp");
      if (!rsvpSections.length) throw new HttpError(409, "RSVPs are not enabled for this invitation.");

      const guestName = typeof body.name === "string" ? body.name.trim() : "";
      const guestEmail = typeof body.email === "string" ? body.email.trim() : "";
      const attendance = body.attendance;
      if (!guestName || guestName.length > 160) throw new HttpError(400, "Enter a name of 1–160 characters.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail) || guestEmail.length > 254) {
        throw new HttpError(400, "Enter a valid email address.");
      }
      if (attendance !== "accepts" && attendance !== "declines") {
        throw new HttpError(400, "Choose whether you can attend.");
      }
      const guestCount = Number(body.guestCount ?? 1);
      if (!Number.isInteger(guestCount) || guestCount < 0 || guestCount > 50) {
        throw new HttpError(400, "Guest count must be between 0 and 50.");
      }
      const answers =
        body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
          ? body.answers as Record<string, unknown>
          : {};
      for (const section of rsvpSections) {
        for (const field of section.customFields || []) {
          if (field.required && field.id && !String(answers[field.id] ?? "").trim()) {
            throw new HttpError(400, `Please answer “${field.label || "the required question"}”.`);
          }
        }
      }
      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (message.length > 2000) throw new HttpError(400, "The message must be 2,000 characters or fewer.");
      const answerJson = JSON.stringify(answers);
      if (answerJson.length > 12000) throw new HttpError(400, "The custom answers are too long.");

      await supabaseRequest("/rest/v1/rsvps", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          invitation_id: invitation.id,
          guest_name: guestName,
          guest_email: guestEmail,
          attendance,
          guest_count: attendance === "accepts" ? guestCount : 0,
          answers,
          message,
        }),
      });
      return jsonResponse({ ok: true });
    }

    throw new HttpError(400, "Unsupported RSVP action.");
  } catch (error) {
    return errorResponse(error);
  }
});
