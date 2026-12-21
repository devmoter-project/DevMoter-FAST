import assert from "node:assert/strict";
import test from "node:test";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { createStaticCompressor, negotiateEncoding } from "../server/static-compression.mjs";

const script = Buffer.from("export const name = 'DevMoter FAST';\n".repeat(2000));

test("encoding negotiation honours q values and wildcards", () => {
  assert.equal(negotiateEncoding("gzip, deflate, br, zstd"), "br");
  assert.equal(negotiateEncoding("gzip"), "gzip");
  assert.equal(negotiateEncoding("br;q=0, gzip"), "gzip");
  assert.equal(negotiateEncoding("br;q=0.5, gzip;q=1.0"), "gzip");
  assert.equal(negotiateEncoding("*"), "br");
  assert.equal(negotiateEncoding("identity"), null);
  assert.equal(negotiateEncoding(undefined), null);
});

test("built text files are compressed once per content", async () => {
  const compress = createStaticCompressor();
  const br = await compress(script, "text/javascript; charset=utf-8", "gzip, br");
  assert.deepEqual(br.headers, { vary: "Accept-Encoding", "content-encoding": "br" });
  assert.ok(br.body.length < script.length / 10);
  assert.deepEqual(brotliDecompressSync(br.body), script);
  assert.equal((await compress(Buffer.from(script), "text/javascript; charset=utf-8", "br")).body, br.body, "reused");

  const gz = await compress(script, "text/css", "gzip");
  assert.equal(gz.headers["content-encoding"], "gzip");
  assert.deepEqual(gunzipSync(gz.body), script);

  const rebuilt = Buffer.concat([script, Buffer.from("// rebuilt")]);
  assert.deepEqual(brotliDecompressSync((await compress(rebuilt, "text/javascript", "br")).body), rebuilt);
});

test("other files and clients get the original bytes", async () => {
  const compress = createStaticCompressor();
  assert.deepEqual(await compress(script, "text/css", undefined), { body: script, headers: { vary: "Accept-Encoding" } });
  assert.deepEqual(await compress(script, "image/png", "br"), { body: script, headers: {} });
  const small = Buffer.from("1;");
  assert.deepEqual(await compress(small, "text/javascript", "br"), { body: small, headers: {} });
});
