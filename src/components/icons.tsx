import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const strokeDefaults = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function BrandMarkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        d="M5 12v2M9 8v8M13 5v14M17 9v6M21 11v2"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="m8 5 11 7-11 7V5Z" fill="currentColor" />
    </svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />
    </svg>
  );
}

export function PrevIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M19 20 9 12l10-8v16ZM5 19V5" {...strokeDefaults} />
    </svg>
  );
}

export function NextIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="m5 4 10 8-10 8V4ZM19 5v14" {...strokeDefaults} />
    </svg>
  );
}

export function ShuffleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        d="M16 3h5v5M4 6h3.5c5 0 5 12 10 12H21M4 18h3.5c1.4 0 2.5-.9 3.5-2.2M15.5 8.2C16.2 6.9 17 6 18.5 6H21"
        {...strokeDefaults}
      />
    </svg>
  );
}

export function RepeatIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"
        {...strokeDefaults}
      />
    </svg>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" {...strokeDefaults} />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" {...strokeDefaults} />
    </svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="3" {...strokeDefaults} />
      <path
        d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.5 1A7 7 0 0 0 14.4 5L14 2h-4l-.4 3A7 7 0 0 0 7.6 7l-2.5-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.5-1a7 7 0 0 0 2 2L10 22h4l.4-3a7 7 0 0 0 2-2l2.5 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ComputerIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="3" y="4" width="18" height="13" rx="2" {...strokeDefaults} />
      <path d="M8 21h8M12 17v4" {...strokeDefaults} />
    </svg>
  );
}

export function SpeakerIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="7" y="3" width="10" height="18" rx="5" {...strokeDefaults} />
      <path d="M10 8h4M10 16h4" {...strokeDefaults} />
    </svg>
  );
}

export function TvIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="3" y="5" width="18" height="13" rx="2" {...strokeDefaults} />
    </svg>
  );
}

export function RotatePhoneIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="7" y="2" width="10" height="20" rx="2" {...strokeDefaults} />
      <path d="M4 8a8 8 0 0 1 5-5M4 8V4M4 8h4" {...strokeDefaults} />
    </svg>
  );
}
