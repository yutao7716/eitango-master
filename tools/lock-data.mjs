// 単語データを合言葉で暗号化する。 使い方: node tools/lock-data.mjs
//   元データ private/（Gitに入れない） → 公開用 words/*.enc と words/lock.json
// 合言葉はどこにも保存しない。忘れると、別の合言葉で暗号化しなおすことになる。
import { webcrypto as wc, createHash, randomInt } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'private'), OUT = join(ROOT, 'words'), LOCK = join(OUT, 'lock.json');
const ITER = 600000, MIN = 16;
const enc = new TextEncoder();
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\-‐-―ー]+/g, '');   // lock.js と同じ規則

function sources() {
  const o = {};
  for (const f of readdirSync(join(SRC, 'words')).sort()) if (/^grade-.*\.json$/.test(f)) o[f.replace('.json', '')] = readFileSync(join(SRC, 'words', f), 'utf8');
  // 本から取り込んだ問題ドリル（private/drill/drill-*.json → words/drill-*.enc）
  for (const f of readdirSync(join(SRC, 'drill')).sort()) if (/^drill-.*\.json$/.test(f)) o[f.replace('.json', '')] = readFileSync(join(SRC, 'drill', f), 'utf8');
  o.tantanjukugo = readFileSync(join(SRC, 'tantanjukugo.html'), 'utf8');
  for (const k in o) if (k !== 'tantanjukugo') JSON.parse(o[k]);
  return o;
}
let lines = null;
function ask(q, hide) {
  if (!process.stdin.isTTY) {               // 自動テスト用
    lines ??= readFileSync(0, 'utf8').split('\n');
    return Promise.resolve(lines.shift() ?? '');
  }
  return new Promise(r => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.on('SIGINT', () => { console.log('\nやめました。'); process.exit(1); });
    rl.question(q, a => { rl.close(); if (hide) console.log(); r(a); });
    if (hide) rl._writeToOutput = s => { if (s.includes(q)) process.stdout.write(q); };
  });
}
async function derive(pass, salt, iterations) {
  const m = await wc.subtle.importKey('raw', enc.encode(normalize(pass)), 'PBKDF2', false, ['deriveKey']);
  return wc.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function unseal(name, key) {
  const d = readFileSync(join(OUT, name + '.enc'));
  return Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: d.subarray(0, 12), additionalData: enc.encode(name) }, key, d.subarray(12))).toString('utf8');
}
async function seal(name, text, key) {
  const iv = wc.getRandomValues(new Uint8Array(12));
  const ct = await wc.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, key, enc.encode(text));
  return Buffer.concat([iv, Buffer.from(ct)]);
}
function suggest(src) {                      // 5級・4級の単語から6語をえらぶ
  const w = [...new Set(['grade-5', 'grade-4'].flatMap(g => JSON.parse(src[g]).words.map(x => x.w)).filter(x => /^[a-z]{3,8}$/.test(x)))];
  return Array.from({ length: 6 }, () => w[randomInt(w.length)]).join(' ');
}
async function newPass(src) {
  for (;;) {
    console.log(`\n新しい合言葉を決めます（空白をのぞいて${MIN}文字以上）。\n何も入れずに Enter を押すと、おすすめの合言葉を作ります。\n入力した文字は画面に出ません。`);
    const a = await ask('合言葉: ', true);
    if (!a.trim()) {
      const s = suggest(src);
      console.log(`\nおすすめの合言葉:\n\n    ${s}\n`);
      if (/^y/i.test(await ask('これを使いますか？ メモしてから y を入れてください (y/n): '))) return s;
      continue;
    }
    if (normalize(a).length < MIN) { console.log(`短すぎます。${MIN}文字以上にしてください。`); continue; }
    if (normalize(await ask('もう一度: ', true)) !== normalize(a)) { console.log('2回の入力がちがいます。'); continue; }
    return a;
  }
}

const src = sources();
let info = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : null, key = null;
if (info) {
  const a = await ask('今の合言葉（合言葉を変えるときは、何も入れずに Enter）: ', true);
  if (a.trim()) {
    key = await derive(a, Buffer.from(info.salt, 'base64'), info.iterations);
    try { await unseal(info.check, key); } catch { console.log('合言葉がちがいます。何も変更していません。'); process.exit(1); }
  } else if (!/^y/i.test(await ask('合言葉を変えると、すべての端末でもう一度入力が必要になります。変えますか？ (y/n): '))) { console.log('やめました。'); process.exit(1); }
}
let salt = info?.salt;
if (!key) {
  salt = Buffer.from(wc.getRandomValues(new Uint8Array(16))).toString('base64');
  key = await derive(await newPass(src), Buffer.from(salt, 'base64'), ITER);
  info = null;
}
mkdirSync(OUT, { recursive: true });
const files = {}, sealed = {};
let changed = 0;
for (const [name, text] of Object.entries(src)) {
  if (info?.files[name] && existsSync(join(OUT, name + '.enc')) && await unseal(name, key).catch(() => null) === text) { files[name] = info.files[name]; continue; }
  const d = sealed[name] = await seal(name, text, key);
  files[name] = createHash('sha256').update(d).digest('hex').slice(0, 12); changed++;
}
for (const n in sealed) writeFileSync(join(OUT, n + '.enc'), sealed[n]);
const check = Object.keys(src).filter(n => n.startsWith('grade-')).sort((a, b) => src[a].length - src[b].length)[0];
writeFileSync(LOCK, JSON.stringify({ v: 1, salt, iterations: ITER, check, files }, null, 1) + '\n');
for (const n in src) if (await unseal(n, key) !== src[n]) { console.log(`確認に失敗しました: ${n}`); process.exit(1); }
console.log(`\n完了しました。${Object.keys(src).length}個のうち${changed}個を暗号化し、元どおり開けることを確認しました。`);
