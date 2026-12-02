export default async (request) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, { error: "Method not allowed." });

  const url = (Netlify.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  const anonKey = Netlify.env.get("SUPABASE_PUBLISHABLE_KEY") || Netlify.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Netlify.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !anonKey || !serviceKey) {
    return reply(503, { error: "Name sign-in is not configured. Please sign in with your email address." });
  }

  try {
    const body = await request.json();
    const fullName = String(body.fullName || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
    const password = String(body.password || "");
    if (fullName.length < 2 || password.length < 8) {
      return reply(400, { error: "Enter your registered full name and password." });
    }

    let matches = [];
    for (let page = 1; page <= 20; page++) {
      const response = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=1000`, {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
      });
      if (!response.ok) return reply(503, { error: "Could not verify the account directory. Please use your email address." });
      const result = await response.json();
      const users = result.users || [];
      matches.push(...users.filter(user =>
        String(user.user_metadata?.full_name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase() === fullName
      ));
      if (users.length < 1000) break;
    }

    const activeMatches = matches.filter(user => user.email && !user.deleted_at);
    if (activeMatches.length !== 1) {
      return reply(401, { error: activeMatches.length > 1
        ? "More than one account uses that full name. Please sign in with your email address."
        : "Name or password not recognised. Check the spelling or use your email address." });
    }

    const signIn = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey },
      body: JSON.stringify({ email: activeMatches[0].email, password })
    });
    const session = await signIn.json();
    if (!signIn.ok) return reply(401, { error: "Name or password not recognised. Check your details and try again." });

    return reply(200, {
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token
      }
    });
  } catch {
    return reply(400, { error: "Unable to complete sign-in. Please try again." });
  }
};
