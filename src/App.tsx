import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import {
  playEffect,
  playVoiceSequence,
  prefetchAudio,
  stopAllAudio,
  unlockAudio,
} from './audio';
import {
  categories,
  categoryById,
  content,
  DEFAULT_CATEGORY_ID,
  hintText,
  itemById,
  phrases,
  promptText,
} from './content';
import { createFindSession, type FindSession } from './find';
import { FindPage } from './pages/FindPage';
import { Home } from './pages/Home';
import { ParentCenter } from './pages/ParentCenter';
import { ParentGate } from './pages/ParentGate';
import { Recognize } from './pages/Recognize';
import { Rest } from './pages/Rest';
import {
  MAX_EXTENSIONS_PER_DAY,
  WARNING_THRESHOLD_MS,
  addUsage,
  emptyData,
  getDay,
  getEffectiveLimitMs,
  incrementExtension,
  loadData,
  loadSettings,
  markDayWarned,
  recordRecognizeTap,
  recordRound,
  saveData,
  saveSettings,
  todayKey,
  type AppData,
  type Settings,
} from './storage';

type ChildScreen = 'home' | 'recognize' | 'find';
type Screen = ChildScreen | 'rest' | 'parent';
type GateOrigin = 'home' | 'rest';

function isChildScreen(screen: Screen): screen is ChildScreen {
  return screen === 'home' || screen === 'recognize' || screen === 'find';
}

type WakeLockLike = { release(): Promise<void> };

const CHILD_AUDIO_FILES = [
  ...categories.flatMap((category) => [
    `categories/${category.id}.wav`,
    ...category.items.flatMap((item) => [
      `zh/${item.id}.wav`,
      `en/${item.id}.wav`,
      `prompt/${item.id}.wav`,
      `hint/${item.id}.wav`,
    ]),
  ]),
  ...Object.values(phrases).map((phrase) => phrase.file),
];

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [data, setData] = useState<AppData>(loadData);
  const [screen, setScreen] = useState<Screen>('home');
  const [categoryId, setCategoryId] = useState(DEFAULT_CATEGORY_ID);
  const [find, setFind] = useState<FindSession | null>(null);
  const [gate, setGate] = useState<{ from: GateOrigin; nonce: number } | null>(null);
  const [parentOrigin, setParentOrigin] = useState<GateOrigin>('home');
  const [restReturn, setRestReturn] = useState<ChildScreen>('home');
  const [warningToast, setWarningToast] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swScriptUrl, registration) {
      if (!registration) return;
      const checkForUpdate = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          void registration.update().catch(() => undefined);
        }
      };
      window.addEventListener('focus', checkForUpdate);
      document.addEventListener('visibilitychange', checkForUpdate);
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
    },
    onRegisterError(error) {
      console.warn('Service Worker 注册失败，应用仍可正常使用。', error);
    },
  });

  const screenRef = useRef<Screen>(screen);
  screenRef.current = screen;
  const gateOpenRef = useRef(gate !== null);
  gateOpenRef.current = gate !== null;
  const warningShownRef = useRef<string | null>(null);

  const today = todayKey();
  const todayRecord = getDay(data, today);
  const effectiveLimitMs = getEffectiveLimitMs(settings, todayRecord);
  const remainingMs = effectiveLimitMs === null ? null : effectiveLimitMs - todayRecord.usageMs;
  const category = categoryById.get(categoryId) ?? categories[0];

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveData(data);
  }, [data]);

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => prefetchAudio(CHILD_AUDIO_FILES), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopAllAudio();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    let last = Date.now();
    let visible = document.visibilityState === 'visible';
    const onVisibility = () => {
      visible = document.visibilityState === 'visible';
      last = Date.now();
      if (!visible) stopAllAudio();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.min(now - last, 2000);
      last = now;
      if (!visible) return;
      if (!isChildScreen(screenRef.current) || gateOpenRef.current) return;
      if (delta <= 0) return;
      const dayKey = todayKey(new Date(now));
      setData((previous) => addUsage(previous, dayKey, delta));
    }, 500);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'rest') return;
    const phrase = phrases.rest;
    void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
  }, [screen]);

  useEffect(() => {
    if (screen !== 'find' || find?.phase !== 'complete') return;
    const phrase = phrases.complete;
    void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
  }, [screen, find?.id, find?.phase]);

  useEffect(() => {
    if (screen !== 'find' || !find || find.phase !== 'answering') return;
    const question = find.questions[find.index];
    if (!question) return;
    const item = itemById.get(question.answerId);
    if (!item) return;
    void playVoiceSequence([{ file: `prompt/${item.id}.wav`, text: promptText(item), lang: 'zh-CN' }]);
    // 仅在题目切换、重新进入找一找或开始新一轮时重播提问语音。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, find?.id, find?.index, find?.phase]);

  useEffect(() => {
    if (screen !== 'find' || !find || find.phase !== 'correct') return undefined;
    const session = find;
    const timer = window.setTimeout(() => {
      if (session.index >= session.questions.length - 1) {
        setFind({ ...session, phase: 'complete' });
        setData((previous) =>
          recordRound(
            previous,
            todayKey(),
            session.categoryId,
            session.firstTryCorrect,
            session.questions.length,
          ),
        );
      } else {
        setFind({
          ...session,
          index: session.index + 1,
          wrongCount: 0,
          phase: 'answering',
        });
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [screen, find]);

  useEffect(() => {
    if (!isChildScreen(screen) || gate !== null) return;
    if (effectiveLimitMs === null || remainingMs === null) return;

    if (remainingMs <= 0) {
      stopAllAudio();
      setRestReturn(screen);
      setScreen('rest');
      return;
    }

    if (
      remainingMs <= WARNING_THRESHOLD_MS &&
      !todayRecord.warned &&
      warningShownRef.current !== today
    ) {
      warningShownRef.current = today;
      setWarningToast(true);
      setData((previous) => markDayWarned(previous, today));
      const phrase = phrases.warning;
      void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
    }
  }, [
    screen,
    gate,
    effectiveLimitMs,
    remainingMs,
    todayRecord.warned,
    today,
  ]);

  useEffect(() => {
    if (!warningToast) return undefined;
    const timer = window.setTimeout(() => setWarningToast(false), 5000);
    return () => window.clearTimeout(timer);
  }, [warningToast]);

  useEffect(() => {
    const wakeLock = (
      navigator as Navigator & {
        wakeLock?: { request(type: 'screen'): Promise<WakeLockLike> };
      }
    ).wakeLock;
    if (!wakeLock) return undefined;

    let cancelled = false;
    let sentinel: WakeLockLike | null = null;
    const acquire = async () => {
      if (cancelled || document.hidden || !isChildScreen(screenRef.current)) return;
      try {
        sentinel = await wakeLock.request('screen');
      } catch {
        // 系统拒绝时忽略，应用仍可正常使用。
      }
    };

    if (isChildScreen(screen) && gate === null) void acquire();

    const onVisibility = () => {
      if (!document.hidden) void acquire();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) void sentinel.release().catch(() => undefined);
    };
  }, [screen, gate]);

  const selectCategory = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
  };

  const startRecognize = () => {
    stopAllAudio();
    setScreen('recognize');
  };

  const startFind = (targetCategoryId: string = categoryId) => {
    const targetCategory = categoryById.get(targetCategoryId);
    if (!targetCategory) return;
    stopAllAudio();
    setFind(
      createFindSession(targetCategory, data.roundsByCategory[targetCategoryId] ?? 0),
    );
    setScreen('find');
  };

  const goHome = () => {
    playEffect('click');
    stopAllAudio();
    setFind(null);
    setScreen('home');
  };

  const openGate = (from: GateOrigin) => {
    playEffect('click');
    stopAllAudio();
    setGate({ from, nonce: Date.now() });
  };

  const handleGateSuccess = () => {
    const from = gate?.from ?? 'home';
    setParentOrigin(from);
    setGate(null);
    setScreen('parent');
  };

  const handleGateCancel = () => {
    setGate(null);
    if (screen === 'rest') {
      const phrase = phrases.rest;
      void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
    }
  };

  const parentExitTarget = (): ChildScreen =>
    parentOrigin === 'home' ? 'home' : restReturn;

  const overDailyLimit = (): boolean => {
    const currentDay = getDay(data, todayKey());
    const limit = getEffectiveLimitMs(settings, currentDay);
    return limit !== null && currentDay.usageMs >= limit;
  };

  const handleParentBack = () => {
    const target = parentExitTarget();
    if (overDailyLimit()) {
      setRestReturn(target);
      setScreen('rest');
    } else {
      setScreen(target);
    }
  };

  const handleExtend = () => {
    if (settings.dailyLimitMin === null) return;
    playEffect('click');
    const dayKey = todayKey();
    const currentDay = getDay(data, dayKey);
    if (currentDay.extensionCount >= MAX_EXTENSIONS_PER_DAY) return;

    const nextDay = {
      ...currentDay,
      extensionCount: currentDay.extensionCount + 1,
    };
    const nextLimit = getEffectiveLimitMs(settings, nextDay);
    const target = parentExitTarget();
    setData((previous) => incrementExtension(previous, dayKey));

    if (nextLimit !== null && currentDay.usageMs >= nextLimit) {
      setRestReturn(target);
      setScreen('rest');
    } else {
      setScreen(target);
    }
  };

  const handleChangeSettings = (nextSettings: Settings) => {
    setSettings(nextSettings);
  };

  const handleClearRecords = () => {
    setData(emptyData());
  };

  const handleRecognizeTap = (itemId: string) => {
    const dayKey = todayKey();
    setData((previous) => recordRecognizeTap(previous, dayKey, itemId));
  };

  const handleFindChoose = (itemId: string) => {
    if (!find || find.phase !== 'answering') return;
    const question = find.questions[find.index];
    if (!question) return;

    if (itemId === question.answerId) {
      setFind({
        ...find,
        phase: 'correct',
        firstTryCorrect: find.firstTryCorrect + (find.wrongCount === 0 ? 1 : 0),
      });
      playEffect('correct');
      const phrase = phrases.correct;
      void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
      return;
    }

    const nextWrong = find.wrongCount + 1;
    setFind({ ...find, wrongCount: nextWrong });
    playEffect('wrong');

    if (nextWrong >= 2) {
      const answerItem = itemById.get(question.answerId);
      if (answerItem) {
        void playVoiceSequence([
          { file: `hint/${answerItem.id}.wav`, text: hintText(answerItem), lang: 'zh-CN' },
        ]);
      }
    } else {
      const phrase = phrases.wrong;
      void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
    }
  };

  const handleReplayPrompt = () => {
    if (!find || find.phase !== 'answering') return;
    const question = find.questions[find.index];
    if (!question) return;
    const item = itemById.get(question.answerId);
    if (!item) return;
    void playVoiceSequence([{ file: `prompt/${item.id}.wav`, text: promptText(item), lang: 'zh-CN' }]);
  };

  const handleRestReplay = () => {
    const phrase = phrases.rest;
    void playVoiceSequence([{ file: phrase.file, text: phrase.text, lang: 'zh-CN' }]);
  };

  const findCategory = find ? categoryById.get(find.categoryId) ?? category : category;
  const showWarningToast =
    warningToast && (screen === 'home' || screen === 'recognize' || screen === 'find');

  return (
    <div
      className="app"
      data-testid="app"
      data-screen={screen}
      style={{ '--app-name': content.appName } as CSSProperties}
    >
      {screen === 'home' ? (
        <Home
          selectedCategoryId={categoryId}
          onSelectCategory={selectCategory}
          onStartRecognize={startRecognize}
          onStartFind={() => startFind(categoryId)}
          onOpenGate={() => openGate('home')}
        />
      ) : null}

      {screen === 'recognize' ? (
        <Recognize
          category={category}
          english={settings.english}
          onBack={goHome}
          onTapItem={handleRecognizeTap}
        />
      ) : null}

      {screen === 'find' && find ? (
        <FindPage
          session={find}
          category={findCategory}
          onBack={goHome}
          onChoose={handleFindChoose}
          onReplayPrompt={handleReplayPrompt}
          onRestart={() => startFind(find.categoryId)}
          onHome={goHome}
        />
      ) : null}

      {screen === 'rest' ? (
        <Rest onOpenGate={() => openGate('rest')} onReplay={handleRestReplay} />
      ) : null}

      {screen === 'parent' ? (
        <ParentCenter
          settings={settings}
          data={data}
          today={today}
          onBack={handleParentBack}
          onChangeSettings={handleChangeSettings}
          onClearRecords={handleClearRecords}
          onExtend={handleExtend}
        />
      ) : null}

      {gate ? (
        <ParentGate
          key={gate.nonce}
          onSuccess={handleGateSuccess}
          onCancel={handleGateCancel}
        />
      ) : null}

      {needRefresh && (screen === 'home' || screen === 'parent') ? (
        <div className="update-banner" role="status" data-testid="update-banner">
          <span>新版本已就绪</span>
          <div className="update-actions">
            <button
              type="button"
              className="update-dismiss"
              onClick={() => setNeedRefresh(false)}
            >
              稍后
            </button>
            <button
              type="button"
              className="update-confirm"
              onClick={() => {
                void updateServiceWorker(true);
              }}
            >
              立即更新
            </button>
          </div>
        </div>
      ) : null}

      {showWarningToast ? (
        <div className="toast" role="status" data-testid="time-warning">
          <span className="toast-icon" aria-hidden="true">
            ⏰
          </span>
          <span>再玩一会儿就要休息了</span>
        </div>
      ) : null}
    </div>
  );
}

