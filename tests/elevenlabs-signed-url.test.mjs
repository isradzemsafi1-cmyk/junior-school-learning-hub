import test from "node:test";
import assert from "node:assert/strict";
import handler from "../netlify/functions/elevenlabs-signed-url.mjs";

const originalNetlify = globalThis.Netlify;
const originalFetch = globalThis.fetch;
const originalConsoleError = console.error;

function setup({ role = "learner", grade = "Grade 8", apiKey = "test-elevenlabs-key", authOk = true, profileExists = true } = {}) {
  const calls = [];
  globalThis.Netlify = {
    env: {
      get(name) {
        return ({
          SUPABASE_URL: "https://sample.supabase.co",
          SUPABASE_PUBLISHABLE_KEY: "test-supabase-key",
          ELEVENLABS_API_KEY: apiKey
        })[name];
      }
    }
  };
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/auth/v1/user")) {
      return new Response(JSON.stringify(authOk ? { id: "learner-123" } : { message: "invalid" }), { status: authOk ? 200 : 401 });
    }
    if (String(url).includes("/rest/v1/tuition_profiles")) {
      return new Response(JSON.stringify(profileExists ? [{ id: "learner-123", role, grade }] : []), { status: 200 });
    }
    if (String(url).includes("api.elevenlabs.io")) {
      return new Response(JSON.stringify({ signed_url: "https://signed.example/session-token" }), { status: 200 });
    }
    throw new Error("Unexpected outbound request");
  };
  return calls;
}

function request(method = "POST", token = "valid-supabase-token") {
  return new Request("https://example.test/.netlify/functions/elevenlabs-signed-url", {
    method,
    headers: token ? { Authorization: "Bearer " + token } : {}
  });
}

test("rejects methods other than POST", async (t) => {
  setup();
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request("GET"));
  assert.equal(response.status, 405);
});

test("rejects requests without a bearer token", async (t) => {
  const calls = setup();
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request("POST", ""));
  assert.equal(response.status, 401);
  assert.equal(calls.length, 0);
});

test("rejects an invalid Supabase session", async (t) => {
  setup({ authOk: false });
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request());
  assert.equal(response.status, 401);
});

test("fails closed when learner role is missing", async (t) => {
  setup({ role: null });
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request());
  assert.equal(response.status, 403);
});

test("rejects teacher accounts", async (t) => {
  setup({ role: "teacher" });
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request());
  assert.equal(response.status, 403);
});

test("rejects grades outside Grade 1–12", async (t) => {
  setup({ grade: "Grade 13" });
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request());
  assert.equal(response.status, 403);
});

test("returns a safe configuration response when the ElevenLabs key is absent", async (t) => {
  setup({ apiKey: "" });
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request());
  assert.equal(response.status, 503);
});

test("returns a signed URL only after validating an eligible learner", async (t) => {
  const calls = setup();
  t.after(() => { globalThis.Netlify = originalNetlify; globalThis.fetch = originalFetch; });
  const response = await handler(request());
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.signed_url, "https://signed.example/session-token");
  assert.equal(body.grade, "Grade 8");
  const elevenLabsCall = calls.find((call) => call.url.includes("api.elevenlabs.io"));
  assert.equal(elevenLabsCall.options.headers["xi-api-key"], "test-elevenlabs-key");
});
