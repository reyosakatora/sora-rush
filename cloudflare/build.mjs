// Tanam dist/ Sora Rush mabar ke worker.js -> worker-built.js
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "../dist");
const files = {};
for (const file of readdirSync(dist, { recursive: true })) {
  const type = {
    html: "text/html; charset=utf-8",
    txt: "text/plain; charset=utf-8",
    js: "application/javascript",
    css: "text/css",
    glb: "model/gltf-binary",
    woff: "font/woff",
    woff2: "font/woff2",
  }[String(file).split(".").pop()];
  if (type)
    files[file] = [type, gzipSync(readFileSync(join(dist, file))).toString("base64")];
}
if (!files["index.html"]) throw new Error("dist/index.html tidak ada");
const src = readFileSync(join(here, "worker.js"), "utf8");
const built = src.replaceAll("__FILES__", JSON.stringify(files));
writeFileSync(join(here, "worker-built.js"), built);
console.log("worker-built.js", built.length, "byte,", Object.keys(files).length, "file dist");
