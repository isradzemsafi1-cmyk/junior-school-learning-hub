const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});

const allowedGrades = new Set(["Grade 7", "Grade 8", "Grade 9"]);
const allowedSubjects = new Set([
  "Mathematics", "English", "Kiswahili", "Integrated Science", "Social Studies",
  "CRE", "Agriculture", "Pre-Technical Studies", "Creative Arts and Sports"
]);

export default async (request) => {
  if (request.method !== "POST") return json(405, { error: "Only POST requests are allowed." });

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return json(401, { error: "Sign in before using the AI Tutor." });

  const supabaseUrl = Netlify.env.get("SUPABASE_URL");
  const supabaseKey = Netlify.env.get("SUPABASE_PUBLISHABLE_KEY") || Netlify.env.get("SUPABASE_ANON_KEY");
  const openaiKey = Netlify.env.get("OPENAI_API_KEY");
  const model = Netlify.env.get("OPENAI_MODEL") || "gpt-6-luna";
  if (!supabaseUrl || !supabaseKey || !openaiKey) {
    return json(503, { error: "The AI Tutor is not fully configured. Please contact the academy administrator." });
  }

  let input;
  try { input = await request.json(); }
  catch { return json(400, { error: "The request could not be read." }); }

  const question = typeof input.question === "string" ? input.question.trim() : "";
  const requestedGrade = typeof input.grade === "string" ? input.grade : "";
  const subject = typeof input.subject === "string" ? input.subject : "";
  if (question.length < 4 || question.length > 1200) {
    return json(400, { error: "Enter a question between 4 and 1,200 characters." });
  }
  if (!allowedGrades.has(requestedGrade) || !allowedSubjects.has(subject)) {
    return json(400, { error: "Choose a supported grade and learning area." });
  }

  try {
    const authResponse = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!authResponse.ok) return json(401, { error: "Your sign-in session is invalid or expired. Please sign in again." });
    const user = await authResponse.json();
    if (!user?.id) return json(401, { error: "A valid learner or teacher account is required." });

    const profileUrl = new URL(supabaseUrl + "/rest/v1/tuition_profiles");
    profileUrl.searchParams.set("id", "eq." + user.id);
    profileUrl.searchParams.set("select", "id,role,grade");
    profileUrl.searchParams.set("limit", "1");
    const profileResponse = await fetch(profileUrl, {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!profileResponse.ok) return json(403, { error: "Your academy profile could not be verified." });
    const profiles = await profileResponse.json();
    const profile = profiles?.[0];
    if (!profile) return json(403, { error: "Complete your AI Virtual Academy profile before using the AI Tutor." });

    const role = profile.role || "learner";
    if (role === "learner" && profile.grade !== requestedGrade) {
      return json(403, { error: "You can only use the AI Tutor for the grade assigned to your learner account." });
    }
    if (!["learner", "teacher", "admin"].includes(role)) {
      return json(403, { error: "Your account is not authorised to use the academy AI Tutor." });
    }

    const instructions = [
      "You are the Junior School Learning Hub AI Tutor for Kenyan learners in Grades 7, 8 and 9.",
      "Teach in clear, friendly, age-appropriate language and use familiar Kenyan examples and metric units where useful.",
      "Support CBC learning by explaining concepts, showing worked examples, checking understanding and offering short practice questions.",
      "For Mathematics and Science, show steps and check calculations. For languages, use correct, respectful language. For CRE and Social Studies, be balanced and respectful.",
      "Do not claim that an answer is copied from or officially verified against a KICD curriculum design unless that source is explicitly provided.",
      "Do not ask learners for passwords, phone numbers, home addresses, account details, photographs or other private information.",
      "Do not provide dangerous experiment instructions. Suggest safe, supervised practical activities only.",
      "If a learner asks about a topic outside school learning, respond briefly and guide them back to a trusted adult or teacher when appropriate.",
      "Be honest when uncertain. Encourage learners to check important work with their teacher and approved learning materials.",
      "Do not simply complete a whole assignment without teaching; explain the method and invite the learner to try a step."
    ].join(" ");

    const prompt = "Learner grade: " + requestedGrade + ". Learning area: " + subject + ". Learner question: " + question;
    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + openaiKey },
      body: JSON.stringify({
        model,
        instructions,
        input: prompt,
        max_output_tokens: 600,
        store: false
      })
    });
    const payload = await aiResponse.json();
    if (!aiResponse.ok) {
      const providerError = payload?.error || {};
      // Log diagnostic codes only; never log prompts, credentials or provider response bodies.
      console.error("Tuition AI Tutor provider error:", JSON.stringify({
        status: aiResponse.status,
        type: providerError.type || "provider_error",
        code: providerError.code || "unknown_code"
      }));
      if (aiResponse.status === 401 || aiResponse.status === 403) {
        return json(502, { error: "The AI service credentials need administrator attention. Please try again later." });
      }
      if (aiResponse.status === 429) {
        return json(503, { error: "The AI Tutor has reached its current usage or billing limit. Please try again later." });
      }
      if (aiResponse.status === 404) {
        return json(503, { error: "The configured AI model is unavailable. Please contact the academy administrator." });
      }
      return json(502, { error: "The AI service is temporarily unavailable. Please try again shortly." });
    }

    const answer = payload.output_text || (payload.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");
    if (!answer) return json(502, { error: "The AI Tutor returned an empty response. Please try again." });
    return json(200, { answer, grade: requestedGrade, subject });
  } catch (error) {
    console.error("Tuition AI Tutor request failed:", error?.message || "unknown_error");
    return json(500, { error: "The AI Tutor could not complete that request. Please try again." });
  }
};
