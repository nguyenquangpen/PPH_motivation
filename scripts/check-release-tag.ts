/** Dùng trong workflow release: fail nếu tag (vd v0.3.0) khác version của gói desktop. Chạy: tsx scripts/check-release-tag.ts <tag> */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const tag = process.argv[2] ?? '';
const pkg = JSON.parse(readFileSync(join(process.cwd(), 'apps', 'desktop', 'package.json'), 'utf8')) as { version: string };
if (tag !== `v${pkg.version}`) {
  console.error(`Tag "${tag}" khác version gói desktop (${pkg.version}); mong đợi "v${pkg.version}".`);
  process.exit(1);
}
console.log(`Tag ${tag} khớp version gói desktop ${pkg.version}.`);
