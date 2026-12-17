#!/usr/bin/env node
/**
 * 生成全部预置语音（macOS）。
 * 中文：Tingting；英文：Samantha；输出 WAV（PCM 16 位、22050 Hz、单声道）。
 * 用法：node scripts/generate-audio.mjs
 */
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const content = JSON.parse(await readFile(path.join(root, 'content/content.json'), 'utf8'));
const outDir = path.join(root, 'public/audio');

const VOICE_ZH = 'Tingting';
const VOICE_EN = 'Samantha';
const RATE_ZH = '150';
const RATE_EN = '140';

/** @type {{ file: string, text: string, lang: 'zh' | 'en' }[]} */
const jobs = [];

for (const category of content.categories) {
  jobs.push({ file: `categories/${category.id}.wav`, text: category.name, lang: 'zh' });
  for (const item of category.items) {
    jobs.push({ file: `zh/${item.id}.wav`, text: item.name, lang: 'zh' });
    jobs.push({ file: `en/${item.id}.wav`, text: item.en, lang: 'en' });
    jobs.push({ file: `prompt/${item.id}.wav`, text: `找一找，哪个是${item.name}？`, lang: 'zh' });
    jobs.push({ file: `hint/${item.id}.wav`, text: `这是${item.name}。`, lang: 'zh' });
  }
}
for (const phrase of Object.values(content.phrases)) {
  jobs.push({ file: phrase.file, text: phrase.text, lang: 'zh' });
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`${cmd} ${args.join(' ')} 失败：${stderr || error.message}`));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

async function render(job) {
  const out = path.join(outDir, job.file);
  await mkdir(path.dirname(out), { recursive: true });
  const voice = job.lang === 'zh' ? VOICE_ZH : VOICE_EN;
  const rate = job.lang === 'zh' ? RATE_ZH : RATE_EN;
  await run('say', [
    '-v', voice,
    '-r', rate,
    '--file-format=WAVE',
    '--data-format=LEI16@22050',
    '-o', out,
    job.text,
  ]);
}

const started = Date.now();
let cursor = 0;
let done = 0;
const CONCURRENCY = 4;

async function worker() {
  while (cursor < jobs.length) {
    const job = jobs[cursor++];
    try {
      await render(job);
      done += 1;
      if (done % 20 === 0 || done === jobs.length) {
        process.stdout.write(`已生成 ${done}/${jobs.length}\n`);
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const manifest = {
  generatedAt: new Date().toISOString(),
  voiceZh: VOICE_ZH,
  voiceEn: VOICE_EN,
  rateZh: Number(RATE_ZH),
  rateEn: Number(RATE_EN),
  sampleRate: 22050,
  count: jobs.length,
  files: jobs.map((job) => job.file),
};
await writeFile(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

if (process.exitCode) {
  console.error('部分语音生成失败。');
} else {
  console.log(`全部完成：${jobs.length} 个文件，用时 ${((Date.now() - started) / 1000).toFixed(1)} 秒。`);
}
