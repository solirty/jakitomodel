<p align="center">
  <img src="build/icon.png" width="128" height="128" alt="Jakitomodel icon">
</p>

<h1 align="center">Jakitomodel</h1>

<p align="center">A desktop browser for quickly previewing 3D models from asset packs (for example from itch.io).<br>Windows, Electron + React + Three.js.</p>

![Jakitomodel: model preview, folder tree and a list with thumbnails](docs/screenshot.png)

## Download

Get the latest version from the [Releases](https://github.com/solirty/jakitomodel/releases/latest) page:

- `Jakitomodel-Setup-<version>.exe`: the installer. The installed app checks for new versions, downloads them in the background and installs them when you close it (or right away with the “Restart” button).
- `Jakitomodel-<version>-portable.exe`: a single file that runs without installing. It doesn’t update itself.

The files aren’t code-signed, so the first time you run them Windows SmartScreen shows “Windows protected your PC”: click “More info”, then “Run anyway”. Later updates install without that prompt.

## Features

- Formats: GLB, glTF (including Draco, Meshopt and KTX2 textures), FBX, OBJ with MTL, STL, DAE (Collada), PLY (meshes and point clouds) and 3MF. Textures in PNG, JPG, WEBP, TGA and DDS.
- Folder library: “Add folder” adds a pack. In the tree, clicking a folder opens and expands it (click again to collapse).
- List with thumbnails: every model is rendered in the background and the thumbnails are cached on disk, so the second time they show up instantly.
- Preview on the left: drag to rotate, scroll to zoom, right-drag to pan. A floor grid sized to the model, wireframe view, slow auto-rotation and re-centering.
- Animations: a list of clips with their length, play, pause and a scrub slider. Characters with an “Idle” clip start with it.
- Details: triangles, vertices, meshes, materials, textures, bones and dimensions in the file’s units.
- Lost textures: when an FBX or OBJ points to a path on the author’s computer (like `C:\Users\artist\...`), the app looks for the file by name next to the model, in the folders above it and in their subfolders (`Textures/` and so on). Whatever it can’t find is listed in a warning, and the model is drawn in its material color instead of black.
- Drag a model into a game engine, Blender or Explorer. A glTF brings its `.bin` and textures along, an OBJ its `.mtl`.
- README, LICENSE and CREDITS files from a pack open in a side panel with formatting.
- Search in the current folder and all its subfolders, plus favorites from the whole library.
- English and Polish interface: switch with the language button in the top right corner.

## Keyboard

| Key | Action |
| --- | --- |
| ↑ ↓ | previous and next model |
| ← → | rotate the view by 30° (90° with Shift) |
| Space | play or pause the animation |
| [ ] | previous and next animation |
| W | wireframe |
| G | floor grid |
| R | slow rotation |
| C or Home | center the view |
| F | favorite |
| Enter | open a folder or document |
| Backspace | up one folder |
| Ctrl+F or / | search |

Settings (library, favorites, preview toggles, light/dark mode, language) are saved in `%APPDATA%\Jakitomodel\settings.json`, thumbnails in `%APPDATA%\Jakitomodel\thumbs`.

## Running from source

```powershell
npm install
```

```powershell
npm run dev
```

Development mode: Vite on port 5198 and an Electron window with live reload.

```powershell
npm run build
```

```powershell
npm start
```

`build` type-checks and builds the interface into `dist/`, and `start` runs the app from that build.

## Building the .exe

```powershell
npm run dist
```

The `release/` folder gets:

- `Jakitomodel-Setup-<version>.exe`: an installer with a folder choice and a desktop shortcut.
- `Jakitomodel-<version>-portable.exe`: a single file that runs without installing.

`LICENSE.txt` and `THIRD_PARTY_LICENSES.txt` (licenses of the bundled libraries) are placed next to the exe. The icon is drawn by `build/make-icon.mjs`.

## Publishing a release

```powershell
npm version patch
```

```powershell
git push --follow-tags
```

`npm version` bumps the version in `package.json` and creates a `v<version>` tag (use `minor` or `major` instead of `patch` as needed). The pushed tag starts GitHub Actions (`.github/workflows/release.yml`), which builds the installer and the portable version on Windows and publishes them as a release together with `latest.yml`, the file the auto-updater reads.

## Translations

All interface text lives in `src/lib/i18n.tsx`: one dictionary per language, with English as the default. To add a language, copy the `pl` dictionary, translate it and add an entry to `LANGUAGES`. TypeScript reports any missing key.

## License

[MIT](LICENSE). Licenses of the bundled libraries and of the Figtree font (SIL OFL 1.1) are in `THIRD_PARTY_LICENSES.txt`, generated during the build.
