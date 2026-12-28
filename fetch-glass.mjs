// Downloads the official Liquid Glass UI (MIT) at a fixed version, with its licence
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const base = 'https://raw.githubusercontent.com/bilalgursen/liquid-glass/64e81488d06060c6e5d3a4625a25d8fcf31afc0b/';
const root = 'src/components/liquid-glass/';
const seen = new Set();

async function get(name) {
  for (const file of /\.\w{2,3}$/.test(name) ? [name] : [`${name}.ts`, `${name}.tsx`, `${name}/index.ts`]) {
    if (seen.has(file)) return;
    const res = await fetch(base + root + file);
    if (!res.ok) continue;
    seen.add(file);
    const code = await res.text();
    const out = path.join('vendor/glass', file);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, code);
    for (const m of code.matchAll(/(?:from|import)\s*\(?\s*['"](\.\.?\/[^'"]+)['"]/g)) await get(path.posix.join(path.posix.dirname(file), m[1]));
    return;
  }
  throw new Error(`Glass file not found: ${name}`);
}

await get('glass-button');
await get('glass-card');
await mkdir('vendor/glass', { recursive: true });
await writeFile('vendor/glass/LICENSE', await (await fetch(base + 'LICENSE')).text());
console.log(`Liquid Glass: ${seen.size} files`);
