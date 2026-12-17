import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { playVoiceSequence, type VoiceEntry } from '../audio';
import { phrases, type Category, type Item } from '../content';
import { BackIcon } from '../components/Icons';
import { ItemVisual } from '../components/ItemVisual';

type RecognizeProps = {
  category: Category;
  english: boolean;
  onBack: () => void;
  onTapItem: (itemId: string) => void;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Recognize({ category, english, onBack, onTapItem }: RecognizeProps) {
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    void playVoiceSequence([
      {
        file: phrases.enterRecognize.file,
        text: phrases.enterRecognize.text,
        lang: 'zh-CN',
      },
    ]);
  }, []);

  const handleTap = (item: Item) => {
    onTapItem(item.id);
    const entries: VoiceEntry[] = [
      { file: `zh/${item.id}.wav`, text: item.name, lang: 'zh-CN' },
    ];
    if (english) {
      entries.push({ file: `en/${item.id}.wav`, text: item.en, lang: 'en-US' });
    }
    void playVoiceSequence(entries);

    if (!prefersReducedMotion()) {
      cardRefs.current.get(item.id)?.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.06)' },
          { transform: 'scale(1)' },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    }
  };

  const style = {
    '--cat-color': category.color,
    '--cat-soft': category.soft,
  } as CSSProperties;

  return (
    <div className="screen recognize" style={style} data-testid="recognize" data-category={category.id}>
      <header className="topbar">
        <button className="back-button" type="button" aria-label="返回首页" onClick={onBack}>
          <BackIcon className="back-button-glyph" />
        </button>
        <h1 className="page-title">认一认</h1>
        <div className="category-chip">
          <span aria-hidden="true">{category.icon}</span>
          <span>{category.name}</span>
        </div>
      </header>

      <main className="recognize-main">
        <p className="recognize-hint">点按卡片，聆听名称</p>
        <div className="item-grid">
          {category.items.map((item) => (
            <button
              key={item.id}
              ref={(element) => {
                if (element) cardRefs.current.set(item.id, element);
                else cardRefs.current.delete(item.id);
              }}
              type="button"
              className="item-card"
              data-testid={`recognize-card-${item.id}`}
              aria-label={item.name}
              onClick={() => handleTap(item)}
            >
              <ItemVisual visual={item.visual} />
              <span className="item-name">{item.name}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
