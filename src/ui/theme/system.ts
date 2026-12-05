import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react';

// The UI is dark only: no color-mode toggle. Every overridden semantic token carries the same
// value for light and dark, so the UI stays dark even where the `dark` class is missing (tests).
function fixed(value: string) {
  return { value: { _light: value, _dark: value } };
}

const config = defineConfig({
  theme: {
    tokens: {
      fonts: {
        heading: { value: "'Space Grotesk Variable', 'Space Grotesk', sans-serif" },
        body: { value: "'Inter Variable', 'Inter', system-ui, sans-serif" },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: fixed('#0E0F11'),
          panel: fixed('#17191C'),
          subtle: fixed('#17191C'),
          muted: fixed('#24272B'),
          emphasized: fixed('#2A2D32'),
        },
        fg: {
          DEFAULT: fixed('#F2F3F5'),
          muted: fixed('#9BA1A9'),
          subtle: fixed('#6B7178'),
        },
        border: {
          DEFAULT: fixed('#2A2D32'),
          muted: fixed('#22252A'),
          emphasized: fixed('#3A3E44'),
        },
        // Secondary buttons use the gray palette.
        gray: {
          subtle: fixed('#2A2D32'),
          muted: fixed('#3A3E44'),
          emphasized: fixed('#4A4F56'),
          fg: fixed('#F2F3F5'),
          solid: fixed('#F2F3F5'),
          contrast: fixed('#0E0F11'),
          border: fixed('#2A2D32'),
          focusRing: fixed('#9BA1A9'),
        },
        // Lime accent: colorPalette="accent".
        accent: {
          solid: fixed('#C6F432'),
          contrast: fixed('#0E0F11'),
          fg: fixed('#C6F432'),
          subtle: fixed('rgba(198, 244, 50, 0.12)'),
          muted: fixed('rgba(198, 244, 50, 0.2)'),
          emphasized: fixed('#E3FF8A'),
          border: fixed('#C6F432'),
          focusRing: fixed('#C6F432'),
        },
        // Destructive actions only: colorPalette="danger" (Discard session, Remove exercise).
        danger: {
          solid: fixed('#E5484D'),
          contrast: fixed('#0E0F11'),
          fg: fixed('#FF7B7F'),
          subtle: fixed('rgba(229, 72, 77, 0.12)'),
          muted: fixed('rgba(229, 72, 77, 0.2)'),
          emphasized: fixed('rgba(229, 72, 77, 0.3)'),
          border: fixed('#E5484D'),
          focusRing: fixed('#FF7B7F'),
        },
      },
    },
    recipes: {
      button: {
        base: {
          borderRadius: 'full',
          fontWeight: 'semibold',
        },
        // 48px is the tap minimum, so xl is the default size.
        defaultVariants: {
          size: 'xl',
        },
      },
    },
  },
  globalCss: {
    html: {
      colorScheme: 'dark',
    },
    body: {
      bg: 'bg',
      color: 'fg',
      fontVariantNumeric: 'tabular-nums',
      // Font smoothing is already antialiased by Chakra's preflight on html.
      minHeight: '100vh',
    },
  },
});

export const system = createSystem(defaultConfig, config);
