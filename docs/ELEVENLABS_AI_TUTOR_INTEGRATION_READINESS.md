# Retired: JSLH ElevenLabs AI Virtual Tutor website integration

**Status:** The Academy website has replaced the old JSLH text and voice tutor panels with SOMA AI. The website no longer calls the ElevenLabs signed-URL endpoint or the former OpenAI-backed tuition AI tutor function.

## What remains unchanged
- The saved ElevenLabs agent configuration and voice were not modified.
- This retirement only removes the old website integration code; it does not delete or publish the saved ElevenLabs agent.
- The Academy now uses the Supabase Edge Function soma-ai-chat for its text tutor.

## Replacement
- Academy page: tuition-centre/index.html
- Public assistant widget: assets/js/soma-ai-chat.js (floating widget suppressed on the Academy page to prevent duplicate chat interfaces).
- Backend: Supabase Edge Function soma-ai-chat.
- Portal calls are authenticated with the Supabase user session and server-side checks against tuition_profiles.