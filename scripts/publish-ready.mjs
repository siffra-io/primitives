// Turns package.json into the one npm gets: the package is developed and taken from git as TypeScript source
// (exports point at src/), and published as JavaScript with types (exports point at dist/, built by
// `pnpm build`). Only the release workflow runs this, on its own checkout; never commit the result.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../package.json', import.meta.url);
const pkg = JSON.parse(readFileSync(file, 'utf8'));
const entry = (name) => ({ types: `./dist/${name}.d.ts`, default: `./dist/${name}.js` });

pkg.exports = { '.': entry('index'), './solid': entry('solid/index') };
pkg.files = ['dist', 'src', '!src/**/*.test.ts'];
delete pkg.private;
delete pkg.scripts;
delete pkg.devDependencies;
delete pkg.packageManager;

writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
console.log(`ready to publish ${pkg.name}@${pkg.version}`);
