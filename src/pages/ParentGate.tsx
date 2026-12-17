import { useRef, useState } from 'react';
import { playEffect } from '../audio';

type ParentGateProps = {
  onSuccess: () => void;
  onCancel: () => void;
};

type MathQuestion = {
  a: number;
  b: number;
  op: '+' | '-';
  answer: number;
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createQuestion(): MathQuestion {
  if (Math.random() < 0.5) {
    const a = randomInt(2, 9);
    const b = randomInt(2, 9);
    return { a, b, op: '+', answer: a + b };
  }
  const a = randomInt(8, 18);
  const b = randomInt(2, Math.min(9, a - 1));
  return { a, b, op: '-', answer: a - b };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ParentGate({ onSuccess, onCancel }: ParentGateProps) {
  const [question, setQuestion] = useState<MathQuestion>(createQuestion);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const appendDigit = (digit: string) => {
    setError(null);
    playEffect('click');
    setAnswer((current) => (current.length >= 2 ? current : `${current}${digit}`));
  };

  const removeDigit = () => {
    setError(null);
    playEffect('click');
    setAnswer((current) => current.slice(0, -1));
  };

  const confirm = () => {
    if (answer.length === 0) return;
    if (Number.parseInt(answer, 10) === question.answer) {
      playEffect('click');
      onSuccess();
      return;
    }

    playEffect('wrong');
    setError('答案不正确，请完成新的题目。');
    setAnswer('');
    setQuestion(createQuestion());
    if (!prefersReducedMotion()) {
      cardRef.current?.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-8px)' },
          { transform: 'translateX(8px)' },
          { transform: 'translateX(-5px)' },
          { transform: 'translateX(5px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 280, easing: 'ease-in-out' },
      );
    }
  };

  return (
    <div className="gate-overlay" data-testid="parent-gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <div className="gate-card" ref={cardRef}>
        <header className="gate-header">
          <div>
            <h2 className="gate-title" id="gate-title">
              家长验证
            </h2>
            <p className="gate-desc">请完成计算后进入家长中心</p>
          </div>
          <button
            type="button"
            className="text-button"
            data-testid="gate-cancel"
            onClick={onCancel}
          >
            取消
          </button>
        </header>

        <p className="gate-question" data-testid="gate-question">
          {question.a} {question.op} {question.b} = ?
        </p>

        <div className="gate-answer" aria-live="polite" data-testid="gate-answer">
          {answer || '□'}
        </div>

        <div className="gate-keypad" aria-label="数字键盘">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              className="gate-key"
              data-testid={`gate-key-${digit}`}
              onClick={() => appendDigit(digit)}
            >
              {digit}
            </button>
          ))}
          <button type="button" className="gate-key gate-key-soft" data-testid="gate-delete" onClick={removeDigit}>
            删除
          </button>
          <button
            type="button"
            className="gate-key"
            data-testid="gate-key-0"
            onClick={() => appendDigit('0')}
          >
            0
          </button>
          <button
            type="button"
            className="gate-key gate-key-confirm"
            data-testid="gate-confirm"
            onClick={confirm}
          >
            确认
          </button>
        </div>

        {error ? (
          <p className="gate-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
