import fs from "node:fs";
const data = JSON.parse(fs.readFileSync(new URL("../docs/virtual-users/personas.json", import.meta.url), "utf8"));
const personas = data.personas;
const fail = (m) => { console.error(m); process.exit(1); };
if (!Array.isArray(personas) || personas.length !== 30) fail(`expected 30 personas, got ${personas?.length}`);
for (const app of ["farmer", "shop", "delivery"]) {
  const n = personas.filter((p) => p.app === app).length;
  if (n !== 10) fail(`expected 10 ${app} personas, got ${n}`);
}
const ids = new Set();
for (const p of personas) {
  for (const k of ["id", "app", "profile", "context", "primary_task"]) if (!p[k]) fail(`${p.id || "?"} missing ${k}`);
  if (p.virtual !== true) fail(`${p.id} must be marked virtual`);
  if (ids.has(p.id)) fail(`duplicate ${p.id}`);
  ids.add(p.id);
}
for (const f of ["README.md", "tasks.md", "evidence-template.md", "rubric.md", "dedupe.md"]) {
  if (!fs.existsSync(new URL(`../docs/virtual-users/${f}`, import.meta.url))) fail(`missing ${f}`);
}
console.log("virtual-users pack ok: 30 personas (10 farmer, 10 shop, 10 delivery)");
