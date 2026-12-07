// main.ts — Berkas utama entri Senja Derby.
// Mengosongkan folder output, menyalin folder game dan screenshots ke
// dalamnya, memanggil buildDossier dari pustaka vendor, lalu menulis
// dossier.json. Semua berkas ditulis dengan izin baca 0644 karena mesin
// penilai membacanya sebagai pengguna lain.
//
// Alamat folder output: MAKEFUN_OUTPUT_DIR, atau folder "output" di dalam
// direktori kerja bila variabel itu tidak ada.

import { chmod, copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const WORK_DIR = resolve(new URL('.', import.meta.url).pathname);
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : join(WORK_DIR, 'output');

const LIMITS = {
  text_max_bytes: 163840,
  shots_max_files: 4,
  shot_max_bytes: 262144,
  game_max_files: 993,
  game_max_bytes: 50331648,
  total_max_entries: 1000,
  total_max_bytes: 67108864, // 64 MiB
};

async function emptyDir(dir: string) {
  await mkdir(dir, { recursive: true });
  const entries = await readdir(dir);
  for (const entry of entries) {
    await rm(join(dir, entry), { recursive: true, force: true });
  }
}

async function copyTree(src: string, dest: string) {
  await mkdir(dest, { recursive: true });
  const entries = await readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyTree(from, to);
    } else if (entry.isFile()) {
      await copyFile(from, to);
      await chmod(to, 0o644);
    }
  }
}

async function chmodTree(dir: string) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) await chmodTree(p);
    else await chmod(p, 0o644);
  }
}

async function main() {
  const outDir = OUTPUT_DIR;
  await emptyDir(outDir);

  await copyTree(join(WORK_DIR, 'game'), join(outDir, 'game'));
  await copyTree(join(WORK_DIR, 'screenshots'), join(outDir, 'screenshots'));

  // buildDossier mengembalikan dokumen dossier sebagai byte (UTF-8 JSON);
  // tulis byte itu apa adanya sebagai dossier.json.
  const dossier = await buildDossier(outDir, LIMITS);

  const dossierPath = join(outDir, 'dossier.json');
  await writeFile(dossierPath, Buffer.from(dossier as unknown as Uint8Array));
  await chmod(dossierPath, 0o644);
  await chmodTree(outDir);

  console.log(`Dossier ditulis: ${dossierPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
