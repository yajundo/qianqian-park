import { GearIcon, SpeakerIcon } from '../components/Icons';

type RestProps = {
  onOpenGate: () => void;
  onReplay: () => void;
};

export function Rest({ onOpenGate, onReplay }: RestProps) {
  return (
    <div className="screen rest" data-testid="rest-page">
      <div className="rest-sky" aria-hidden="true">
        <span className="rest-star star-a">✦</span>
        <span className="rest-star star-b">✦</span>
        <span className="rest-star star-c">✦</span>
        <span className="rest-star star-d">✦</span>
        <span className="rest-moon">🌙</span>
      </div>

      <button
        type="button"
        className="icon-button rest-gate"
        aria-label="家长入口"
        data-testid="rest-parent-entry"
        onClick={onOpenGate}
      >
        <GearIcon className="icon-button-glyph" />
      </button>

      <main className="rest-main">
        <h1 className="rest-title">今天玩到这里</h1>
        <p className="rest-subtitle">明天见</p>
        <p className="rest-note">今日学习时间已用完，感谢今天的探索。</p>
        <button type="button" className="rest-listen" data-testid="rest-replay" onClick={onReplay}>
          <SpeakerIcon className="rest-listen-glyph" />
          <span>重播语音</span>
        </button>
      </main>
    </div>
  );
}
