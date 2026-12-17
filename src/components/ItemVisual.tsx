import type { ReactElement } from 'react';
import type { ShapeVisual, Visual } from '../content';

const SHAPE_PATHS: Record<ShapeVisual, ReactElement> = {
  circle: <circle cx="60" cy="60" r="45" />,
  square: <rect x="19" y="19" width="82" height="82" rx="10" />,
  triangle: <polygon points="60,14 108,102 12,102" />,
  rectangle: <rect x="10" y="32" width="100" height="56" rx="10" />,
  oval: <ellipse cx="60" cy="60" rx="48" ry="31" />,
  star: (
    <polygon points="60,13 73,45 108,47 81,69 90,103 60,84 30,103 39,69 12,47 47,45" />
  ),
  heart: (
    <path d="M60 103C28 81 13 60 13 43 13 26 26 15 41 15c8 0 15 4 19 11 4-7 11-11 19-11 15 0 28 11 28 28 0 17-15 38-47 60Z" />
  ),
  diamond: <polygon points="60,11 109,60 60,109 11,60" />,
};

export function ItemVisual({ visual }: { visual: Visual }) {
  if (visual.type === 'color') {
    return (
      <span
        className="visual visual-color"
        style={{ background: visual.value }}
        aria-hidden="true"
      />
    );
  }

  if (visual.type === 'emoji') {
    return (
      <span className="visual visual-emoji" aria-hidden="true">
        {visual.value}
      </span>
    );
  }

  return (
    <svg
      className="visual visual-shape"
      viewBox="0 0 120 120"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill={visual.value} stroke="#3A2E20" strokeWidth="7" strokeLinejoin="round">
        {SHAPE_PATHS[visual.shape]}
      </g>
    </svg>
  );
}
