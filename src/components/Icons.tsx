import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const baseProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  'aria-hidden': true,
} as const;

export function GearIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <path
        d="M19.4 13.2a7.7 7.7 0 0 0 0-2.4l1.8-1.4-1.7-3-2.2.7a7.6 7.6 0 0 0-2-1.2L14.8 3.6h-3.5l-.5 2.3a7.6 7.6 0 0 0-2 1.2l-2.2-.7-1.7 3 1.8 1.4a7.7 7.7 0 0 0 0 2.4l-1.8 1.4 1.7 3 2.2-.7a7.6 7.6 0 0 0 2 1.2l.5 2.3h3.5l.5-2.3a7.6 7.6 0 0 0 2-1.2l2.2.7 1.7-3-1.8-1.4Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BackIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M15 4 7 12l8 8"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SpeakerIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M4 9.2v5.6h3.6l5 4.2V5L7.6 9.2H4Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8M18.2 6a8.4 8.4 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StarIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.5 6.1 20.7l1.2-6.6L2.5 9.5l6.6-.9L12 2.6Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="m5 12.5 4.4 4.4L19 6.8"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
