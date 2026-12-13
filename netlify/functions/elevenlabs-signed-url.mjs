const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});
const AGENT_ID = "agent_2101m9rcqq3nej6a9yt317x3tya";
const VALID_GRADES = new Set(Array.from({ length: 12 }, (_, index) => "Grade " + (index + 1)));

export default async (request) => {
  if (request.method !== "POST") return json(405, { error: "Only POST requests are allowed." });
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return json(401, { error: "Sign in before starting a voice tutoring session." });

  const supabaseUrl = Netlify.env.get("SUPABASE_URL");
  const supabaseKey = Netlify.env.get("SUPABASE_PUBLISHABLE_KEY") || Netlify.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseKey) return json(503, { error: "Learner authentication is temporarily unavailable. Please use the text tutor." });

  try {
    const authResponse = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!authResponse.ok) return json(401, { error: "Your sign-in session is invalid or expired. Please sign in again." });
    const user = await authResponse.json();
    if (!user?.id) return json(401, { error: "A valid learner account is required." });

    const profileUrl = new URL(supabaseUrl + "/rest/v1/tuition_profiles");
    profileUrl.searchParams.set("id", "eq." + user.id);
    profileUrl.searchParams.set("select", "id,role,grade");
    profileUrl.searchParams.set("limit", "1");
    const profileResponse = await fetch(profileUrl, {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!profileResponse.ok) return json(403, { error: "Your academy learner profile could not be verified." });
    const profiles = await profileResponse.json();
    const profile = profiles?.[0];
    if (!profile) return json(403, { error: "Complete your learner profile before using voice tutoring." });
    const role = profile.role || "learner";
    if (role !== "learner") return json(403, { error: "Voice tutoring is currently available to learner accounts only." });
    if (!VALID_GRADES.has(profile.grade)) return json(403, { error: "Your learner profile must have a valid Grade 1–12 assignment." });

    const elevenLabsKey = Netlify.env.get("ELEVENLABS_API_KEY");
    if (!elevenLabsKey) return json(503, { error: "Voice tutoring is not configured yet. Please use the text tutor while the academy administrator completes setup." });

    const signedUrlResponse = await fetch(
      "https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=" + encodeURIComponent(AGENT_ID),
      { method: "GET", headers: { "xi-api-key": elevenLabsKey } }
    );
    if (!signedUrlResponse.ok) {
      console.error("ElevenLabs signed URL request failed:", signedUrlResponse.status);
      if (signedUrlResponse.status === 401 || signedUrlResponse.status === 403) return json(503, { error: "Voice tutoring needs administrator configuration. Please use the text tutor." });
      if (signedUrlResponse.status === 429) return json(503, { error: "Voice tutoring is temporarily busy. Please try again later or use the text tutor." });
      return json(502, { error: "A secure voice session could not be created. Please use the text tutor." });
    }
    const payload = await signedUrlResponse.json();
    if (!payload?.signed_url || typeof payload.signed_url !== "string") return json(502, { error: "A secure voice session could not be created. Please use the text tutor." });
    return json(200, { signed_url: payload.signed_url, grade: profile.grade });
  } catch (error) {
    console.error("Voice tutor signed URL function failed:", error?.message || "unknown_error");
    return json(500, { error: "The Voice AI Tutor could not start. Please use the text tutor." });
  }
};
