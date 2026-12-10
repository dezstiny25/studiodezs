(function (global) {
  const CONFIG_KEY = "studiodezsSupabasePublicConfig";
  const SESSION_KEY = "studiodezsSupabaseAuthSession";

  function getConfig() {
    const saved = global.localStorage.getItem(CONFIG_KEY);
    const localConfig = saved ? JSON.parse(saved) : {};
    return {
      ...global.STUDIO_DEZS_SUPABASE_CONFIG,
      ...localConfig,
    };
  }

  function saveLocalConfig(config) {
    global.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  }

  function readSession() {
    const serialized = global.localStorage.getItem(SESSION_KEY);
    return serialized ? JSON.parse(serialized) : null;
  }

  function saveSession(session) {
    global.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    global.localStorage.removeItem(SESSION_KEY);
  }

  function clearAuthCallback() {
    global.history.replaceState(null, "", `${global.location.pathname}${global.location.search}`);
  }

  function consumeAuthCallback() {
    const fragment = global.location.hash;
    if (!fragment || fragment === "#") return null;

    const params = new URLSearchParams(fragment.slice(1));
    const errorCode = params.get("error_code");
    if (params.get("error") || errorCode) {
      clearAuthCallback();
      return {
        error: errorCode === "otp_expired"
          ? "This invitation or password recovery link has expired or was already used. Request a new link."
          : "This account link could not be verified. Request a new link.",
      };
    }

    const type = params.get("type");
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken && !refreshToken && type !== "invite" && type !== "recovery") return null;

    if ((type !== "invite" && type !== "recovery") || !accessToken || !refreshToken) {
      clearAuthCallback();
      return { error: "This account link is invalid. Request a new link." };
    }

    const parsedExpiresIn = Number(params.get("expires_in"));
    const expiresIn = Number.isFinite(parsedExpiresIn) && parsedExpiresIn > 0
      ? parsedExpiresIn
      : 3600;
    const parsedExpiresAt = Number(params.get("expires_at"));
    saveSession({
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: params.get("token_type") || "bearer",
      expires_in: expiresIn,
      expires_at: Number.isFinite(parsedExpiresAt) && parsedExpiresAt > 0
        ? parsedExpiresAt
        : Math.floor(Date.now() / 1000) + expiresIn,
    });
    clearAuthCallback();
    return { type: "set-password" };
  }

  async function authRequest(path, init = {}) {
    const config = getConfig();
    if (!config.url || !config.anonKey) {
      throw new Error("Supabase is not configured. Add the project URL and publishable key in Settings.");
    }
    let response;
    try {
      response = await global.fetch(`${config.url.replace(/\/+$/, "")}/auth/v1/${path}`, {
        ...init,
        headers: {
          apikey: config.anonKey,
          "Content-Type": "application/json",
          ...init.headers,
        },
      });
    } catch (error) {
      throw new Error(`Could not reach Supabase Auth: ${error.message}`);
    }
    const result = await readResponse(response);
    return result;
  }

  async function readResponse(response) {
    const responseText = await response.text();
    let result = {};
    if (responseText) {
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(`Supabase returned an unreadable response (${response.status}).`);
      }
    }
    if (!response.ok) {
      const details = result && typeof result === "object" ? result : {};
      throw new Error(details.msg || details.message || details.error_description || details.error || `Supabase request failed (${response.status}).`);
    }
    return result;
  }

  async function getSession() {
    const session = readSession();
    if (!session || typeof session.refresh_token !== "string") return null;
    if (session.expires_at && session.expires_at > Math.floor(Date.now() / 1000) + 60) return session;

    try {
      const refreshed = await authRequest("token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
      const nextSession = {
        ...refreshed,
        expires_at: refreshed.expires_at || Math.floor(Date.now() / 1000) + Number(refreshed.expires_in || 3600),
      };
      saveSession(nextSession);
      return nextSession;
    } catch (error) {
      clearSession();
      throw error;
    }
  }

  async function signIn(email, password) {
    const result = await authRequest("token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (!result.access_token || !result.refresh_token) throw new Error("Supabase did not return a valid sign-in session.");
    saveSession({
      ...result,
      expires_at: result.expires_at || Math.floor(Date.now() / 1000) + Number(result.expires_in || 3600),
    });
    return result.user;
  }

  async function signOut() {
    try {
      let session = null;
      try {
        session = await getSession();
      } catch (error) {
        console.warn("The saved Supabase session could not be refreshed:", error.message);
      }
      if (session) {
        await authRequest("logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
      }
    } finally {
      clearSession();
    }
  }

  async function getUser() {
    let session = null;
    try {
      session = await getSession();
    } catch (error) {
      console.warn("The saved Supabase session could not be refreshed:", error.message);
    }
    if (!session) return null;
    const config = getConfig();
    const response = await global.fetch(`${config.url.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    return readResponse(response);
  }

  async function updateUser(updates) {
    const session = await getSession();
    if (!session) throw new Error("Your admin session has expired. Sign in again.");
    const user = await authRequest("user", {
      method: "PUT",
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(updates),
    });
    if (user.access_token && user.refresh_token) {
      saveSession({
        ...session,
        ...user,
        expires_at: user.expires_at || Math.floor(Date.now() / 1000) + Number(user.expires_in || 3600),
      });
    }
    return user;
  }

  async function invoke(functionName, body) {
    const config = getConfig();
    if (!config.url || !config.anonKey) {
      throw new Error("Supabase is not configured. Add the project URL and publishable key in Settings.");
    }

    let session = null;
    try {
      session = await getSession();
    } catch (error) {
      console.warn("The saved Supabase session could not be refreshed:", error.message);
    }
    const headers = {
      apikey: config.anonKey,
      Authorization: `Bearer ${session?.access_token || config.anonKey}`,
    };
    const requestBody = body instanceof FormData ? body : JSON.stringify(body);
    if (!(body instanceof FormData)) headers["Content-Type"] = "application/json";

    let response;
    try {
      response = await global.fetch(
        `${config.url.replace(/\/+$/, "")}/functions/v1/${functionName}`,
        { method: "POST", headers, body: requestBody },
      );
    } catch (error) {
      throw new Error(`Could not reach Supabase: ${error.message}`);
    }
    return readResponse(response);
  }

  global.StudioDezsBackend = {
    getConfig,
    saveLocalConfig,
    getSession,
    getUser,
    consumeAuthCallback,
    signIn,
    signOut,
    updateUser,
    invoke,
  };
})(window);
