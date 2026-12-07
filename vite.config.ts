import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error: wtyczka w czystym JS, bez typów
import {thirdPartyLicenses} from './build/vite-licenses.mjs';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    thirdPartyLicenses({
      extra: [
        {title: 'Figtree (font, SIL Open Font License 1.1)', file: 'node_modules/@astryxdesign/theme-neutral/fonts/figtree.LICENSE.txt'},
        // dekodery z public/decoders nie przechodzą przez bundler, więc wtyczka ich sama nie widzi
        {title: 'Draco 3D mesh decoder (Apache License 2.0)', file: 'build/licenses/draco.txt'},
        {title: 'Basis Universal texture transcoder (Apache License 2.0)', file: 'build/licenses/basis-universal.txt'},
      ],
    }),
  ],
  build: {outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000},
  // Wszystkie wejścia Astryx z góry: inaczej Vite optymalizuje je w trakcie
  // i na chwilę ładuje dwie kopie Reacta.
  optimizeDeps: {
    include: [
      '@astryxdesign/core/Banner',
      '@astryxdesign/core/Breadcrumbs',
      '@astryxdesign/core/Button',
      '@astryxdesign/core/Divider',
      '@astryxdesign/core/Drawer',
      '@astryxdesign/core/Link',
      '@astryxdesign/core/Markdown',
      '@astryxdesign/core/EmptyState',
      '@astryxdesign/core/Heading',
      '@astryxdesign/core/Icon',
      '@astryxdesign/core/IconButton',
      '@astryxdesign/core/Item',
      '@astryxdesign/core/Kbd',
      '@astryxdesign/core/Layout',
      '@astryxdesign/core/MetadataList',
      '@astryxdesign/core/Resizable',
      '@astryxdesign/core/Skeleton',
      '@astryxdesign/core/Slider',
      '@astryxdesign/core/SegmentedControl',
      '@astryxdesign/core/Spinner',
      '@astryxdesign/core/Stack',
      '@astryxdesign/core/Thumbnail',
      '@astryxdesign/core/Text',
      '@astryxdesign/core/TextInput',
      '@astryxdesign/core/Toast',
      '@astryxdesign/core/ToggleButton',
      '@astryxdesign/core/TreeList',
      '@astryxdesign/core/VisuallyHidden',
      '@astryxdesign/core/theme',
      '@astryxdesign/theme-neutral/built',
      '@lucasmarkes/hairline/react',
      'three',
      'react',
      'react-dom/client',
    ],
  },
});
