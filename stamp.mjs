// Run before every release: npm run stamp
// Gives all game files one shared version, so a browser can never mix files from two releases.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const J = 'public/js/', files = readdirSync(J).filter(f => f.endsWith('.js')).sort(), rd = f => readFileSync(f, 'utf8');
const strip = s => s.replace(/\.js\?v=\w+/g, '.js').replace(/const VERSION = '\w*'/, "const VERSION = ''").replace(/data-v="\w*"/, 'data-v=""').replace(/PAGE = '\w*'/, "PAGE = ''");
const h = createHash('sha256'); for (const f of [...files.map(f => J + f), 'public/index.html']) h.update(strip(rd(f))); const v = h.digest('hex').slice(0, 10);
for (const f of files) writeFileSync(J + f, strip(rd(J + f)).replace(/((?:from |new URL\()'\.\/[\w-]+\.js)'/g, `$1?v=${v}'`).replace("const VERSION = ''", `const VERSION = '${v}'`));
writeFileSync('public/index.html', strip(rd('public/index.html')).replace('data-v=""', `data-v="${v}"`).replace("PAGE = ''", `PAGE = '${v}'`).replace('src="./js/main.js"', `src="./js/main.js?v=${v}"`)); writeFileSync('public/version.txt', v + '\n'); console.log('version', v);
