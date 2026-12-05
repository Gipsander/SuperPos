import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../out/", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
};
export async function serveFrontend(req, res, url) {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405);
    res.end();
    return;
  }
  let path;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  if (
    path.includes("\0") ||
    path.includes("\\") ||
    path.split("/").some((p) => p.startsWith("."))
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  const file = resolve(
    root,
    "." + path + (path.endsWith("/") ? "index.html" : ""),
  );
  if (!file.startsWith(resolve(root) + sep)) {
    res.writeHead(404);
    res.end();
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw Error("not file");
    res.setHeader(
      "Content-Type",
      types[extname(file)] || "application/octet-stream",
    );
    res.setHeader(
      "Cache-Control",
      path.startsWith("/_next/static/")
        ? "public,max-age=31536000,immutable"
        : "no-cache",
    );
    res.setHeader("Content-Length", info.size);
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    res.writeHead(200);
    if (req.method === "HEAD") res.end();
    else {
      const stream = createReadStream(file);
      stream.on("error", () => res.destroy());
      stream.pipe(res);
    }
  } catch {
    res.writeHead(404);
    res.end(
      JSON.stringify({ error: "Página no encontrada. Ejecuta npm run build." }),
    );
  }
}
