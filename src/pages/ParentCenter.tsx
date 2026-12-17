import { useEffect, useState } from 'react';
import { content } from '../content';
import {
  DAILY_LIMIT_OPTIONS,
  EXTENSION_MINUTES,
  MAX_EXTENSIONS_PER_DAY,
  formatAccuracy,
  formatMinutes,
  getDay,
  getEffectiveLimitMs,
  lastNDays,
  parseDayKey,
  summarizeRounds,
  type AppData,
  type Settings,
} from '../storage';

type ParentCenterProps = {
  settings: Settings;
  data: AppData;
  today: string;
  onBack: () => void;
  onChangeSettings: (settings: Settings) => void;
  onClearRecords: () => void;
  onExtend: () => void;
};

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function dayLabel(dayKey: string, today: string): { main: string; sub: string } {
  const date = parseDayKey(dayKey);
  const sub = WEEKDAYS[date.getDay()];
  if (dayKey === today) return { main: '今天', sub };
  return {
    main: `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`,
    sub,
  };
}

export function ParentCenter({
  settings,
  data,
  today,
  onBack,
  onChangeSettings,
  onClearRecords,
  onExtend,
}: ParentCenterProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const todayRecord = getDay(data, today);
  const todayRounds = summarizeRounds(todayRecord.rounds);
  const effectiveLimitMs = getEffectiveLimitMs(settings, todayRecord);
  const limitReached = effectiveLimitMs !== null && todayRecord.usageMs >= effectiveLimitMs;
  const limitMinutes =
    settings.dailyLimitMin === null
      ? null
      : settings.dailyLimitMin + todayRecord.extensionCount * EXTENSION_MINUTES;
  const extensionsLeft = Math.max(0, MAX_EXTENSIONS_PER_DAY - todayRecord.extensionCount);
  const canExtend = limitReached && extensionsLeft > 0;

  const clearRecords = () => {
    onClearRecords();
    setConfirmingClear(false);
    setNotice('学习记录已清除');
  };

  return (
    <div className="screen parent-screen" data-testid="parent-center">
      <div className="parent-shell">
        <header className="parent-topbar">
          <div>
            <h1 className="parent-title">家长中心</h1>
            <p className="parent-sub">{content.appName} · 学习时长与记录管理</p>
          </div>
          <button
            type="button"
            className="secondary-button parent-back"
            data-testid="parent-back"
            onClick={onBack}
          >
            返回
          </button>
        </header>

        {notice ? (
          <p className="parent-notice" role="status">
            {notice}
          </p>
        ) : null}

        <div className="parent-layout">
          <div className="parent-column">
            <section className="panel" aria-labelledby="today-heading">
              <h2 className="panel-title" id="today-heading">
                今日学习
              </h2>
              <div className="stat-grid">
                <div className="stat" data-testid="stat-usage">
                  <span className="stat-value">{formatMinutes(todayRecord.usageMs)} 分钟</span>
                  <span className="stat-label">
                    {limitMinutes === null ? '时长不限' : `上限 ${limitMinutes} 分钟`}
                  </span>
                </div>
                <div className="stat" data-testid="stat-cards">
                  <span className="stat-value">{todayRecord.recognizeIds.length} 个</span>
                  <span className="stat-label">认一认卡片</span>
                </div>
                <div className="stat" data-testid="stat-rounds">
                  <span className="stat-value">{todayRecord.rounds.length} 轮</span>
                  <span className="stat-label">找一找轮数</span>
                </div>
                <div className="stat" data-testid="stat-accuracy">
                  <span className="stat-value">{formatAccuracy(todayRounds.accuracy)}</span>
                  <span className="stat-label">首次答对率</span>
                </div>
              </div>
            </section>

            <section className="panel" aria-labelledby="limits-heading">
              <h2 className="panel-title" id="limits-heading">
                使用设置
              </h2>

              <div className="setting-block">
                <div className="setting-head">
                  <span className="setting-label">每日可用时长</span>
                  <span className="setting-note">修改后立即生效</span>
                </div>
                <div className="limit-options" role="group" aria-label="每日可用时长">
                  {DAILY_LIMIT_OPTIONS.map((option) => {
                    const selected = settings.dailyLimitMin === option.value;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        className={`limit-option${selected ? ' is-selected' : ''}`}
                        aria-pressed={selected}
                        data-testid={`limit-${option.value ?? 'none'}`}
                        onClick={() =>
                          onChangeSettings({ ...settings, dailyLimitMin: option.value })
                        }
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {limitReached ? (
                <div className="extension-panel" data-testid="extension-panel">
                  <div>
                    <strong className="extension-title">今日可用时长已用完</strong>
                    <p className="extension-desc">
                      {canExtend
                        ? `今日还可延长 ${extensionsLeft} 次，每次 ${EXTENSION_MINUTES} 分钟。`
                        : '今日延长次数已用完，可通过调整每日可用时长继续使用。'}
                    </p>
                  </div>
                  {canExtend ? (
                    <button
                      type="button"
                      className="primary-button extension-button"
                      data-testid="extend-button"
                      onClick={onExtend}
                    >
                      再玩 {EXTENSION_MINUTES} 分钟
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="setting-block setting-inline">
                <div>
                  <span className="setting-label">英文朗读</span>
                  <p className="setting-note">开启后，认一认卡片在中文之后朗读英文名称。</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.english}
                  aria-label="英文朗读"
                  className={`switch${settings.english ? ' is-on' : ''}`}
                  data-testid="english-toggle"
                  onClick={() =>
                    onChangeSettings({ ...settings, english: !settings.english })
                  }
                >
                  <span className="switch-knob" />
                </button>
              </div>
            </section>

            <section className="panel" aria-labelledby="about-heading">
              <h2 className="panel-title" id="about-heading">
                关于
              </h2>
              <dl className="about-list">
                <div>
                  <dt>版本</dt>
                  <dd>1.0.0</dd>
                </div>
                <div>
                  <dt>语音</dt>
                  <dd>
                    中文与英文系统语音预生成，音效由程序合成
                  </dd>
                </div>
                <div>
                  <dt>数据</dt>
                  <dd>学习记录保存在本机，不上传，不跨设备同步。</dd>
                </div>
                <div>
                  <dt>离线</dt>
                  <dd>首次加载并完成缓存后，断网可完整使用。</dd>
                </div>
              </dl>
            </section>
          </div>

          <div className="parent-column">
            <section className="panel records-panel" aria-labelledby="records-heading">
              <h2 className="panel-title" id="records-heading">
                学习记录
              </h2>
              <p className="panel-desc">近 7 日使用情况，含完轮首次答对率。</p>
              <div className="day-list">
                {lastNDays(7).map((dayKey) => {
                  const record = getDay(data, dayKey);
                  const label = dayLabel(dayKey, today);
                  const summary = summarizeRounds(record.rounds);
                  const hasActivity =
                    record.usageMs > 0 ||
                    record.recognizeIds.length > 0 ||
                    record.rounds.length > 0;
                  return (
                    <article
                      key={dayKey}
                      className="day-row"
                      data-testid={`recent-day-${dayKey}`}
                    >
                      <div className="day-date">
                        <span className="day-main">{label.main}</span>
                        <span className="day-sub">{label.sub}</span>
                      </div>
                      {hasActivity ? (
                        <div className="day-data">
                          <span>时长 {formatMinutes(record.usageMs)} 分钟</span>
                          <span>认一认 {record.recognizeIds.length} 个</span>
                          <span>找一找 {record.rounds.length} 轮</span>
                          <span>首次答对率 {formatAccuracy(summary.accuracy)}</span>
                        </div>
                      ) : (
                        <div className="day-data day-empty">暂无学习记录</div>
                      )}
                    </article>
                  );
                })}
              </div>

              <div className="records-footer">
                <p className="setting-note">清除后，全部学习记录与已用时长统计归零，家长设置保留。</p>
                <button
                  type="button"
                  className="danger-button"
                  data-testid="clear-records"
                  onClick={() => setConfirmingClear(true)}
                >
                  清除学习记录
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {confirmingClear ? (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-title"
          data-testid="clear-dialog"
        >
          <div className="modal-card">
            <h2 className="modal-title" id="clear-title">
              确认清除学习记录
            </h2>
            <p className="modal-desc">
              将清空全部学习记录与已用时长统计，家长设置保留。此操作不可恢复。
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                data-testid="clear-cancel"
                onClick={() => setConfirmingClear(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="danger-button modal-confirm"
                data-testid="clear-confirm"
                onClick={clearRecords}
              >
                确认清除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
