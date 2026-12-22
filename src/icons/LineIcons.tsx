import React from "react";

// Outline icons, drawn with strokes in the current text colour.
// Every child sets fill="none", so a `fill` set on the <svg> by CSS
// (as the older, filled icons expect) doesn't paint them in.
const LineIcon = ({ children }: { children: React.ReactNode }) => (
  <svg
    className="line-icon"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {children}
  </svg>
);

// ========== Interface ========== //
export const SlidersIcon = () => (
  <LineIcon>
    <path fill="none" d="M4 8h8.5M17.5 8H20M4 16h2.5M11.5 16H20" />
    <circle fill="none" cx="15" cy="8" r="2.5" />
    <circle fill="none" cx="9" cy="16" r="2.5" />
  </LineIcon>
);

export const ChevronLeftIcon = () => (
  <LineIcon>
    <path fill="none" d="M14.5 6 8.5 12l6 6" />
  </LineIcon>
);

export const ChevronRightIcon = () => (
  <LineIcon>
    <path fill="none" d="m9.5 6 6 6-6 6" />
  </LineIcon>
);

export const ChevronDownIcon = () => (
  <LineIcon>
    <path fill="none" d="m6 9.5 6 6 6-6" />
  </LineIcon>
);

export const OnAirIcon = () => (
  <LineIcon>
    <circle fill="none" cx="12" cy="11" r="1.6" />
    <path fill="none" d="M12 12.6V21M9.5 21h5" />
    <path fill="none" d="M8.5 7.5a5 5 0 0 0 0 7M15.5 7.5a5 5 0 0 1 0 7" />
    <path fill="none" d="M5.6 4.6a9 9 0 0 0 0 12.8M18.4 4.6a9 9 0 0 1 0 12.8" />
  </LineIcon>
);

export const ChatIcon = () => (
  <LineIcon>
    <path
      fill="none"
      d="M4 6.5A2.5 2.5 0 0 1 6.5 4h7A2.5 2.5 0 0 1 16 6.5v4a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 4 10.5z"
    />
    <path
      fill="none"
      d="M18.5 9A1.5 1.5 0 0 1 20 10.5v4a2.5 2.5 0 0 1-2.5 2.5V20l-3.5-3h-3"
    />
  </LineIcon>
);

// ========== Navigation and modes ========== //
export const HomeLineIcon = () => (
  <LineIcon>
    <path fill="none" d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
  </LineIcon>
);

// An open book
export const LearnIcon = () => (
  <LineIcon>
    <path fill="none" d="M12 6.5C10.5 5.2 8.4 4.5 4 4.5v13c4.4 0 6.5.7 8 2 1.5-1.3 3.6-2 8-2v-13c-4.4 0-6.5.7-8 2z" />
    <path fill="none" d="M12 6.5v13" />
  </LineIcon>
);

// A telegraph key: knob, lever and base
export const KeyIcon = () => (
  <LineIcon>
    <circle fill="none" cx="7" cy="9" r="2.5" />
    <path fill="none" d="M9.5 9.5 19 12M15 11v4.5M3.5 19.5h17M5.5 19.5v-2.5a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v2.5" />
  </LineIcon>
);

// A over dit-dah, with arrows between
export const TranslateLineIcon = () => (
  <LineIcon>
    <path fill="none" d="M3.5 11 6.5 3.5 9.5 11M4.6 8.5h3.8" />
    <path fill="none" d="M14 17.5h.01M17 17.5h3.5" />
    <path fill="none" d="M13.5 6h5.5l-2-2M19 8.5h-5.5l2 2" />
    <path fill="none" d="M4.5 15.5v1.5a2 2 0 0 0 2 2H9m0 0-1.6-1.6M9 19l-1.6 1.6" />
  </LineIcon>
);

// Dit-dah going out
export const SendLineIcon = () => (
  <LineIcon>
    <path fill="none" d="M12 14V4.5m0 0L8.5 8M12 4.5 15.5 8" />
    <path fill="none" d="M4 19.5h.01M8 19.5h4M16 19.5h4" />
  </LineIcon>
);

// Headphones
export const ReceiveLineIcon = () => (
  <LineIcon>
    <path fill="none" d="M4 15v-3a8 8 0 0 1 16 0v3" />
    <path fill="none" d="M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z" />
  </LineIcon>
);

// ========== Controls ========== //
export const ReplayIcon = () => (
  <LineIcon>
    <path fill="none" d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" />
    <path fill="none" d="M4.5 4.5V9H9" />
  </LineIcon>
);

export const SpeakerLineIcon = () => (
  <LineIcon>
    <path fill="none" d="M4 9.5h3l4.5-4v13L7 14.5H4z" />
    <path fill="none" d="M15 9a4 4 0 0 1 0 6M17.8 6.5a7.5 7.5 0 0 1 0 11" />
  </LineIcon>
);

export const BackspaceLineIcon = () => (
  <LineIcon>
    <path fill="none" d="M8.5 5.5H19a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H8.5L3 12z" />
    <path fill="none" d="m11 9.5 5 5M16 9.5l-5 5" />
  </LineIcon>
);

export const EyeIcon = () => (
  <LineIcon>
    <path fill="none" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle fill="none" cx="12" cy="12" r="2.8" />
  </LineIcon>
);

export const SkipIcon = () => (
  <LineIcon>
    <path fill="none" d="M5 6.5 12 12l-7 5.5zM12.5 6.5l7 5.5-7 5.5z" />
  </LineIcon>
);

export const StopLineIcon = () => (
  <LineIcon>
    <rect fill="none" x="6" y="6" width="12" height="12" rx="2" />
  </LineIcon>
);
