import {
  errorResponse,
  HttpError,
  jsonResponse,
  optionsResponse,
  requireAuthenticatedAdmin,
} from "../_shared/common.ts";

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return optionsResponse();
  if (request.method !== "POST") return jsonResponse({ error: "Use POST for this endpoint." }, 405);

  try {
    await requireAuthenticatedAdmin(request);
    const projectUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!projectUrl || !serviceKey) throw new HttpError(503, "Supabase server secrets are not configured.");

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose an image to upload.");
    if (!allowedTypes.has(file.type)) throw new HttpError(415, "Use a JPEG, PNG, WebP, GIF, or AVIF image.");
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      throw new HttpError(413, "Images must be smaller than 5 MB.");
    }

    const extension = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${crypto.randomUUID()}.${extension}`;
    const response = await fetch(
      `${projectUrl.replace(/\/+$/, "")}/storage/v1/object/invitation-media/${path}`,
      {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": file.type,
          "x-upsert": "false",
        },
        body: file,
      },
    );
    if (!response.ok) {
      const detail = await response.text();
      console.error("Supabase image upload failed:", detail);
      throw new HttpError(502, "Supabase could not store this image.");
    }

    const url = `${projectUrl.replace(/\/+$/, "")}/storage/v1/object/public/invitation-media/${path}`;
    return jsonResponse({ url });
  } catch (error) {
    return errorResponse(error);
  }
});
