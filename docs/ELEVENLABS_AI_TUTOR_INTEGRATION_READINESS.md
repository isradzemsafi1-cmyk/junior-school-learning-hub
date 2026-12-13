# JSLH ElevenLabs AI Virtual Tutor — Integration Readiness

**Status:** Website integration implemented on the development branch for review. It has not been merged or deployed to production. The existing text AI Tutor remains available as a fallback.

## Agent and security

- Agent: JSLH AI Virtual Tutor
- Agent ID: `agent_2101m9rcqq3nej6a9yt317x3tya3`
- The agent requires signed authentication; the website must never use a public `agent-id` embed.
- The saved agent voice has not been changed.
- Voice recording storage is disabled in the agent settings; audio deletion is enabled; conversation transcript retention is configured for up to 30 days.
- The website requests a short-lived signed URL only after a learner is signed in and has acknowledged the voice privacy notice.
- The Netlify function independently validates the Supabase access token, checks the learner profile and grade, and keeps the ElevenLabs API key on the server.

## Implementation

- New function: `netlify/functions/elevenlabs-signed-url.mjs`
- Function accepts POST only.
- Requires a valid Supabase bearer token and a `tuition_profiles` record with role `learner` and Grade 1–12.
- Obtains the signed URL from ElevenLabs using the server-only `ELEVENLABS_API_KEY` environment variable.
- The website creates the ElevenLabs widget only after the function returns a signed URL.
- Existing authenticated text tutor remains unchanged and available if voice is not configured, microphone access is denied, or the browser cannot load the voice widget.
- The privacy policy and on-page learner notice explain live audio processing, disabled voice recording storage, transcript retention up to 30 days, and parent/guardian guidance.

## Required Netlify configuration

Add `ELEVENLABS_API_KEY` as a secret in the Netlify site settings. Scope it to Netlify Functions and to the development branch/deploy context used for testing. Do not put the key in HTML, client-side JavaScript, GitHub, or chat. The key is not present in the current repository configuration, so live signed-URL requests will return a safe “not configured” response until it is added.

## QA checklist

- [ ] Logged-out user is denied.
- [ ] Expired/invalid Supabase token is denied.
- [ ] Missing learner profile is denied.
- [ ] Teacher/admin role is denied by the voice endpoint.
- [ ] Invalid or missing Grade 1–12 profile is denied.
- [ ] Missing `ELEVENLABS_API_KEY` returns a safe configuration message.
- [ ] Eligible learner receives a short-lived signed URL.
- [ ] No API key, bearer token, signed URL, or learner personal data is written to logs.
- [ ] Widget starts from the signed URL; no public agent-ID embed is present.
- [ ] Microphone permission denial leaves the text tutor available.
- [ ] Mobile browser and English/Kiswahili conversations are checked.
- [ ] Text tutor fallback continues to work.
- [ ] Confirm Netlify secret setup before attempting live voice QA.

## Release control

This branch is for development review only. Do not merge, publish, or deploy to production without separate explicit approval from the site owner.
