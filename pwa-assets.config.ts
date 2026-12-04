import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// The source image already carries its own full-bleed #0E0F11 square and a centred mark inside the
// maskable safe zone, so the maskable and apple-touch outputs need no extra padding and no white
// fill (the generator defaults to 30 percent padding on white, which would add a white frame).
const background = '#0E0F11';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0,
      resizeOptions: { background, fit: 'contain' },
    },
    apple: {
      ...minimal2023Preset.apple,
      padding: 0,
      resizeOptions: { background, fit: 'contain' },
    },
  },
  images: ['public/icon.svg'],
});
