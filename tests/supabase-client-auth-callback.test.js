const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const clientSource = fs.readFileSync(
  path.join(__dirname, "..", "supabase", "client.js"),
  "utf8",
);

function createBackend(url) {
  const values = new Map();
  const localStorage = {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
  const location = new URL(url);
  const history = {
    replacedUrl: null,
    replaceState(_state, _title, nextUrl) {
      this.replacedUrl = nextUrl;
      location.hash = "";
    },
  };
  const context = { localStorage, location, history, URLSearchParams };
  context.window = context;
  vm.runInNewContext(clientSource, context);
  return { backend: context.StudioDezsBackend, values, history, location };
}

test("invite callback stores the session and removes credentials from the URL", () => {
  const fragment = new URLSearchParams({
    access_token: "access-token",
    refresh_token: "refresh-token",
    expires_in: "3600",
    expires_at: "1900000000",
    token_type: "bearer",
    type: "invite",
  });
  const app = createBackend(`https://studiodezs.netlify.app/admin/#${fragment}`);

  assert.equal(app.backend.consumeAuthCallback().type, "set-password");
  assert.deepEqual(
    JSON.parse(app.values.get("studiodezsSupabaseAuthSession")),
    {
      access_token: "access-token",
      refresh_token: "refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: 1900000000,
    },
  );
  assert.equal(app.history.replacedUrl, "/admin/");
  assert.equal(app.location.hash, "");
});

test("recovery callback stores a session and enters password setup", () => {
  const fragment = new URLSearchParams({
    access_token: "recovery-access-token",
    refresh_token: "recovery-refresh-token",
    expires_in: "1800",
    type: "recovery",
  });
  const app = createBackend(`https://studiodezs.netlify.app/admin/#${fragment}`);

  assert.equal(app.backend.consumeAuthCallback().type, "set-password");
  assert.equal(
    JSON.parse(app.values.get("studiodezsSupabaseAuthSession")).access_token,
    "recovery-access-token",
  );
  assert.equal(app.location.hash, "");
});

test("expired auth callback returns a clear error without saving a session", () => {
  const fragment = new URLSearchParams({
    error: "access_denied",
    error_code: "otp_expired",
    error_description: "Email link is invalid or has expired",
  });
  const app = createBackend(`https://studiodezs.netlify.app/admin/#${fragment}`);

  assert.equal(
    app.backend.consumeAuthCallback().error,
    "This invitation or password recovery link has expired or was already used. Request a new link.",
  );
  assert.equal(app.values.has("studiodezsSupabaseAuthSession"), false);
  assert.equal(app.history.replacedUrl, "/admin/");
  assert.equal(app.location.hash, "");
});

test("ordinary page fragments are left alone", () => {
  const app = createBackend("https://studiodezs.netlify.app/admin/#login-screen");

  assert.equal(app.backend.consumeAuthCallback(), null);
  assert.equal(app.history.replacedUrl, null);
  assert.equal(app.location.hash, "#login-screen");
});
