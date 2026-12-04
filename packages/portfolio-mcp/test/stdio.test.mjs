import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("discovers editorial tools and sends the expected requests over stdio", async (t) => {
  const id = "1c049dfb-9eec-46b8-a883-be75f98a3dfd";
  const calls = [];
  const directory = await mkdtemp(join(tmpdir(), "portfolio-mcp-"));
  const mediaDirectory = join(directory, "media");
  await mkdir(mediaDirectory);
  await writeFile(join(mediaDirectory, "cover.png"), Buffer.from("iVBORw0KGgo=", "base64"));
  await writeFile(join(directory, "outside.png"), Buffer.from("iVBORw0KGgo=", "base64"));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const api = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    calls.push({ path: req.url, method: req.method, headers: req.headers, body });
    if (req.url === "/signed-upload") {
      res.writeHead(204).end();
      return;
    }
    const response = req.url.endsWith("/upload-url")
      ? { media: { id }, upload: { url: `${origin}/signed-upload`, fields: { key: "fake-signed-image" } } }
      : { id, version: 2 };
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(response));
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  const origin = `http://127.0.0.1:${api.address().port}`;
  const client = new Client({ name: "portfolio-test", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../src/main.mjs", import.meta.url))],
    env: { PORTFOLIO_API_URL: origin, PORTFOLIO_TOKEN: "local-test-token", PORTFOLIO_MEDIA_DIR: mediaDirectory },
    stderr: "pipe",
  });
  t.after(async () => {
    await client.close();
    await new Promise((done) => api.close(done));
  });
  await client.connect(transport);

  const tools = await client.listTools();
  for (const name of ["request_approval", "upload_image", "attach_image", "get_seo", "update_seo", "publish_article", "publish_linkedin"]) {
    assert.ok(tools.tools.some((entry) => entry.name === name), `missing ${name}`);
  }
  assert.deepEqual((await client.listPrompts()).prompts.map(({ name }) => name), ["review-publication"]);

  const rejected = await client.callTool({ name: "upload_image", arguments: { file: "../outside.png" } });
  assert.equal(rejected.isError, true);
  assert.equal(calls.length, 0);
  const uploaded = await client.callTool({ name: "upload_image", arguments: { file: "cover.png", alt: { pt: "Capa" } } });
  assert.equal(uploaded.isError, undefined);
  assert.deepEqual(calls.map(({ path }) => path), [
    "/integrations/v1/media/upload-url", "/signed-upload", `/integrations/v1/media/${id}/complete`,
  ]);
  assert.equal(calls[1].headers.authorization, undefined);
  assert.match(calls[1].body, /fake-signed-image/);
  assert.equal(calls[0].headers.authorization, "Bearer local-test-token");
  assert.deepEqual(JSON.parse(calls[0].body).alt, { pt: "Capa" });

  const approval = await client.callTool({ name: "request_approval", arguments: { id, version: 2, locales: ["pt", "en", "es"] } });
  assert.equal(approval.isError, undefined);
  const request = calls.at(-1);
  assert.equal(request.path, `/integrations/v1/posts/${id}/review`);
  assert.deepEqual(JSON.parse(request.body), { version: 2, locales: ["pt", "en", "es"] });
});
