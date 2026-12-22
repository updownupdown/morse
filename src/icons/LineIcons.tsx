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
