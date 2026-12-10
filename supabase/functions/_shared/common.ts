const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

export function optionsResponse(): Response {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new HttpError(400, "A JSON object is required.");
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "The request body must be valid JSON.");
  }
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function requireAuthenticatedAdmin(request: Request): Promise<{ id: string; email?: string }> {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) throw new HttpError(401, "Sign in with an admin account to continue.");

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const apiKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !apiKey) {
    throw new HttpError(503, "Supabase authentication is not configured.");
  }

  let userResponse: Response;
  try {
    userResponse = await fetch(`${projectUrl.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: { apikey: apiKey, Authorization: `Bearer ${match[1]}` },
    });
  } catch {
    throw new HttpError(502, "Could not verify the admin session with Supabase Auth.");
  }
  if (!userResponse.ok) throw new HttpError(401, "Your admin session has expired. Sign in again.");

  const user = await userResponse.json();
  if (!user || typeof user.id !== "string") {
    throw new HttpError(401, "Supabase Auth returned an invalid user session.");
  }
  const params = new URLSearchParams({
    select: "user_id",
    user_id: `eq.${user.id}`,
    limit: "1",
  });
  const admins = await supabaseRequest(`/rest/v1/site_admins?${params}`) as Array<{ user_id: string }>;
  if (!admins.length) throw new HttpError(403, "This account is not authorized to administer the site.");
  return { id: user.id, email: typeof user.email === "string" ? user.email : undefined };
}

export async function supabaseRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !serviceKey) {
    throw new HttpError(503, "Supabase server secrets are not configured.");
  }
  const headers = new Headers(init.headers);
  headers.set("apikey", serviceKey);
  headers.set("Authorization", `Bearer ${serviceKey}`);
  const response = await fetch(`${projectUrl.replace(/\/+$/, "")}${path}`, {
    ...init,
    headers,
  });
  const text = await response.text();
  let result: unknown = null;
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      if (!response.ok) throw new HttpError(502, "Supabase returned an unreadable error.");
      return text;
    }
  }
  if (!response.ok) {
    const detail =
      result && typeof result === "object" && "message" in result
        ? String(result.message)
        : `Supabase request failed (${response.status}).`;
    throw new HttpError(502, detail);
  }
  return result;
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    if (error.status >= 500) console.error(error.message);
    return jsonResponse({ error: error.message }, error.status);
  }
  console.error(error);
  return jsonResponse({ error: "The request could not be completed." }, 500);
}
