# SOMA AI Learning Assistant

## Architecture
- Academy portal tutor: the AI Tutor page inside /tuition-centre/ uses the SOMA AI backend.
- Public website assistant: /assets/js/soma-ai-chat.js provides the floating SOMA AI assistant on other public pages. The floating launcher is suppressed inside the Academy to avoid duplicate chat panels.
- AI gateway: Supabase Edge Function soma-ai-chat.
- Gemini model: gemini-3.5-flash-lite (fixed in the Edge Function).
- API key: server-side Supabase Edge Function secret GEMINI_API_KEY.
- The portal sends a Supabase session token. The Edge Function verifies the token and reads the caller's own tuition_profiles row under RLS. All authenticated account roles may use the portal tutor; learner accounts must have their registered Grade 1–12, while parents, teachers, administrators and future account types may choose a grade for a question or ask general education questions.
- The portal text tutor and voice tutor are available to all signed-in JSLH account holders with a verified profile. The public floating assistant remains separate and follows its own current authentication flow.
- Chat history stays in page memory only; no transcripts are saved by the widget or portal tutor.

## One-time owner setup
1. Create a Gemini API key at https://aistudio.google.com/app/apikey.
2. Open https://supabase.com/dashboard/project/hqbqhnhgrgfxpedjzmnm/functions/secrets.
3. Add an Edge Function secret named GEMINI_API_KEY, paste the key and save.
4. Never place the Gemini key in HTML, JavaScript, GitHub or a public message.
5. In Google AI Studio, confirm that the project is allowed to use the selected model and check its current free-tier rate limits.
6. Test a public visitor question and a signed-in learner question in both English and Kiswahili.

## Free-tier and privacy
- The default model is gemini-3.5-flash-lite, a current Flash-Lite model recommended for new integrations. Google's free-tier availability, quotas and account/project eligibility are controlled by Google and can change; free access is not guaranteed for every project.
- If the Google project is not eligible for the free tier, or its quota is exhausted, the service returns a safe message. The site does not enable paid billing automatically.
- Google may use free-tier content to improve its products. The chat window warns visitors not to submit personal or confidential information.
- Best-effort in-memory throttling allows 10 requests per minute per observed client IP per function instance; it is not a global abuse-prevention guarantee.
- The function restricts allowed origins, request size, history length and response size. The Gemini key stays server-side.
- Portal requests additionally verify the Supabase access token and account role server-side. Learner grade is enforced server-side; other verified roles may select a grade or ask general questions. No service-role or secret Supabase key is exposed to the browser.
- The browser Supabase publishable key is public by design, not a service-role or secret key.

## Deployment
The Supabase Edge Function is deployed separately from the static website. The static site loads the widget from this repository. The Academy's inline SOMA AI chat calls the same Edge Function with its authenticated session.