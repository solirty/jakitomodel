// Wtyczka Vite: zbiera licencje wszystkich pakietów, które trafiły do paczki interfejsu,
// i zapisuje je w dist/THIRD_PARTY_LICENSES.txt. Licencje MIT wymagają dołączenia tych informacji.
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

/** Katalog pakietu z node_modules, z którego pochodzi moduł (ostatnie node_modules w ścieżce). */
function packageRoot(id) {
  const path = id.split('?')[0].replaceAll('\\', '/');
  // .* jest zachłanne, więc dopasowanie zaczyna się od ostatniego node_modules w ścieżce
  const m = /^(.*\/node_modules\/)((?:@[^/]+\/)?[^/]+)/.exec(path);
  return m ? {name: m[2], dir: m[1] + m[2]} : null;
}

function licenseText(dir) {
  const file = readdirSync(dir).find(f => /^(licen[sc]e|copying)(\.(md|txt))?$/i.test(f));
  return file ? readFileSync(join(dir, file), 'utf8').trim() : null;
}

export function thirdPartyLicenses({extra = []} = {}) {
  return {
    name: 'third-party-licenses',
    apply: 'build',
    generateBundle() {
      const packages = new Map();
      for (const id of this.getModuleIds()) {
        const pkg = packageRoot(id);
        if (pkg && !packages.has(pkg.name) && existsSync(join(pkg.dir, 'package.json'))) packages.set(pkg.name, pkg.dir);
      }
      const sections = [...packages]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, dir]) => {
          const meta = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
          const text = licenseText(dir) ?? `Licencja: ${meta.license ?? 'nieznana'} (pakiet nie zawiera pliku z tekstem licencji).`;
          return `${name} ${meta.version} (${meta.license ?? '?'})\n${'-'.repeat(60)}\n${text}`;
        });
      for (const {title, file} of extra) {
        if (existsSync(file)) sections.push(`${title}\n${'-'.repeat(60)}\n${readFileSync(file, 'utf8').trim()}`);
      }
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD_PARTY_LICENSES.txt',
        source: `Jakitomodel korzysta z poniższego oprogramowania i zasobów.\nThird-party software and assets used by Jakitomodel.\n\n${sections.join('\n\n\n')}\n`,
      });
    },
  };
}
