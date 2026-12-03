import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TEMPLATE = 'sw.template.js';

async function listFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).split('\\').join('/'))
    .sort();
}

export async function build(srcDir, outDir) {
  const files = await listFiles(srcDir);
  const contents = new Map(await Promise.all(files.map(async (f) => [f, await readFile(join(srcDir, f))])));
  const hash = createHash('sha256');
  for (const f of files) hash.update(`${f}\0`).update(contents.get(f)).update('\0');
  const version = hash.digest('hex').slice(0, 12);

  const shipped = files.filter((f) => f !== TEMPLATE);
  for (const f of shipped) {
    await mkdir(dirname(join(outDir, f)), { recursive: true });
    await writeFile(join(outDir, f), contents.get(f));
  }
  const urls = ['./', ...shipped.map((f) => `./${f}`)];
  const sw = contents
    .get(TEMPLATE)
    .toString('utf8')
    .replaceAll('__VERSION__', version)
    .replaceAll('__FILES__', JSON.stringify(urls));
  await writeFile(join(outDir, 'sw.js'), sw);
  return { version, out: outDir };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const { version, out } = await build(join(root, 'src'), join(root, 'dist'));
  console.log(`Build ${version} nach ${out}`);
}
