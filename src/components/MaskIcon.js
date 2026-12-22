import { useId } from "react";

// Masquerade mask outline with both eye holes cut out (even-odd fill).
const MASK_PATH =
  "M6 24C6 11 25 4 41 9.5c8.5 3 14 7.5 19 13 5-5.5 10.5-10 19-13C95 4 114 11 114 24c0 15-14.5 27-31 26-10.5-.6-17-7-23-13.5C54 43 47.5 49.4 37 50 20.5 51 6 39 6 24Z" +
  "M23 28.5c4-7.5 18-9.5 26.5-1.5-6 7-20 8-26.5 1.5Z" +
  "M97 28.5c-4-7.5-18-9.5-26.5-1.5 6 7 20 8 26.5 1.5Z";

/** Static mask mark in the SecondDate gradient. */
export function MaskIcon({ className = "w-10 h-6", glow = false }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 120 56" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`mg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff356e" />
          <stop offset="55%" stopColor="#ff5b4c" />
          <stop offset="100%" stopColor="#ff9f43" />
        </linearGradient>
        <linearGradient id={`ms-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {glow && <path d={MASK_PATH} fill="#ff4d6d" fillRule="evenodd" opacity="0.45" filter="blur(6px)" />}
      <path d={MASK_PATH} fill={`url(#mg-${id})`} fillRule="evenodd" />
      <path d={MASK_PATH} fill={`url(#ms-${id})`} fillRule="evenodd" />
      {/* Filigree */}
      <path
        d="M41 14c6 1 11 4.5 15 9M79 14c-6 1-11 4.5-15 9"
        stroke="#fff"
        strokeOpacity="0.35"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default MaskIcon;
