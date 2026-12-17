import { useRef } from 'react';
import type { CSSProperties } from 'react';
import { itemById, promptText, type Category, type Item } from '../content';
import { BackIcon, SpeakerIcon, StarIcon } from '../components/Icons';
import { ItemVisual } from '../components/ItemVisual';
import type { FindSession } from '../find';

type FindPageProps = {
  session: FindSession;
  category: Category;
  onBack: () => void;
  onChoose: (itemId: string) => void;
  onReplayPrompt: () => void;
  onRestart: () => void;
  onHome: () => void;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isDone(session: FindSession, index: number): boolean {
  if (session.phase === 'complete') return true;
  if (index < session.index) return true;
  if (index === session.index && session.phase === 'correct') return true;
  return false;
}

export function FindPage({
  session,
  category,
  onBack,
  onChoose,
  onReplayPrompt,
  onRestart,
  onHome,
}: FindPageProps) {
  const optionRefs = useRef(new Map<string, HTMLButtonElement>());
  const current = session.questions[session.index];
  const answerItem = current ? itemById.get(current.answerId) : undefined;
  const complete = session.phase === 'complete';

  const handlePick = (item: Item) => {
    if (session.phase !== 'answering' || !current) return;
    if (item.id !== current.answerId && !prefersReducedMotion()) {
      optionRefs.current.get(item.id)?.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-9px)' },
          { transform: 'translateX(9px)' },
          { transform: 'translateX(-6px)' },
          { transform: 'translateX(6px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 280, easing: 'ease-in-out' },
      );
    }
    onChoose(item.id);
  };

  const style = {
    '--cat-color': category.color,
    '--cat-soft': category.soft,
  } as CSSProperties;

  return (
    <div
      className="screen find"
      style={style}
      data-testid="find-page"
      data-category={category.id}
      data-answer-id={complete ? undefined : current?.answerId}
      data-option-count={session.optionCount}
      data-phase={session.phase}
    >
      <header className="topbar">
        <button className="back-button" type="button" aria-label="返回首页" onClick={onBack}>
          <BackIcon className="back-button-glyph" />
        </button>
        <h1 className="page-title">找一找</h1>
        <div className="category-chip">
          <span aria-hidden="true">{category.icon}</span>
          <span>{category.name}</span>
        </div>
      </header>

      {complete ? (
        <main className="complete-main">
          <section className="complete-card" data-testid="find-complete">
            <div className="complete-stars" aria-hidden="true">
              <StarIcon className="complete-star star-one" />
              <StarIcon className="complete-star star-two" />
              <StarIcon className="complete-star star-three" />
            </div>
            <h2 className="complete-title">太棒了，你完成了！</h2>
            <p className="complete-sub">
              本轮首次答对 {session.firstTryCorrect} / {session.questions.length} 题
            </p>
            <div className="complete-actions">
              <button
                type="button"
                className="primary-button"
                data-testid="find-restart"
                onClick={onRestart}
              >
                再玩一次
              </button>
              <button
                type="button"
                className="secondary-button"
                data-testid="find-home"
                onClick={onHome}
              >
                返回首页
              </button>
            </div>
          </section>
        </main>
      ) : (
        <main className="find-main">
          <div className="find-status">
            {answerItem ? (
              <button
                type="button"
                className="prompt-card"
                data-testid="replay-prompt"
                aria-label="重新播放语音"
                onClick={onReplayPrompt}
              >
                <span className="prompt-icon" aria-hidden="true">
                  <SpeakerIcon className="prompt-icon-glyph" />
                </span>
                <span className="prompt-text">{promptText(answerItem)}</span>
              </button>
            ) : null}
            <div
              className="progress-dots"
              role="img"
              aria-label={`第 ${session.index + 1} 题，共 ${session.questions.length} 题`}
            >
              {session.questions.map((question, index) => (
                <span
                  key={question.answerId}
                  className={`progress-dot${isDone(session, index) ? ' is-done' : ''}${
                    index === session.index && session.phase === 'answering' ? ' is-current' : ''
                  }`}
                />
              ))}
            </div>
          </div>

          <div
            className="find-options"
            data-count={current?.optionIds.length ?? 0}
            style={{ '--options': current?.optionIds.length ?? 3 } as CSSProperties}
          >
            {current?.optionIds.map((optionId) => {
              const item = itemById.get(optionId);
              if (!item) return null;
              const isCorrect = session.phase === 'correct' && optionId === current.answerId;
              const isHint =
                session.phase === 'answering' &&
                session.wrongCount >= 2 &&
                optionId === current.answerId;
              return (
                <button
                  key={optionId}
                  ref={(element) => {
                    if (element) optionRefs.current.set(optionId, element);
                    else optionRefs.current.delete(optionId);
                  }}
                  type="button"
                  className={`option-card${isCorrect ? ' is-correct' : ''}${
                    isHint ? ' is-hint' : ''
                  }`}
                  data-testid={`find-option-${optionId}`}
                  aria-label={item.name}
                  onClick={() => handlePick(item)}
                >
                  <ItemVisual visual={item.visual} />
                </button>
              );
            })}
          </div>
        </main>
      )}
    </div>
  );
}
