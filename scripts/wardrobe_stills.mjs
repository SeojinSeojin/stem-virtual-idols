// Render one default-base study at a time, so 4K textures are freed between looks.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const [out, ...files] = process.argv.slice(2);
if (!files.length) throw Error('Usage: node scripts/wardrobe_stills.mjs OUT_DIR FILE.vrm ...');
mkdirSync(out, { recursive: true });
for (const file of files) {
  const name = basename(file, '.vrm');
  const match = /^(soft|street|academy)_(seol|bomi|haeon|yul)_[ab]$/.exec(name);
  if (!match) throw Error('Unknown wardrobe study: ' + name);
  const female = ['seol', 'bomi'].includes(match[2]);
  const bytes = readFileSync(file);
  if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(8) !== bytes.length)
    throw Error('Invalid or unfinished VRM: ' + file);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  if (!json.extensions?.VRM) throw Error('Use the VRM 0.0 export setting');
  const spec = {
    name, w: 2160, h: 3840, bg: '#f0eef4',
    chars: [{ url: '/@fs' + resolve(file), safetyShorts: female, pose: 'stand', yaw: -8 }],
    cam: { target: 'full', zoom: female ? 0.88 : 0.97, pitch: 7 }
  };
  const shots = join(out, name + '.json');
  writeFileSync(shots, JSON.stringify([spec], null, 2) + '\n');
  execFileSync(process.execPath, [join(root, 'scripts/character_preview.mjs'), shots, out], { stdio: 'inherit' });
}
