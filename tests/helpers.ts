import { expect, type Page } from '@playwright/test';

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${String(error)}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

export async function gotoApp(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.getByTestId('home')).toBeVisible();
}

export async function todayKeyInPage(page: Page): Promise<string> {
  return page.evaluate(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
  });
}

export async function readSettings(page: Page): Promise<any> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('qianqian-park:settings:v1');
    return raw ? JSON.parse(raw) : null;
  });
}

export async function readData(page: Page): Promise<any> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('qianqian-park:data:v1');
    return raw ? JSON.parse(raw) : null;
  });
}

export async function readTodayUsage(page: Page): Promise<number> {
  const dayKey = await todayKeyInPage(page);
  const data = await readData(page);
  return data?.days?.[dayKey]?.usageMs ?? 0;
}

export async function seedDays(
  page: Page,
  options: {
    limit: number | null;
    usageMs?: number;
    warned?: boolean;
    extensionCount?: number;
    roundsByCategory?: Record<string, number>;
  },
): Promise<void> {
  await page.evaluate((input) => {
    const date = new Date();
    const dayKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
    localStorage.setItem(
      'qianqian-park:settings:v1',
      JSON.stringify({ dailyLimitMin: input.limit, english: false }),
    );
    localStorage.setItem(
      'qianqian-park:data:v1',
      JSON.stringify({
        days: {
          [dayKey]: {
            usageMs: input.usageMs ?? 0,
            recognizeIds: [],
            rounds: [],
            extensionCount: input.extensionCount ?? 0,
            warned: input.warned ?? false,
          },
        },
        roundsByCategory: input.roundsByCategory ?? {},
      }),
    );
  }, options);
}

export async function openGate(page: Page): Promise<void> {
  await page.getByTestId('parent-entry').click();
  await expect(page.getByTestId('parent-gate')).toBeVisible();
}

export async function solveGate(page: Page): Promise<void> {
  const text = (await page.getByTestId('gate-question').innerText()).trim();
  const match = text.match(/(\d+)\s*([+-])\s*(\d+)/);
  if (!match) throw new Error(`无法解析家长验证题目：${text}`);
  const left = Number(match[1]);
  const operator = match[2];
  const right = Number(match[3]);
  const answer = operator === '+' ? left + right : left - right;
  for (const digit of String(answer)) {
    await page.getByTestId(`gate-key-${digit}`).click();
  }
  await expect(page.getByTestId('gate-answer')).toHaveText(String(answer));
  await page.getByTestId('gate-confirm').click();
  await expect(page.getByTestId('parent-center')).toBeVisible();
}

export async function startFind(page: Page, categoryId = 'colors'): Promise<void> {
  if (categoryId !== 'colors') {
    await page.getByTestId(`category-${categoryId}`).click();
  }
  await page.getByTestId('mode-find').click();
  await expect(page.getByTestId('find-page')).toBeVisible();
}

export async function answerCorrectly(page: Page): Promise<void> {
  const find = page.getByTestId('find-page');
  const answer = await find.getAttribute('data-answer-id');
  if (!answer) throw new Error('当前题目没有可用的答案标识');
  await page.getByTestId(`find-option-${answer}`).click();
  await expect(find).toHaveAttribute('data-phase', 'correct');
}

export async function answerWholeRound(page: Page): Promise<void> {
  const find = page.getByTestId('find-page');
  for (let index = 0; index < 8; index += 1) {
    await expect(find).toHaveAttribute('data-phase', 'answering');
    const answer = await find.getAttribute('data-answer-id');
    if (!answer) throw new Error(`第 ${index + 1} 题缺少答案标识`);
    await page.getByTestId(`find-option-${answer}`).click();
    await expect(find).toHaveAttribute('data-phase', 'correct');
    if (index < 7) {
      await expect
        .poll(async () => find.getAttribute('data-answer-id'), { timeout: 6000 })
        .not.toBe(answer);
    }
  }
  await expect(page.getByTestId('find-complete')).toBeVisible({ timeout: 8000 });
}

export async function assertNoOverflow(page: Page): Promise<void> {
  const info = await page.evaluate(() => {
    const screen = document.querySelector('.screen') as HTMLElement | null;
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      docWidth: document.documentElement.scrollWidth,
      docHeight: document.documentElement.scrollHeight,
      screenWidth: screen?.scrollWidth ?? 0,
      screenHeight: screen?.scrollHeight ?? 0,
      screenClientWidth: screen?.clientWidth ?? 0,
      screenClientHeight: screen?.clientHeight ?? 0,
      screenClass: screen?.className ?? '',
    };
  });
  expect(info.docWidth, `水平溢出：${info.screenClass}`).toBeLessThanOrEqual(info.innerWidth);
  expect(info.docHeight, `垂直溢出：${info.screenClass}`).toBeLessThanOrEqual(info.innerHeight);
  expect(info.screenWidth, `页面水平溢出：${info.screenClass}`).toBeLessThanOrEqual(
    info.screenClientWidth + 1,
  );
  expect(info.screenHeight, `页面垂直溢出：${info.screenClass}`).toBeLessThanOrEqual(
    info.screenClientHeight + 1,
  );
}

export async function installAudioProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const starts: number[] = [];
    (window as any).__audioStarts = starts;
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      this: AudioBufferSourceNode,
      ...args: any[]
    ) {
      starts.push(this.buffer?.duration ?? 0);
      return original.apply(this, args as never);
    } as typeof original;
  });
}

export async function countAudioStarts(page: Page, minDuration = 0): Promise<number> {
  return page.evaluate(
    (minimum) =>
      ((window as any).__audioStarts as number[] | undefined)?.filter(
        (duration) => duration > minimum,
      ).length ?? 0,
    minDuration,
  );
}
