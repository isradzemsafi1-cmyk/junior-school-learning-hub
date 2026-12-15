# SOMA AI Learning Assistant

## Architecture
- Browser widget: `/assets/js/soma-ai-chat.js`
- AI gateway: Supabase Edge Function `soma-ai-chat`
- Model: Google Gemini API, default `gemini-3.8-flash`
- API key: server-side Supabase Edge Function secret `GEMINI_API_KEY`
- Chat history stays in page memory only; no transcripts are saved by the widget.
- Public access for learners, teachers, parents and visitors; no account required.

## One-time owner setup
1. Create a Gemini API key at https://aistudio.google.com/app/apikey.
2. Open https://supabase.com/dashboard/project/hqbqhnhgrgfxpedjzmnm/functions/secrets.
3. Add an Edge Function secret named `GEMINI_API_KEY`, paste the key and save.
4. Never place the Gemini key in HTML, JavaScript, GitHub or a public message.
5. Test English and Kiswahili questions on the live website.

## Free-tier and privacy
- Gemini free-tier quotas and limits are controlled by Google and can change. When exhausted, the widget asks visitors to try later and does not enable paid billing.
- Google may use free-tier content to improve its products. The chat window warns visitors not to submit personal or confidential information.
- Best-effort in-memory throttling allows 10 requests per minute per observed client IP per function instance; it is not a global abuse-prevention guarantee.
- The function restricts allowed origins, request size, history length and response size. The Gemini key stays server-side.
- The browser Supabase publishable key is public by design, not a service-role or secret key.

## Deployment
The Supabase Edge Function is deployed separately from the static website. The static site loads the widget from this repository.