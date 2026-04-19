/*
 * Inline SVG icon components per UI-SPEC (no @heroicons dep — saves ~60KB).
 *
 * Common props: { size = 20, color = 'currentColor', title }.
 * If `title` is provided, an SVG <title> is added (screen readers announce it).
 * Otherwise aria-hidden="true" marks the icon as decorative.
 *
 * All icons share viewBox="0 0 20 20" and stroke-based geometry for theme-aware coloring.
 */

function commonProps(size, title) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 20 20',
    fill: 'none',
    'aria-hidden': title ? undefined : true,
    role: title ? 'img' : undefined,
  };
}

export function IconInfo({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <circle cx="10" cy="10" r="8" stroke={color} strokeWidth="1.5" />
      <line x1="10" y1="9" x2="10" y2="14" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="10" cy="6.5" r="0.75" fill={color} />
    </svg>
  );
}

export function IconArrowUp({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M10 16V4M5 9l5-5 5 5"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconArrowDown({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M10 4v12M5 11l5 5 5-5"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconArrowFlat({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M4 10h12M11 5l5 5-5 5"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconChevron({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M5 8l5 5 5-5"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconCheck({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M4 10l4 4 8-8"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconAlert({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M10 3l8 14H2L10 3z"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <line x1="10" y1="8" x2="10" y2="12" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="10" cy="14.5" r="0.75" fill={color} />
    </svg>
  );
}

export function IconX({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M5 5l10 10M15 5L5 15"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconRefresh({ size = 20, color = 'currentColor', title }) {
  return (
    <svg {...commonProps(size, title)}>
      {title && <title>{title}</title>}
      <path
        d="M16 4v4h-4M4 16v-4h4"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 8a6 6 0 0110-2M15 12a6 6 0 01-10 2"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
