import { createSystem, defaultConfig, defineConfig } from '@chakra-ui/react';
import { appColumnMaxW } from './layout';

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
    // Every sheet in the app is a Drawer with placement bottom, portalled to body, so one override
    // limits all of them to the app column with no edit to any sheet file. Chakra's positioner is
    // fixed with left 0 and width 100vw; adding right 0, the max width and auto margins centers
    // it at the column width. At viewports up to 480px the max width does not bind and the
    // margins resolve to 0, so phones are unchanged. The content keeps width 100% of the
    // positioner. The backdrop is deliberately left full-window. Center-placement dialogs
    // (maxW sm) need nothing.
    slotRecipes: {
      drawer: {
        // Required by the type; Chakra's merge keeps the default drawer slots (see system.test.ts).
        slots: [],
        variants: {
          placement: {
            bottom: {
              positioner: {
                maxW: appColumnMaxW,
                insetInlineEnd: '0',
                mx: 'auto',
              },
            },
          },
        },
      },
      // Segmented controls: the default marks the selected segment only with a background one step
      // from the track (#2A2D32 on #24272B), which cannot be told apart on a phone. Same marking as
      // the Stats range control: muted text for the rest, full text and a border for the selected.
      segmentGroup: {
        slots: [],
        base: {
          item: { color: 'fg.muted', _checked: { color: 'fg' } },
          indicator: { borderWidth: '1px', borderColor: 'border.emphasized' },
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
      // dvh, not vh: with the browser toolbar visible 100vh is taller than the screen, and the
      // extra document height lets a swipe push the bottom bar up from the screen edge.
      minHeight: '100dvh',
    },
  },
});

export const system = createSystem(defaultConfig, config);
