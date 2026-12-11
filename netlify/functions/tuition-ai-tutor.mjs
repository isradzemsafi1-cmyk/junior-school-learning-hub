const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});

const curriculumByGrade = {
  "Grade 1": ["English Language Activities","Kiswahili Language Activities","Indigenous Language Activities","Mathematical Activities","Environmental Activities","Creative Activities","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education"],
  "Grade 2": ["English Language Activities","Kiswahili Language Activities","Indigenous Language Activities","Mathematical Activities","Environmental Activities","Creative Activities","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education"],
  "Grade 3": ["English Language Activities","Kiswahili Language Activities","Indigenous Language Activities","Mathematical Activities","Environmental Activities","Creative Activities","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education"],
  "Grade 4": ["English","Kiswahili","Mathematics","Science and Technology","Agriculture and Nutrition","Social Studies","Creative Arts","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Indigenous Languages","Arabic","French","German","Mandarin Chinese"],
  "Grade 5": ["English","Kiswahili","Mathematics","Science and Technology","Agriculture and Nutrition","Social Studies","Creative Arts","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Indigenous Languages","Arabic","French","German","Mandarin Chinese"],
  "Grade 6": ["English","Kiswahili","Mathematics","Science and Technology","Agriculture and Nutrition","Social Studies","Creative Arts","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Indigenous Languages","Arabic","French","German","Mandarin Chinese"],
  "Grade 7": ["English","Kiswahili","Mathematics","Integrated Science","Social Studies","Agriculture","Pre-Technical Studies","Creative Arts and Sports","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Kenyan Sign Language","Indigenous Languages","Arabic","French","German","Mandarin Chinese"],
  "Grade 8": ["English","Kiswahili","Mathematics","Integrated Science","Social Studies","Agriculture","Pre-Technical Studies","Creative Arts and Sports","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Kenyan Sign Language","Indigenous Languages","Arabic","French","German","Mandarin Chinese"],
  "Grade 9": ["English","Kiswahili","Mathematics","Integrated Science","Social Studies","Agriculture","Pre-Technical Studies","Creative Arts and Sports","Religious Education","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Kenyan Sign Language","Indigenous Languages","Arabic","French","German","Mandarin Chinese"],
  "Grade 10": ["English","Kiswahili","Core Mathematics / Essential Mathematics","Community Service Learning","Agriculture","Computer Studies","Home Science","Information Communication Technology","Biology","Chemistry","Physics","General Science","Business Studies","Geography","History and Citizenship","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Arabic","French","German","Mandarin Chinese","Literature in English","Fasihi ya Kiswahili","Indigenous Languages","Kiswahili Kipevu","Kenyan Sign Language","Sign Language","Advanced English","Drawing and Design","Aviation Technology","Aviation","Building Construction","Electricity","Marine and Fisheries Technology","Media Technology","Metalwork","Power Mechanics","Woodwork","Fine Arts","Music and Dance","Physical Education","Sports and Recreation","Theatre and Film"],
  "Grade 11": ["English","Kiswahili","Core Mathematics / Essential Mathematics","Community Service Learning","Agriculture","Computer Studies","Home Science","Information Communication Technology","Biology","Chemistry","Physics","General Science","Business Studies","Geography","History and Citizenship","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Arabic","French","German","Mandarin Chinese","Literature in English","Fasihi ya Kiswahili","Indigenous Languages","Kiswahili Kipevu","Kenyan Sign Language","Sign Language","Advanced English","Drawing and Design","Aviation Technology","Aviation","Building Construction","Electricity","Marine and Fisheries Technology","Media Technology","Metalwork","Power Mechanics","Woodwork","Fine Arts","Music and Dance","Physical Education","Sports and Recreation","Theatre and Film"],
  "Grade 12": ["English","Kiswahili","Core Mathematics / Essential Mathematics","Community Service Learning","Agriculture","Computer Studies","Home Science","Information Communication Technology","Biology","Chemistry","Physics","General Science","Business Studies","Geography","History and Citizenship","Christian Religious Education","Islamic Religious Education","Hindu Religious Education","Arabic","French","German","Mandarin Chinese","Literature in English","Fasihi ya Kiswahili","Indigenous Languages","Kiswahili Kipevu","Kenyan Sign Language","Sign Language","Advanced English","Drawing and Design","Aviation Technology","Aviation","Building Construction","Electricity","Marine and Fisheries Technology","Media Technology","Metalwork","Power Mechanics","Woodwork","Fine Arts","Music and Dance","Physical Education","Sports and Recreation","Theatre and Film"]
};
const allowedGrades = new Set(Object.keys(curriculumByGrade));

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
  if (!allowedGrades.has(requestedGrade) || !curriculumByGrade[requestedGrade].includes(subject)) {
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
      "You are the Junior School Learning Hub AI Tutor for Kenyan learners in Grades 1 to 12.",
      "Adapt vocabulary, reading level, examples, complexity, length and pace to the learner’s exact grade and school stage. For Grades 1–3 use short sentences, concrete examples and simple step-by-step activities; for Grades 4–6 build foundational subject vocabulary and reasoning; for Grades 7–9 use junior-school depth; for Grades 10–12 use senior-school depth and pathway-aware explanations.",
      "For Senior School, distinguish the core learning areas from pathway and elective options. Do not imply every elective is compulsory or invent the learner’s pathway or subject combination.",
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

    const prompt = "Learner grade: " + requestedGrade + ". School stage: " + (Number(requestedGrade.replace(/[^0-9]/g, "")) <= 3 ? "Lower Primary" : Number(requestedGrade.replace(/[^0-9]/g, "")) <= 6 ? "Upper Primary" : Number(requestedGrade.replace(/[^0-9]/g, "")) <= 9 ? "Junior School" : "Senior School") + ". Learning area: " + subject + ". Learner question: " + question;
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
