import {
  errorResponse,
  HttpError,
  jsonResponse,
  optionsResponse,
  readJson,
  requireAuthenticatedAdmin,
  sha256,
  supabaseRequest,
} from "../_shared/common.ts";

type InvitationRow = {
  id: string;
  slug: string;
  page: Record<string, unknown>;
  updated_at?: string;
};

type InvitationPageRow = Pick<InvitationRow, "id" | "page">;

async function findInvitation(token: string, tokenColumn: "public_token_hash" | "client_token_hash") {
  if (token.length < 40 || token.length > 200) throw new HttpError(400, "The invitation link is invalid.");
  const params = new URLSearchParams({
    select: "id,slug,page",
    [tokenColumn]: `eq.${await sha256(token)}`,
    limit: "1",
  });
  const rows = await supabaseRequest(`/rest/v1/invitations?${params}`) as InvitationRow[];
  if (!rows.length) throw new HttpError(404, "This invitation link is not available.");
  return rows[0];
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "POST") return jsonResponse({ error: "Use POST for this endpoint." }, 405);

  try {
    const body = await readJson(request);
    if (body.action === "publish") {
      await requireAuthenticatedAdmin(request);
      const { slug, publicToken, clientToken, page } = body;
      if (typeof slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(slug)) {
        throw new HttpError(400, "The invitation slug is invalid.");
      }
      if (
        typeof publicToken !== "string" ||
        typeof clientToken !== "string" ||
        publicToken.length < 40 ||
        clientToken.length < 40
      ) {
        throw new HttpError(400, "Invitation access tokens are invalid.");
      }
      if (
        !page ||
        typeof page !== "object" ||
        Array.isArray(page) ||
        !Array.isArray((page as Record<string, unknown>).sections)
      ) {
        throw new HttpError(400, "Invitation template data is invalid.");
      }
      const record = page as Record<string, unknown>;
      if (typeof record.title !== "string" || !record.title.trim() || record.title.length > 120) {
        throw new HttpError(400, "Add an invitation title of 1–120 characters.");
      }
      const params = new URLSearchParams({ on_conflict: "slug" });
      await supabaseRequest(`/rest/v1/invitations?${params}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          slug,
          public_token_hash: await sha256(publicToken),
          client_token_hash: await sha256(clientToken),
          page,
          updated_at: new Date().toISOString(),
        }),
      });
      return jsonResponse({ ok: true, slug });
    }

    if (body.action === "admin-list") {
      await requireAuthenticatedAdmin(request);
      const rows = await supabaseRequest(
        "/rest/v1/invitations?select=id,slug,page,updated_at&order=updated_at.desc&limit=1000",
      ) as InvitationRow[];
      return jsonResponse({
        invitations: rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          title: typeof row.page.title === "string" ? row.page.title : row.slug,
          rsvpOpen: row.page.rsvpOpen !== false,
          updatedAt: row.updated_at || "",
        })),
      });
    }

    if (body.action === "set-rsvp-open") {
      await requireAuthenticatedAdmin(request);
      if (typeof body.slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(body.slug)) {
        throw new HttpError(400, "The invitation slug is invalid.");
      }
      if (typeof body.open !== "boolean") throw new HttpError(400, "Choose whether RSVPs should be open.");
      const params = new URLSearchParams({
        select: "id,page",
        slug: `eq.${body.slug}`,
        limit: "1",
      });
      const rows = await supabaseRequest(`/rest/v1/invitations?${params}`) as InvitationPageRow[];
      if (!rows.length) throw new HttpError(404, "This published invitation could not be found.");
      const invitation = rows[0];
      await supabaseRequest(`/rest/v1/invitations?id=eq.${invitation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          page: { ...invitation.page, rsvpOpen: body.open },
          updated_at: new Date().toISOString(),
        }),
      });
      return jsonResponse({ ok: true, slug: body.slug, rsvpOpen: body.open });
    }

    if (body.action === "read") {
      if (typeof body.token !== "string") throw new HttpError(400, "Invitation token is required.");
      const invitation = await findInvitation(body.token, "public_token_hash");
      return jsonResponse({ slug: invitation.slug, page: invitation.page });
    }

    throw new HttpError(400, "Unsupported invitation action.");
  } catch (error) {
    return errorResponse(error);
  }
});
