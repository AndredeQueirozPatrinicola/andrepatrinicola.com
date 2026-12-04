import { readFile, realpath, stat } from "node:fs/promises";
import { basename, extname, isAbsolute, relative, resolve, sep } from "node:path";

const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
const imageTypes = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif" };
const maxImageBytes = 10 * 1024 * 1024;

export class ApiError extends Error {
  constructor(status, body) {
    super(body.message ?? body.error ?? `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

export function createStudioClient({ url, token, mediaDirectory }) {
  if (!url || !token) throw new Error("PORTFOLIO_API_URL and PORTFOLIO_TOKEN are required.");
  const origin = new URL(url);
  const local = origin.protocol === "http:" && loopback.has(origin.hostname);
  if ((!local && origin.protocol !== "https:") || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("PORTFOLIO_API_URL must be an HTTPS origin or a loopback HTTP origin for local development.");
  }

  async function request(method, path, data, extraHeaders, signal) {
    const response = await fetch(`${origin.origin}/integrations/v1${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(data === undefined ? {} : { "content-type": "application/json" }), ...extraHeaders },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(45_000)]) : AbortSignal.timeout(45_000),
    });
    const output = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(response.status, output);
    return output;
  }

  async function uploadImage({ file, alt }, signal) {
    if (!mediaDirectory) throw new Error("Set PORTFOLIO_MEDIA_DIR to a directory containing images you intend to upload.");
    if (isAbsolute(file)) throw new Error("The image path must be relative to PORTFOLIO_MEDIA_DIR.");
    const root = await realpath(mediaDirectory);
    const target = await realpath(resolve(root, file));
    const inside = relative(root, target);
    if (!inside || isAbsolute(inside) || inside === ".." || inside.startsWith(`..${sep}`)) {
      throw new Error("The image must be inside PORTFOLIO_MEDIA_DIR.");
    }
    const info = await stat(target);
    const contentType = imageTypes[extname(target).toLowerCase()];
    if (!info.isFile() || info.size < 1 || info.size > maxImageBytes || !contentType) {
      throw new Error("Use a PNG, JPEG, WebP or AVIF file up to 10 MiB.");
    }
    const bytes = await readFile(target);
    if (bytes.length > maxImageBytes) throw new Error("The image exceeds 10 MiB.");
    const { media, upload } = await request("POST", "/media/upload-url", {
      filename: basename(target), contentType, size: bytes.length, alt,
    }, undefined, signal);
    const uploadUrl = new URL(upload.url);
    const allowed = (local && uploadUrl.origin === origin.origin) ||
      (uploadUrl.protocol === "https:" && /^(?:[a-z0-9.-]+\.)?s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com$/i.test(uploadUrl.hostname));
    if (!allowed || uploadUrl.username || uploadUrl.password) throw new Error("The API returned an unexpected image upload destination.");
    const form = new FormData();
    for (const [key, value] of Object.entries(upload.fields)) form.append(key, value);
    form.append("file", new Blob([bytes], { type: contentType }), basename(target));
    const sent = await fetch(uploadUrl, {
      method: "POST", body: form, redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(45_000)]) : AbortSignal.timeout(45_000),
    });
    await sent.body?.cancel();
    if (!sent.ok) throw new Error(`Image upload failed (HTTP ${sent.status}).`);
    return request("POST", `/media/${encodeURIComponent(media.id)}/complete`, undefined, undefined, signal);
  }

  return { request, uploadImage };
}
