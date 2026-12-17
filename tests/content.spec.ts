import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

test('内容清单与语音文件完整', () => {
  const root = process.cwd();
  const content = JSON.parse(
    fs.readFileSync(path.join(root, 'content/content.json'), 'utf8'),
  ) as {
    categories: { id: string; name: string; items: { id: string; name: string; en: string }[] }[];
    phrases: Record<string, { file: string; text: string }>;
  };

  expect(content.categories).toHaveLength(4);
  const ids = new Set<string>();
  for (const category of content.categories) {
    expect(category.items, `${category.name} 数量`).toHaveLength(8);
    expect(fs.existsSync(path.join(root, 'public/audio/categories', `${category.id}.wav`))).toBe(
      true,
    );
    for (const item of category.items) {
      expect(ids.has(item.id), `重复内容标识 ${item.id}`).toBe(false);
      ids.add(item.id);
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.en.length).toBeGreaterThan(0);
      for (const relative of [
        `zh/${item.id}.wav`,
        `en/${item.id}.wav`,
        `prompt/${item.id}.wav`,
        `hint/${item.id}.wav`,
      ]) {
        const file = path.join(root, 'public/audio', relative);
        expect(fs.existsSync(file), `缺少语音 ${relative}`).toBe(true);
        expect(fs.statSync(file).size, `语音过小 ${relative}`).toBeGreaterThan(2000);
      }
    }
  }
  expect(ids.size).toBe(32);

  for (const [name, phrase] of Object.entries(content.phrases)) {
    const file = path.join(root, 'public/audio', phrase.file);
    expect(fs.existsSync(file), `缺少固定语音 ${name}`).toBe(true);
    expect(phrase.text.length).toBeGreaterThan(0);
  }
});

test('图片资源完整', () => {
  const root = process.cwd();
  for (const name of [
    'icon-192.png',
    'icon-512.png',
    'apple-touch-icon.png',
    'favicon-32.png',
    'favicon-64.png',
    'splash-portrait.png',
    'splash-landscape.png',
  ]) {
    const file = path.join(root, 'public/icons', name);
    expect(fs.existsSync(file), `缺少图标 ${name}`).toBe(true);
    expect(fs.statSync(file).size).toBeGreaterThan(1000);
  }
});
