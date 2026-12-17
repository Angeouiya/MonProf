import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const generatedClient = "node_modules/.prisma/client";
const manifestPath = path.join(generatedClient, "package.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const distDir = process.env.NEXT_DIST_DIR?.trim() || ".next";
const standaloneDir = path.join(distDir, "standalone");

// OpenNext bundles the traced server with both the `node` and `workerd`
// conditions enabled. Select the WASM entrypoint first when both apply.
const entryPoint = manifest.imports["#main-entry-point"];
for (const mode of ["require", "import"]) {
  const { workerd, ...otherConditions } = entryPoint[mode];
  assert.equal(workerd, "./wasm.js", "Prisma must provide its Workers entrypoint");
  entryPoint[mode] = { workerd, ...otherConditions };
}
fs.writeFileSync(path.join(standaloneDir, manifestPath), JSON.stringify(manifest, null, 2) + "\n");

// Next traces the Node package entrypoint. Include the Workers-only files
// in the standalone output and trace so Wrangler can upload the WASM module.
const tracePath = path.join(distDir, "server/app/api/health/route.js.nft.json");
const trace = JSON.parse(fs.readFileSync(tracePath, "utf8"));
const workerFiles = [
  path.join(generatedClient, "wasm.js"),
  path.join(generatedClient, "wasm-worker-loader.mjs"),
  path.join(generatedClient, "query_compiler_bg.js"),
  path.join(generatedClient, "query_compiler_bg.wasm"),
  "node_modules/@prisma/client/runtime/wasm-compiler-edge.js",
];
for (const file of workerFiles) {
  const destination = path.join(standaloneDir, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(file, destination);
  trace.files.push(path.relative(path.dirname(tracePath), file).split(path.sep).join("/"));
}
trace.files = [...new Set(trace.files)];
fs.writeFileSync(tracePath, JSON.stringify(trace));
