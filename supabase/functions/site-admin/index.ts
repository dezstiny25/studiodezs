import {
  errorResponse,
  HttpError,
  jsonResponse,
  optionsResponse,
  readJson,
  requireAuthenticatedAdmin,
  supabaseRequest,
} from "../_shared/common.ts";

const categories = new Set([
  "Event Photography",
  "Event Videography",
  "Same Day Edit / Video Highlights",
  "Corporate Photography",
  "Graphic Design",
  "Branding",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function boundedText(value: unknown, label: string, maxLength: number, required = false): string {
  if (typeof value !== "string") {
    if (required) throw new HttpError(400, `${label} is required.`);
    return "";
  }
  const text = value.trim();
  if ((required && !text) || text.length > maxLength) {
    throw new HttpError(400, `${label} must be ${required ? "non-empty and " : ""}no more than ${maxLength} characters.`);
  }
  return text;
}

function validateImage(value: unknown, label: string): string {
  const image = boundedText(value, label, 2048, true);
  if (/^assets\/(images|graphics|optimized)\//.test(image)) return image;
  try {
    const url = new URL(image);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    // Report one consistent validation error below.
  }
  throw new HttpError(400, `${label} must be a website asset path or an HTTPS image URL.`);
}

function validateProject(value: unknown, index: number) {
  if (!isRecord(value)) throw new HttpError(400, `Project ${index + 1} is invalid.`);
  const id = boundedText(value.id, "Project ID", 80, true);
  const title = boundedText(value.title, "Project title", 120, true);
  const category = boundedText(value.category, "Project category", 60, true);
  if (!categories.has(category)) throw new HttpError(400, `Project “${title}” has an unsupported category.`);
  if (!/^[a-z0-9-]{1,80}$/.test(id)) throw new HttpError(400, `Project “${title}” has an invalid ID.`);
  const description = boundedText(value.description, "Project description", 1000, true);
  const image = validateImage(value.image, `Project “${title}” cover`);
  if (value.images !== undefined && !Array.isArray(value.images)) {
    throw new HttpError(400, `Project “${title}” gallery data is invalid.`);
  }
  const images = Array.isArray(value.images) ? value.images : [];
  if (images.length > 100) throw new HttpError(400, `Project “${title}” has too many gallery images.`);
  const gallery = images.map((item, imageIndex) => validateImage(item, `Project “${title}” image ${imageIndex + 1}`));
  const date = boundedText(value.date, "Project date", 40);
  const client = boundedText(value.client, "Project client", 120);
  const credits = boundedText(value.credits, "Project credits", 200);
  const youtubeUrl = boundedText(value.youtubeUrl, "Project video URL", 500);
  if (youtubeUrl) {
    let url: URL;
    try {
      url = new URL(youtubeUrl);
    } catch {
      throw new HttpError(400, `Project “${title}” has an invalid video URL.`);
    }
    if (url.protocol !== "https:" || !["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com"].includes(url.hostname)) {
      throw new HttpError(400, `Project “${title}” video must use YouTube.`);
    }
  }
  if (value.featured !== undefined && typeof value.featured !== "boolean") {
    throw new HttpError(400, `Project “${title}” featured status is invalid.`);
  }
  return {
    id,
    title,
    category,
    description,
    image,
    images: gallery,
    date,
    client,
    credits,
    youtubeUrl,
    featured: value.featured !== false,
  };
}

function validateContacts(value: unknown) {
  if (!isRecord(value)) throw new HttpError(400, "Studio contact details are invalid.");
  const facebook = boundedText(value.facebook, "Facebook URL", 500, true);
  let facebookUrl: URL;
  try {
    facebookUrl = new URL(facebook);
  } catch {
    throw new HttpError(400, "Enter a valid Facebook URL.");
  }
  if (facebookUrl.protocol !== "https:" ||
    (facebookUrl.hostname !== "facebook.com" && !facebookUrl.hostname.endsWith(".facebook.com"))) {
    throw new HttpError(400, "Enter a valid HTTPS Facebook URL.");
  }
  const email = boundedText(value.email, "Studio email", 254, true);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid studio email.");
  const phone = boundedText(value.phone, "Studio phone", 40, true);
  return { facebook: facebookUrl.href, email, phone };
}

function optionalText(value: unknown, label: string, maxLength: number): string {
  return boundedText(value, label, maxLength);
}

async function publicSiteContent() {
  const rows = await supabaseRequest(
    "/rest/v1/site_content?select=projects,contacts&id=eq.primary&limit=1",
  ) as Array<{ projects: unknown; contacts: unknown }>;
  return rows[0] || { projects: null, contacts: null };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "POST") return jsonResponse({ error: "Use POST for this endpoint." }, 405);

  try {
    const body = await readJson(request);

    if (body.action === "public-read") {
      return jsonResponse(await publicSiteContent());
    }

    if (body.action === "submit-inquiry") {
      const name = boundedText(body.name, "Name", 120, true);
      const email = boundedText(body.email, "Email", 254, true);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
      const phone = optionalText(body.phone, "Phone", 40);
      const company = optionalText(body.company, "Company", 120);
      const service = boundedText(body.service, "Service", 60, true);
      if (!["Photography", "Videography", "Graphic Design", "Multiple Services"].includes(service)) {
        throw new HttpError(400, "Choose a valid service.");
      }
      const date = optionalText(body.date, "Event date", 10);
      if (date) {
        const parsedDate = new Date(`${date}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          Number.isNaN(parsedDate.getTime()) ||
          parsedDate.toISOString().slice(0, 10) !== date) {
          throw new HttpError(400, "Enter a valid event date.");
        }
      }
      const location = optionalText(body.location, "Event location", 160);
      const budget = optionalText(body.budget, "Budget", 100);
      const message = boundedText(body.message, "Project details", 4000, true);
      const rows = await supabaseRequest("/rest/v1/site_inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({
          name,
          email,
          phone,
          company,
          service,
          event_date: date || null,
          location,
          budget,
          message,
        }),
      }) as Array<{ id: string }>;
      if (!rows.length) throw new HttpError(502, "The inquiry was not saved.");
      return jsonResponse({ ok: true, id: rows[0].id }, 201);
    }

    const admin = await requireAuthenticatedAdmin(request);

    if (body.action === "admin-check") {
      return jsonResponse({ ok: true, id: admin.id, email: admin.email || "" });
    }

    if (body.action === "save-site-content") {
      if (!Array.isArray(body.projects) || body.projects.length > 200) {
        throw new HttpError(400, "Project data must be a list of no more than 200 projects.");
      }
      const projects = body.projects.map(validateProject);
      const contacts = validateContacts(body.contacts);
      await supabaseRequest("/rest/v1/site_content?on_conflict=id", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          id: "primary",
          projects,
          contacts,
          updated_at: new Date().toISOString(),
          updated_by: admin.id,
        }),
      });
      return jsonResponse({ ok: true });
    }

    if (body.action === "list-inquiries") {
      const rows = await supabaseRequest(
        "/rest/v1/site_inquiries?select=id,name,email,phone,company,service,event_date,location,budget,message,status,created_at&order=created_at.desc&limit=1000",
      ) as Array<Record<string, unknown>>;
      return jsonResponse({
        inquiries: rows.map(({ event_date, ...row }) => ({ ...row, date: event_date || "" })),
      });
    }

    if (body.action === "update-inquiry") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        throw new HttpError(400, "The inquiry ID is invalid.");
      }
      if (body.status !== "new" && body.status !== "read") {
        throw new HttpError(400, "Choose a valid inquiry status.");
      }
      const rows = await supabaseRequest(`/rest/v1/site_inquiries?id=eq.${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ status: body.status }),
      }) as unknown[];
      if (!rows.length) throw new HttpError(404, "This inquiry could not be found.");
      return jsonResponse({ ok: true });
    }

    if (body.action === "delete-inquiry") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        throw new HttpError(400, "The inquiry ID is invalid.");
      }
      const rows = await supabaseRequest(`/rest/v1/site_inquiries?id=eq.${id}`, {
        method: "DELETE",
        headers: { Prefer: "return=representation" },
      }) as unknown[];
      if (!rows.length) throw new HttpError(404, "This inquiry could not be found.");
      return jsonResponse({ ok: true });
    }

    throw new HttpError(400, "Unsupported site admin action.");
  } catch (error) {
    return errorResponse(error);
  }
});
