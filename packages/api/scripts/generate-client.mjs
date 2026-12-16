// Regenerate src/generated.ts from a running backend's OpenAPI schema.
// Usage: API_URL=http://localhost:8000 node scripts/generate-client.mjs
// No codegen dependency: emits path constants + the raw schema types note.
import { writeFileSync } from 'node:fs';
const base = process.env.API_URL || 'http://localhost:8000';
const res = await fetch(`${base}/openapi.json`);
if (!res.ok) throw new Error(`openapi fetch failed: ${res.status}`);
const spec = await res.json();
const paths = Object.keys(spec.paths).sort();
const out = `// GENERATED from ${base}/openapi.json — do not edit.\nexport const API_PATHS = ${JSON.stringify(paths, null, 2)} as const;\nexport type ApiPath = (typeof API_PATHS)[number];\n`;
writeFileSync(new URL('../src/generated.ts', import.meta.url), out);
console.log(`wrote ${paths.length} paths`);
