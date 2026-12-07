# Jakitomodel

Desktopowa przeglądarka do szybkiego podglądu modeli 3D z paczek assetów (np. z itch.io). Windows, Electron + React + Three.js.

![Jakitomodel: podgląd modelu, drzewo folderów i lista z miniaturkami](docs/screenshot.png)

## Pobieranie

Najnowsza wersja jest na stronie [Releases](https://github.com/solirty/jakitomodel/releases/latest):

- `Jakitomodel-Setup-<wersja>.exe`: instalator. Zainstalowana aplikacja sama sprawdza nowe wersje, pobiera je w tle i instaluje przy zamknięciu (albo od razu, przyciskiem „Uruchom ponownie”).
- `Jakitomodel-<wersja>-portable.exe`: jeden plik bez instalacji. Nie aktualizuje się sam.

Pliki nie są podpisane certyfikatem, więc przy pierwszym uruchomieniu Windows SmartScreen pokaże ostrzeżenie „System Windows ochronił komputer”: kliknij „Więcej informacji”, potem „Uruchom mimo to”. Kolejne aktualizacje instalują się już bez tego okna.

## Uruchomienie ze źródeł

```powershell
npm install
```

```powershell
npm run dev
```

Tryb deweloperski: Vite na porcie 5198 i okno Electrona z odświeżaniem na żywo.

```powershell
npm run build
```

```powershell
npm start
```

`build` sprawdza typy i buduje interfejs do `dist/`, a `start` uruchamia aplikację z tego buildu.

## Plik .exe

```powershell
npm run dist
```

Do folderu `release/` trafiają:

- `Jakitomodel-Setup-<wersja>.exe`: instalator z wyborem folderu i skrótem na pulpicie.
- `Jakitomodel-<wersja>-portable.exe`: jeden plik, który uruchamia się bez instalacji.

Obok exe trafiają `LICENSE.txt` i `THIRD_PARTY_LICENSES.txt` z licencjami użytych bibliotek. Ikonę rysuje skrypt `build/make-icon.mjs`.

## Nowe wydanie

```powershell
npm version patch
```

```powershell
git push --follow-tags
```

`npm version` podbija wersję w `package.json` i tworzy tag `v<wersja>` (zamiast `patch` może być `minor` albo `major`). Wypchnięty tag uruchamia GitHub Actions (`.github/workflows/release.yml`), które budują instalator i wersję portable na Windowsie i publikują je jako Release razem z `latest.yml`, z którego korzystają automatyczne aktualizacje.

## Co umie

- Formaty: GLB, glTF (także z Draco, Meshopt i teksturami KTX2), FBX, OBJ z MTL, STL, DAE (Collada), PLY (siatki i chmury punktów), 3MF. Tekstury PNG, JPG, WEBP, TGA i DDS.
- Biblioteka folderów: „Dodaj folder” dodaje paczkę, a w drzewie kliknięcie w folder otwiera go i rozwija (drugie kliknięcie zwija).
- Lista z miniaturkami: każdy model jest renderowany w tle, a miniaturki zapisują się na dysku, więc drugi raz pojawiają się od razu.
- Podgląd po lewej: obrót myszą, kółko przybliża, prawy przycisk przesuwa. Podłoga z siatką dopasowaną do wielkości modelu, widok siatki modelu (wireframe), powolne obracanie, wyśrodkowanie.
- Animacje: lista klipów z długością, odtwarzanie, pauza i przewijanie suwakiem. Postać z animacją „Idle” startuje od niej.
- Szczegóły: trójkąty, wierzchołki, siatki, materiały, tekstury, kości i wymiary w jednostkach pliku.
- Zgubione tekstury: gdy FBX albo OBJ wskazuje ścieżkę z komputera autora (np. `C:\Users\artist\...`), aplikacja szuka pliku po nazwie obok modelu, w folderach wyżej i w ich podfolderach (`Textures/` itp.). Czego nie znajdzie, wypisuje w ostrzeżeniu, a model rysuje w kolorze materiału zamiast na czarno.
- Przeciąganie modelu do silnika gry, Blendera lub Eksploratora. glTF jedzie razem ze swoim `.bin` i teksturami, OBJ razem z `.mtl`.
- README, LICENSE i CREDITS z paczki otwierają się w panelu bocznym z formatowaniem.
- Wyszukiwanie w bieżącym folderze i wszystkich podfolderach, ulubione z całej biblioteki.

## Klawisze

| Klawisz | Działanie |
| --- | --- |
| ↑ ↓ | poprzedni i następny model |
| ← → | obrót widoku o 30° (z Shift o 90°) |
| Spacja | odtwarzaj lub pauzuj animację |
| [ ] | poprzednia i następna animacja |
| W | siatka modelu |
| G | podłoga |
| R | powolne obracanie |
| C albo Home | wyśrodkuj widok |
| F | ulubione |
| Enter | otwórz folder lub dokument |
| Backspace | folder wyżej |
| Ctrl+F albo / | wyszukiwanie |

Ustawienia (biblioteka, ulubione, przełączniki podglądu, tryb jasny/ciemny) zapisują się w `%APPDATA%\Jakitomodel\settings.json`, miniaturki w `%APPDATA%\Jakitomodel\thumbs`.

## Licencja

[MIT](LICENSE). Licencje bibliotek i fontu Figtree (SIL OFL 1.1) są w `THIRD_PARTY_LICENSES.txt`, który powstaje przy budowaniu.
