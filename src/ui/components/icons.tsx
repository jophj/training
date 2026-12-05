import { Icon, type IconProps } from '@chakra-ui/react';
import type { ReactNode } from 'react';

/**
 * The Phase 2 icon set: inline SVG on a 24x24 grid, stroked with currentColor, drawn through
 * Chakra's Icon primitive (no icon package). Decorative (aria-hidden) unless given a `label`,
 * which callers take from a copy module.
 */
export interface GlyphProps extends Omit<IconProps, 'children' | 'asChild'> {
  /** Accessible name. Omit for a decorative icon next to visible text. */
  label?: string;
}

function Glyph({ label, children, ...rest }: GlyphProps & { children: ReactNode }) {
  return (
    // Chakra's Icon sets aria-hidden itself, so the accessibility attributes go on the Icon.
    <Icon
      asChild
      boxSize="24px"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...rest}
    >
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: the Icon merges role and aria-label onto this svg */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </Icon>
  );
}

export function SearchIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </Glyph>
  );
}

export function CloseIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Glyph>
  );
}

export function PlusIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 5v14M5 12h14" />
    </Glyph>
  );
}

export function MinusIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M5 12h14" />
    </Glyph>
  );
}

export function CheckIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </Glyph>
  );
}

export function MoreIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </Glyph>
  );
}

export function SwapIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </Glyph>
  );
}

/** Chevron pointing left: marks the next set to log. */
export function NextSetIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M14 6l-6 6 6 6" />
    </Glyph>
  );
}

export function TrashIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M10 11v6M14 11v6" />
    </Glyph>
  );
}

export function ArrowUpIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </Glyph>
  );
}

export function ArrowDownIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 5v14M19 12l-7 7-7-7" />
    </Glyph>
  );
}

export function ChevronRightIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M9 6l6 6-6 6" />
    </Glyph>
  );
}

export function BackIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M15 18l-6-6 6-6" />
    </Glyph>
  );
}
