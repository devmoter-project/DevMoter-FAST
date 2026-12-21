import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";

const brotliAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);
const COMPRESSIBLE = /^(?:text\/|image\/svg\+xml|application\/(?:json|javascript|manifest\+json))/;
const MIN_BYTES = 1024;
const MAX_CACHED = 64;

/** The best encoding the client accepts; `q=0` means refused. */
export function negotiateEncoding(header) {
  const accepted = new Map(String(header ?? "").toLowerCase().split(",").map(part => {
    const [name, ...params] = part.trim().split(";");
    const q = params.map(param => param.trim()).find(param => param.startsWith("q="));
    return [name.trim(), q === undefined ? 1 : Number(q.slice(2)) || 0];
  }));
  const q = name => accepted.get(name) ?? accepted.get("*") ?? 0;
  if (q("br") > 0 && q("br") >= q("gzip")) return "br";
  return q("gzip") > 0 ? "gzip" : null;
}

/**
 * Compresses built UI files, each content once. Only for files from dist/:
 * responses that mix secrets with request data must not be compressed (BREACH).
 */
export function createStaticCompressor() {
  const cache = new Map();
  return async function compressStatic(data, contentType, acceptEncoding) {
    if (!COMPRESSIBLE.test(contentType) || data.length < MIN_BYTES) return { body: data, headers: {} };
    const headers = { vary: "Accept-Encoding" };
    const encoding = negotiateEncoding(acceptEncoding);
    if (!encoding) return { body: data, headers };
    const key = `${encoding}:${createHash("sha256").update(data).digest("base64")}`;
    let body = cache.get(key);
    if (!body) {
      body = encoding === "br"
        ? brotliAsync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } })
        : gzipAsync(data);
      body.catch(() => cache.delete(key));
      cache.set(key, body);
      if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value);
    }
    return { body: await body, headers: { ...headers, "content-encoding": encoding } };
  };
}
