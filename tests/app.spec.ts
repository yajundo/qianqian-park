import { expect, test } from '@playwright/test';
import {
  answerCorrectly,
  answerWholeRound,
  assertNoOverflow,
  countAudioStarts,
  gotoApp,
  installAudioProbe,
  openGate,
  readData,
  readSettings,
  readTodayUsage,
  seedDays,
  solveGate,
  startFind,
  todayKeyInPage,
  watchErrors,
} from './helpers';

test.describe('首页与认一认', () => {
  test('类别切换与认一认卡片', async ({ page }) => {
    const errors = watchErrors(page);
    await gotoApp(page);
    await expect(page.getByTestId('home')).toHaveAttribute('data-category', 'colors');
    await expect(page.locator('.category-tile')).toHaveCount(4);

    await page.getByTestId('category-animals').click();
    await expect(page.getByTestId('home')).toHaveAttribute('data-category', 'animals');
    await expect(page.getByTestId('category-animals')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('category-colors')).toHaveAttribute('aria-pressed', 'false');

    await page.getByTestId('mode-recognize').click();
    await expect(page.getByTestId('recognize')).toBeVisible();
    await expect(page.getByTestId('recognize')).toHaveAttribute('data-category', 'animals');
    await expect(page.locator('[data-testid^="recognize-card-"]')).toHaveCount(8);
    await expect(page.getByTestId('recognize-card-cat')).toHaveAttribute('aria-label', '猫');
    await page.getByTestId('recognize-card-cat').click();
    await page.getByTestId('recognize-card-dog').click();

    await page.locator('[data-testid="recognize"] .back-button').click();
    await expect(page.getByTestId('home')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('认一认点按记录不同卡片', async ({ page }) => {
    await gotoApp(page);
    await page.getByTestId('mode-recognize').click();
    await page.getByTestId('recognize-card-red').click();
    await page.getByTestId('recognize-card-red').click();
    await page.getByTestId('recognize-card-blue').click();
    const dayKey = await todayKeyInPage(page);
    await expect
      .poll(async () => {
        const data = await readData(page);
        return data?.days?.[dayKey]?.recognizeIds ?? [];
      })
      .toEqual(['red', 'blue']);
  });
});

test.describe('找一找', () => {
  test('完成一轮、记录成绩、第二轮升级为四选项', async ({ page }) => {
    const errors = watchErrors(page);
    await gotoApp(page);
    await startFind(page);
    const find = page.getByTestId('find-page');
    await expect(find).toHaveAttribute('data-option-count', '3');
    await expect(page.locator('[data-testid^="find-option-"]')).toHaveCount(3);
    await expect(page.locator('.progress-dot')).toHaveCount(8);

    await answerWholeRound(page);
    await expect(page.getByTestId('find-complete')).toContainText('8 / 8');

    const dayKey = await todayKeyInPage(page);
    await expect
      .poll(async () => (await readData(page))?.roundsByCategory?.colors)
      .toBe(1);
    const data = await readData(page);
    expect(data.days[dayKey].rounds).toEqual([{ firstTryCorrect: 8, total: 8 }]);

    await page.getByTestId('find-restart').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    await expect(page.getByTestId('find-page')).toHaveAttribute('data-option-count', '4');
    await expect(page.getByTestId('find-page')).toHaveAttribute('data-phase', 'answering');
    await expect(page.locator('[data-testid^="find-option-"]')).toHaveCount(4);
    await expect(page.locator('.progress-dot')).toHaveCount(8);
    expect(errors).toEqual([]);
  });

  test('每个类别第一轮均为三个选项', async ({ page }) => {
    await gotoApp(page);
    await startFind(page, 'shapes');
    await expect(page.getByTestId('find-page')).toHaveAttribute('data-category', 'shapes');
    await expect(page.getByTestId('find-page')).toHaveAttribute('data-option-count', '3');
    await expect(page.locator('[data-testid^="find-option-"]')).toHaveCount(3);
  });

  test('答错两次出现提示，退出不记轮次', async ({ page }) => {
    const errors = watchErrors(page);
    await gotoApp(page);
    await startFind(page);
    const find = page.getByTestId('find-page');
    const answer = await find.getAttribute('data-answer-id');
    if (!answer) throw new Error('缺少答案标识');
    const optionTestIds = await page
      .locator('[data-testid^="find-option-"]')
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('data-testid') ?? ''),
      );
    const wrongTestId = optionTestIds.find((testId) => testId !== `find-option-${answer}`);
    if (!wrongTestId) throw new Error('缺少干扰项');

    await page.getByTestId(wrongTestId).click();
    await expect(find).toHaveAttribute('data-phase', 'answering');
    await expect(page.locator('.option-card.is-hint')).toHaveCount(0);

    await page.getByTestId(wrongTestId).click();
    await expect(page.getByTestId(`find-option-${answer}`)).toHaveClass(/is-hint/);
    await expect(page.locator('.progress-dot.is-done')).toHaveCount(0);

    await page.getByTestId(`find-option-${answer}`).click();
    await expect(find).toHaveAttribute('data-phase', 'correct');
    await page.locator('[data-testid="find-page"] .back-button').click();
    await expect(page.getByTestId('home')).toBeVisible();
    await page.waitForTimeout(1200);

    const data = await readData(page);
    expect(data?.roundsByCategory?.colors ?? 0).toBe(0);
    expect(
      Object.values(data?.days ?? {}).reduce(
        (sum: number, day: any) => sum + (day.rounds?.length ?? 0),
        0,
      ),
    ).toBe(0);
    expect(errors).toEqual([]);
  });

  test('点读语音与提问重播会实际启动音频缓冲', async ({ page }) => {
    await installAudioProbe(page);
    await gotoApp(page);
    await page.getByTestId('mode-recognize').click();
    await expect(page.getByTestId('recognize')).toBeVisible();
    await expect.poll(() => countAudioStarts(page, 0.2)).toBeGreaterThan(0);

    const before = await countAudioStarts(page);
    await page.getByTestId('recognize-card-red').click();
    await expect.poll(() => countAudioStarts(page)).toBeGreaterThan(before);

    await page.locator('[data-testid="recognize"] .back-button').click();
    await page.getByTestId('mode-find').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    const promptBefore = await countAudioStarts(page);
    await page.getByTestId('replay-prompt').click();
    await expect.poll(() => countAudioStarts(page)).toBeGreaterThan(promptBefore);
  });

  test('开启英文朗读后卡片依次播放中文与英文', async ({ page }) => {
    await installAudioProbe(page);
    await gotoApp(page);
    await openGate(page);
    await solveGate(page);
    const toggle = page.getByTestId('english-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('parent-back').click();
    await expect(page.getByTestId('home')).toBeVisible();

    await page.getByTestId('mode-recognize').click();
    await expect(page.getByTestId('recognize')).toBeVisible();
    await page.waitForTimeout(5000);
    const before = await countAudioStarts(page, 0.2);
    await page.getByTestId('recognize-card-red').click();
    await expect.poll(() => countAudioStarts(page, 0.2), { timeout: 8000 }).toBeGreaterThanOrEqual(
      before + 2,
    );
  });
});

test.describe('家长中心', () => {
  test('家长门、设置、暂停计时与清除记录', async ({ page }) => {
    const errors = watchErrors(page);
    await gotoApp(page);

    await openGate(page);
    await page.getByTestId('gate-cancel').click();
    await expect(page.getByTestId('parent-gate')).toHaveCount(0);
    await expect(page.getByTestId('home')).toBeVisible();

    await openGate(page);
    await page.getByTestId('gate-key-9').click();
    await page.getByTestId('gate-key-9').click();
    await page.getByTestId('gate-confirm').click();
    await expect(page.getByTestId('gate-answer')).toHaveText('□');
    await expect(page.locator('.gate-error')).toBeVisible();
    await solveGate(page);
    await expect(page.getByTestId('parent-center')).toBeVisible();
    await expect(page.locator('[data-testid^="recent-day-"]')).toHaveCount(7);

    const toggle = page.getByTestId('english-toggle');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('limit-30').click();
    await expect(page.getByTestId('limit-30')).toHaveAttribute('aria-pressed', 'true');

    await expect.poll(async () => (await readSettings(page))?.english).toBe(true);
    expect((await readSettings(page))?.dailyLimitMin).toBe(30);

    const usageBefore = await readTodayUsage(page);
    await page.waitForTimeout(1600);
    const usageAfter = await readTodayUsage(page);
    expect(usageAfter).toBe(usageBefore);

    await page.getByTestId('parent-back').click();
    await expect(page.getByTestId('home')).toBeVisible();

    await openGate(page);
    await solveGate(page);
    await expect(page.getByTestId('parent-center')).toBeVisible();
    await expect(page.getByTestId('english-toggle')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('limit-30')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('clear-records').click();
    await expect(page.getByTestId('clear-dialog')).toBeVisible();
    await page.getByTestId('clear-cancel').click();
    await expect(page.getByTestId('clear-dialog')).toHaveCount(0);
    await page.getByTestId('clear-records').click();
    await page.getByTestId('clear-confirm').click();
    await expect(page.getByTestId('clear-dialog')).toHaveCount(0);
    await expect.poll(async () => Object.keys((await readData(page))?.days ?? {}).length).toBe(0);
    const settingsAfterClear = await readSettings(page);
    expect(settingsAfterClear?.english).toBe(true);
    expect(settingsAfterClear?.dailyLimitMin).toBe(30);
    expect(errors).toEqual([]);
  });
});

test.describe('时长与休息', () => {
  test('剩余两分钟提示当日仅一次', async ({ page }) => {
    const errors = watchErrors(page);
    await gotoApp(page);
    await seedDays(page, { limit: 15, usageMs: 13 * 60 * 1000 + 30 * 1000, warned: false });
    await page.reload();
    await expect(page.getByTestId('time-warning')).toBeVisible({ timeout: 6000 });
    const dayKey = await todayKeyInPage(page);
    await expect.poll(async () => (await readData(page))?.days?.[dayKey]?.warned).toBe(true);

    await page.reload();
    await page.waitForTimeout(2200);
    await expect(page.getByTestId('time-warning')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('时长用尽进入休息页，家长延长后返回', async ({ page }) => {
    const errors = watchErrors(page);
    await gotoApp(page);
    await seedDays(page, { limit: 5, usageMs: 5 * 60 * 1000 - 700, warned: true });
    await page.reload();
    await expect(page.getByTestId('rest-page')).toBeVisible({ timeout: 7000 });

    await page.getByTestId('rest-parent-entry').click();
    await expect(page.getByTestId('parent-gate')).toBeVisible();
    await solveGate(page);
    await expect(page.getByTestId('extension-panel')).toBeVisible();
    await expect(page.getByTestId('extend-button')).toBeVisible();
    await page.getByTestId('extend-button').click();
    await expect(page.getByTestId('home')).toBeVisible();

    const dayKey = await todayKeyInPage(page);
    await expect
      .poll(async () => (await readData(page))?.days?.[dayKey]?.extensionCount)
      .toBe(1);
    await page.waitForTimeout(900);
    await expect(page.getByTestId('rest-page')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('休息后延长返回进入休息前的玩法', async ({ page }) => {
    await gotoApp(page);
    await seedDays(page, { limit: 5, usageMs: 5 * 60 * 1000 - 6000, warned: true });
    await page.reload();
    await expect(page.getByTestId('home')).toBeVisible();
    await page.getByTestId('mode-find').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    const answerBefore = await page.getByTestId('find-page').getAttribute('data-answer-id');
    await expect(page.getByTestId('rest-page')).toBeVisible({ timeout: 12000 });

    await page.getByTestId('rest-parent-entry').click();
    await solveGate(page);
    await expect(page.getByTestId('extension-panel')).toBeVisible();
    await page.getByTestId('extend-button').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    await expect(page.getByTestId('find-page')).toHaveAttribute('data-category', 'colors');
    await expect(page.getByTestId('find-page')).toHaveAttribute(
      'data-answer-id',
      answerBefore ?? '',
    );
  });

  test('每日最多延长两次', async ({ page }) => {
    await gotoApp(page);
    await seedDays(page, {
      limit: 5,
      usageMs: 15 * 60 * 1000 - 700,
      extensionCount: 2,
      warned: true,
    });
    await page.reload();
    await expect(page.getByTestId('rest-page')).toBeVisible({ timeout: 7000 });
    await page.getByTestId('rest-parent-entry').click();
    await solveGate(page);
    await expect(page.getByTestId('extension-panel')).toBeVisible();
    await expect(page.getByTestId('extension-panel')).toContainText('今日延长次数已用完');
    await expect(page.getByTestId('extend-button')).toHaveCount(0);
  });

  test('时长设为不限时不进入休息页', async ({ page }) => {
    await gotoApp(page);
    await seedDays(page, { limit: null, usageMs: 60 * 60 * 1000, warned: true });
    await page.reload();
    await expect(page.getByTestId('home')).toBeVisible();
    await page.waitForTimeout(1600);
    await expect(page.getByTestId('rest-page')).toHaveCount(0);
  });
});

test.describe('视口适配', () => {
  test('儿童主要触控目标不小于 96 像素', async ({ page }) => {
    await gotoApp(page);
    await page.waitForTimeout(350);
    const minSizes: [string, string][] = [
      ['家长入口', '[data-testid="parent-entry"]'],
      ['类别卡片', '.category-tile'],
      ['玩法入口', '.mode-card'],
    ];
    for (const [label, selector] of minSizes) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${label} 缺少尺寸`).not.toBeNull();
      expect(box!.width, `${label} 宽度`).toBeGreaterThanOrEqual(96);
      expect(box!.height, `${label} 高度`).toBeGreaterThanOrEqual(96);
    }

    await page.getByTestId('mode-recognize').click();
    await expect(page.getByTestId('recognize')).toBeVisible();
    await page.waitForTimeout(350);
    for (const [label, selector] of [
      ['返回按钮', '[data-testid="recognize"] .back-button'],
      ['内容卡片', '.item-card'],
    ] as [string, string][]) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${label} 缺少尺寸`).not.toBeNull();
      expect(box!.width, `${label} 宽度`).toBeGreaterThanOrEqual(96);
      expect(box!.height, `${label} 高度`).toBeGreaterThanOrEqual(96);
    }

    await page.locator('[data-testid="recognize"] .back-button').click();
    await page.getByTestId('mode-find').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    await page.waitForTimeout(350);
    for (const [label, selector] of [
      ['提问卡片', '.prompt-card'],
      ['选项卡片', '.option-card'],
    ] as [string, string][]) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${label} 缺少尺寸`).not.toBeNull();
      expect(box!.width, `${label} 宽度`).toBeGreaterThanOrEqual(96);
      expect(box!.height, `${label} 高度`).toBeGreaterThanOrEqual(96);
    }
  });

  test('横屏各页面无溢出', async ({ page }) => {
    await gotoApp(page);
    await assertNoOverflow(page);
    await page.getByTestId('mode-recognize').click();
    await expect(page.getByTestId('recognize')).toBeVisible();
    await assertNoOverflow(page);
    await page.locator('[data-testid="recognize"] .back-button').click();
    await page.getByTestId('mode-find').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    await assertNoOverflow(page);
  });

  test.describe('竖屏', () => {
    test.use({ viewport: { width: 810, height: 1080 } });

    test('竖屏各页面无溢出且四选项为两列', async ({ page }) => {
      await gotoApp(page);
      await assertNoOverflow(page);

      await page.getByTestId('mode-recognize').click();
      await expect(page.getByTestId('recognize')).toBeVisible();
      await assertNoOverflow(page);
      await page.locator('[data-testid="recognize"] .back-button').click();

      await seedDays(page, { limit: 15, roundsByCategory: { colors: 1 } });
      await page.reload();
      await expect(page.getByTestId('home')).toBeVisible();
      await page.getByTestId('mode-find').click();
      await expect(page.getByTestId('find-page')).toBeVisible();
      await expect(page.getByTestId('find-page')).toHaveAttribute('data-option-count', '4');
      await assertNoOverflow(page);
      const columns = await page
        .locator('.find-options')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(2);
    });
  });
});

test.describe('PWA', () => {
  test('首次缓存后断网仍可进入玩法', async ({ page, context }) => {
    const errors = watchErrors(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByTestId('home')).toBeVisible();
    const hasWorker = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const registration = await navigator.serviceWorker.ready;
      return Boolean(registration.active);
    });
    expect(hasWorker).toBe(true);

    await page.reload({ waitUntil: 'load' });
    await expect
      .poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
        timeout: 15000,
      })
      .toBe(true);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await expect(page.getByTestId('home')).toBeVisible();
    await page.getByTestId('category-animals').click();
    await page.getByTestId('mode-recognize').click();
    await expect(page.getByTestId('recognize-card-cat')).toBeVisible();
    await page.locator('[data-testid="recognize"] .back-button').click();
    await page.getByTestId('mode-find').click();
    await expect(page.getByTestId('find-page')).toBeVisible();
    await answerCorrectly(page);
    await context.setOffline(false);

    const unexpectedErrors = errors.filter(
      (message) => !message.includes('net::ERR_INTERNET_DISCONNECTED'),
    );
    expect(unexpectedErrors).toEqual([]);
  });
});
