import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const slug = "tally-bridge";

export async function installBridge(env, apply, request = fetch) {
  const { PROJECT_REF: ref, SUPABASE_URL: url, SUPABASE_ACCESS_TOKEN: token } = env;
  if (!/^[a-z0-9]{20}$/.test(ref ?? "") || ![ `https://${ref}.supabase.co`, `https://${ref}.supabase.co/` ].includes(url) || !token) {
    throw new Error("Check PROJECT_REF, matching hosted SUPABASE_URL and SUPABASE_ACCESS_TOKEN.");
  }
  const base = `https://api.supabase.com/v1/projects/${ref}`;
  async function call(path, body) {
    return request(base + path, {
      method: body ? "POST" : "GET", body, redirect: "error",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(body ? 90000 : 15000),
    });
  }
  async function metadata(response) {
    if (response.status !== 200) throw new Error(`Preflight failed (HTTP ${response.status}).`);
    return response.json();
  }
  const project = await metadata(await call(""));
  if ((project.ref ?? project.id) !== ref || project.status !== "ACTIVE_HEALTHY") {
    throw new Error("Unexpected project identity or status.");
  }
  const path = "/functions/" + slug;
  const existing = await call(path);
  if (existing.status !== 404) {
    if ((await metadata(existing)).slug !== slug) throw new Error("Unexpected function metadata.");
    return "Skipped existing tally-bridge. Verify its version and settings separately.";
  }
  const functions = await metadata(await call("/functions"));
  if (!Array.isArray(functions) || functions.some(item => !item?.slug || item.slug === slug)) {
    throw new Error("Could not confirm function absence.");
  }
  if (!apply) return "Preview only. tally-bridge is absent.";
  const form = new FormData();
  form.set("metadata", JSON.stringify({ name: slug, entrypoint_path: "index.ts", verify_jwt: false }));
  for (const name of ["index.ts", "handler.ts"]) {
    const bytes = await readFile(new URL("../supabase/receivers/tally-bridge/" + name, import.meta.url));
    form.append("file", new Blob([bytes], { type: "application/typescript" }), name);
  }
  const result = await call("/functions/deploy?slug=" + slug, form);
  if (result.status !== 201) throw new Error("Deployment uncertain. Inspect project before retrying.");
  const created = await result.json();
  const current = await metadata(await call(path));
  if (created.slug !== slug || !created.id || current.id !== created.id || current.slug !== slug ||
      current.version !== 1 || created.version !== 1 || current.verify_jwt !== false || current.status !== "ACTIVE") {
    throw new Error("Review function identity, version and settings before enabling sync.");
  }
  return "Installed tally-bridge. Verify authentication before enabling sync.";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== "--apply")) throw new Error("Invalid arguments.");
    console.log(await installBridge(process.env, args.length === 1));
  } catch (error) {
    console.error(error instanceof SyntaxError || error instanceof TypeError ? "Management request failed." : error.message);
    process.exitCode = 1;
  }
}
