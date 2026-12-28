/**
 * Verifies that streamed tool-call identity (`id` / `name`) survives later
 * deltas that re-send the field empty or null, using the INSTALLED
 * @deepseek-ai/dsh-llm-deepseek build (no source copy, no re-implementation).
 *
 * Run: node verify-toolcall-identity.mjs
 */
const PKG = "file:///D:/npm-cache/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-llm-deepseek/lib/index.js";

const { DeepSeekAdapter } = await import(PKG);

function sseResponse(chunks) {
  const body = chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n";
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function makeAdapter(chunks) {
  globalThis.fetch = async () => sseResponse(chunks);
  const connection = {
    baseURL: "http://127.0.0.1:1/v1",
    models: [],
    defaults: {},
    streamIdleTimeoutMs: 30_000,
    filesApiTimeoutMs: 30_000,
    maxRequestFilesBytes: 1_000_000,
    maxInlineRequestImageBytes: 1_000_000,
    maxImagesPerRequest: 4,
    imageOffloadByteQuantum: 1024,
    inlineImageOffloadByteQuantum: 1024,
    imageOffloadCountQuantum: 1,
  };
  return new DeepSeekAdapter({
    options: () => connection,
    resolveApiKey: async () => "test-key",
    resolveUserId: () => "test-user",
    prepareExtensions: async () => ({ fields: {}, accept: async () => {} }),
  });
}

async function run(label, chunks) {
  const adapter = makeAdapter(chunks);
  const blocks = [];
  for await (const chunk of adapter.stream({
    model: "deepseek-chat",
    messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
  })) {
    if (chunk.type === "block-end") blocks.push(chunk.block);
  }
  const call = blocks.find((b) => b.type === "tool-call");
  console.log(`\n=== ${label} ===`);
  console.log("tool-call block:", JSON.stringify(call, null, 2));
  return call;
}

const ok = [];
function check(name, actual, expected) {
  const pass = actual === expected;
  ok.push(pass);
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}: ${JSON.stringify(actual)}${pass ? "" : ` (expected ${JSON.stringify(expected)})`}`);
}

// A: identity first, then empty-string re-send, then null re-send (the reported bug shape)
const a = await run("A: name/id first, later deltas empty-string + null", [
  { choices: [{ delta: { tool_calls: [{ index: 0, id: "call_abc", function: { name: "pwsh", arguments: "" } }] } }] },
  { choices: [{ delta: { tool_calls: [{ index: 0, id: "", function: { name: "", arguments: '{"command":"echo hi"}' } }] } }] },
  { choices: [{ delta: { tool_calls: [{ index: 0, id: null, function: { name: null, arguments: "" } }] }, finish_reason: "tool_calls" }] },
]);
check("A.id", a?.id, "call_abc");
check("A.name", a?.name, "pwsh");
check("A.arguments", a?.arguments, '{"command":"echo hi"}');

// B: empty identity first (gateway preamble), real identity second
const b = await run("B: empty identity first, real identity second", [
  { choices: [{ delta: { tool_calls: [{ index: 0, id: "", function: { name: "", arguments: "" } }] } }] },
  { choices: [{ delta: { tool_calls: [{ index: 0, id: "call_xyz", function: { name: "read", arguments: "{}" } }] }, finish_reason: "tool_calls" }] },
]);
check("B.id", b?.id, "call_xyz");
check("B.name", b?.name, "read");

console.log(`\n${ok.every(Boolean) ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED"} (${ok.filter(Boolean).length}/${ok.length})`);
process.exit(ok.every(Boolean) ? 0 : 1);
