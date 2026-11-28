import { ar } from "../content/ar";

export function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 440 340"
      className="w-100 h-auto"
      role="img"
      aria-label={ar.home.heroIllustrationLabel}
    >
      <defs>
        <linearGradient id="heroCardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--color-primary)" />
          <stop offset="100%" stopColor="var(--color-primary-dark)" />
        </linearGradient>
      </defs>

      <circle
        cx="225"
        cy="172"
        r="136"
        fill="var(--color-primary-soft)"
        opacity="0.7"
      />
      <circle cx="345" cy="88" r="46" fill="var(--color-mint)" opacity="0.55" />
      <circle
        cx="88"
        cy="248"
        r="36"
        fill="var(--color-primary-light)"
        opacity="0.35"
      />

      <rect
        x="68"
        y="56"
        width="256"
        height="218"
        rx="24"
        fill="var(--color-white)"
        stroke="var(--color-border)"
        strokeWidth="2"
      />

      <rect
        x="68"
        y="56"
        width="256"
        height="54"
        rx="24"
        fill="url(#heroCardGrad)"
      />
      <rect x="68" y="88" width="256" height="22" fill="url(#heroCardGrad)" />
      <circle
        cx="102"
        cy="83"
        r="13"
        fill="var(--color-white)"
        opacity="0.22"
      />
      <path
        d="M97 83h10M102 78v10"
        stroke="var(--color-white)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect
        x="130"
        y="75"
        width="128"
        height="10"
        rx="5"
        fill="var(--color-white)"
        opacity="0.92"
      />
      <rect
        x="158"
        y="92"
        width="100"
        height="6"
        rx="3"
        fill="var(--color-mint)"
        opacity="0.9"
      />

      <circle
        cx="136"
        cy="166"
        r="30"
        fill="var(--color-primary-tint)"
        stroke="var(--color-primary-light)"
        strokeWidth="3"
      />
      <circle cx="136" cy="156" r="11" fill="var(--color-navy)" />
      <path
        d="M115 190c3-13 11-19 21-19s18 6 21 19"
        fill="var(--color-primary)"
      />
      <path
        d="M126 172c0 8 4 13 10 13s10-5 10-13"
        fill="none"
        stroke="var(--color-white)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      <rect
        x="182"
        y="142"
        width="112"
        height="12"
        rx="6"
        fill="var(--color-navy)"
        opacity="0.88"
      />
      <rect
        x="206"
        y="162"
        width="88"
        height="9"
        rx="4.5"
        fill="var(--color-text-muted)"
        opacity="0.45"
      />
      <rect
        x="194"
        y="182"
        width="100"
        height="24"
        rx="12"
        fill="var(--color-amber-soft)"
      />
      <path
        d="M280 189l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6 1.8-3.6Z"
        fill="var(--color-amber)"
      />
      <rect
        x="206"
        y="191"
        width="58"
        height="6"
        rx="3"
        fill="var(--color-amber)"
        opacity="0.7"
      />

      <rect
        x="96"
        y="220"
        width="66"
        height="32"
        rx="10"
        fill="var(--color-primary-tint)"
        stroke="var(--color-primary-light)"
        strokeWidth="1.5"
      />
      <rect
        x="172"
        y="220"
        width="66"
        height="32"
        rx="10"
        fill="var(--color-primary)"
      />
      <rect
        x="248"
        y="220"
        width="50"
        height="32"
        rx="10"
        fill="var(--color-primary-tint)"
        stroke="var(--color-primary-light)"
        strokeWidth="1.5"
      />
      <rect
        x="108"
        y="233"
        width="42"
        height="6"
        rx="3"
        fill="var(--color-primary-dark)"
        opacity="0.75"
      />
      <rect
        x="184"
        y="233"
        width="42"
        height="6"
        rx="3"
        fill="var(--color-white)"
      />
      <rect
        x="258"
        y="233"
        width="30"
        height="6"
        rx="3"
        fill="var(--color-primary-dark)"
        opacity="0.75"
      />

      <rect
        x="266"
        y="174"
        width="126"
        height="96"
        rx="18"
        fill="var(--color-navy)"
      />
      <circle cx="300" cy="208" r="15" fill="var(--color-primary)" />
      <path
        d="M294 208l4.5 4.5 7.5-8.5"
        fill="none"
        stroke="var(--color-white)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="324"
        y="201"
        width="52"
        height="8"
        rx="4"
        fill="var(--color-white)"
        opacity="0.92"
      />
      <rect
        x="334"
        y="216"
        width="42"
        height="6"
        rx="3"
        fill="var(--color-mint)"
        opacity="0.85"
      />
      <rect
        x="284"
        y="238"
        width="90"
        height="14"
        rx="7"
        fill="var(--color-navy-light)"
      />
      <rect
        x="298"
        y="243"
        width="62"
        height="4"
        rx="2"
        fill="var(--color-primary-light)"
      />
    </svg>
  );
}
