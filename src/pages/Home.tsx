import type { CSSProperties } from 'react';
import { playVoiceSequence } from '../audio';
import { categories, content } from '../content';
import { CheckIcon, GearIcon } from '../components/Icons';

type HomeProps = {
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  onStartRecognize: () => void;
  onStartFind: () => void;
  onOpenGate: () => void;
};

export function Home({
  selectedCategoryId,
  onSelectCategory,
  onStartRecognize,
  onStartFind,
  onOpenGate,
}: HomeProps) {
  const selectCategory = (categoryId: string) => {
    onSelectCategory(categoryId);
    const category = categories.find((entry) => entry.id === categoryId);
    if (category) {
      void playVoiceSequence([
        { file: `categories/${category.id}.wav`, text: category.name, lang: 'zh-CN' },
      ]);
    }
  };

  return (
    <div className="screen home" data-testid="home" data-category={selectedCategoryId}>
      <header className="home-header">
        <div className="brand">
          <img
            className="brand-logo"
            src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
            alt=""
            draggable={false}
          />
          <div className="brand-copy">
            <span className="brand-name">{content.appName}</span>
            <span className="brand-sub">宝宝认知启蒙</span>
          </div>
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label="家长入口"
          data-testid="parent-entry"
          onClick={onOpenGate}
        >
          <GearIcon className="icon-button-glyph" />
        </button>
      </header>

      <main className="home-main">
        <section className="home-section" aria-labelledby="category-heading">
          <h2 className="section-label" id="category-heading">
            认知主题
          </h2>
          <div className="category-grid">
            {categories.map((category) => {
              const selected = category.id === selectedCategoryId;
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`category-tile${selected ? ' is-selected' : ''}`}
                  style={{ '--tile-color': category.color } as CSSProperties}
                  aria-pressed={selected}
                  data-testid={`category-${category.id}`}
                  onClick={() => selectCategory(category.id)}
                >
                  <span className="category-icon" aria-hidden="true">
                    {category.icon}
                  </span>
                  <span className="category-name">{category.name}</span>
                  {selected ? (
                    <span className="category-check" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        <section className="home-section" aria-labelledby="mode-heading">
          <h2 className="section-label" id="mode-heading">
            选择玩法
          </h2>
          <div className="mode-grid">
            <button
              type="button"
              className="mode-card mode-recognize"
              data-testid="mode-recognize"
              onClick={onStartRecognize}
            >
              <span className="mode-icon" aria-hidden="true">
                👀
              </span>
              <span className="mode-title">认一认</span>
              <span className="mode-desc">点按卡片，聆听名称</span>
            </button>
            <button
              type="button"
              className="mode-card mode-find"
              data-testid="mode-find"
              onClick={onStartFind}
            >
              <span className="mode-icon" aria-hidden="true">
                🔍
              </span>
              <span className="mode-title">找一找</span>
              <span className="mode-desc">听清名称，选出图片</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
