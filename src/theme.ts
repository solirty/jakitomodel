import {defineTheme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';

// Neutralny motyw Astryx. Akcent interfejsu zostaje neutralny (złamana biel na ciemnym),
// a ciepły bursztyn lampki VU żyje tylko w tokenach "orange": w kształcie fali
// i w znaczniku tego, co właśnie gra.
export const appTheme = defineTheme({
  name: 'jakatomelodia',
  extends: themes[defaultThemeSlug],
  tokens: {
    '--color-icon-orange': ['#a9481a', '#f0a35e'],
    '--color-text-orange': ['#93400f', '#f4b57c'],
  },
});
