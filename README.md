<p align="center">
  <img src="build/icon.png" width="128" height="128" alt="Jakitomodel icon">
</p>

<h1 align="center">Jakitomodel</h1>

<p align="center">
  A fast, lightweight 3D model browser for Windows.<br>
  Preview entire asset packs at a glance: thumbnails, animations and model statistics, without opening a 3D editor.
</p>

<p align="center">
  <a href="https://github.com/solirty/jakitomodel/releases/latest"><img src="https://img.shields.io/github/v/release/solirty/jakitomodel?label=release" alt="Latest release"></a>
  <a href="https://github.com/solirty/jakitomodel/releases"><img src="https://img.shields.io/github/downloads/solirty/jakitomodel/total" alt="Downloads"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D4" alt="Platform: Windows 10 and 11">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/solirty/jakitomodel" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#installation">Installation</a> ·
  <a href="#features">Features</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#building-from-source">Building from source</a>
</p>

![Jakitomodel showing a car model in the preview pane, the folder tree and a list of models with thumbnails](docs/screenshot.png)

## Overview

Asset packs from marketplaces such as itch.io often contain dozens of models spread across nested folders, in several formats, with texture paths pointing to the original author's machine. Jakitomodel lets you add those folders to a library, browse them with rendered thumbnails and inspect any model instantly. Once you find the right one, drag it straight into your game engine or Blender.

Jakitomodel is read-only: it never modifies, moves or copies your files.

## Installation

Download the latest version from the [Releases page](https://github.com/solirty/jakitomodel/releases/latest).

| File | Description |
| --- | --- |
| `Jakitomodel-Setup-<version>.exe` | Installer (recommended). Updates itself automatically. |
| `Jakitomodel-<version>-portable.exe` | Portable build that runs without installing. Does not update automatically. |

Installed copies check for updates in the background. A new version is downloaded silently and applied when the app closes, or right away from the **Restart** prompt.

> [!NOTE]
> The executables are not yet code-signed, so Windows SmartScreen may show a warning the first time you run them. Select **More info**, then **Run anyway**. Subsequent updates install without this prompt.

## Features

### Supported formats

| Category | Formats |
| --- | --- |
| Models | GLB, glTF (including Draco, Meshopt and KTX2), FBX, OBJ + MTL, STL, DAE (Collada), PLY (meshes and point clouds), 3MF |
| Textures | PNG, JPEG, WebP, TGA, DDS, KTX2 |

### Browsing

- **Folder library.** Add any number of asset folders and navigate them through an expandable folder tree.
- **Thumbnails.** Each model is rendered in the background and cached on disk, so revisiting a folder is instant.
- **Search.** Find models by name across the current folder and all of its subfolders.
- **Favorites.** Collect models from different packs in a single list.
- **Pack documentation.** README, LICENSE and CREDITS files open in a side panel with Markdown formatting.

### Preview

- **Interactive viewport.** Orbit, zoom and pan, with a floor grid scaled to the model, wireframe mode, auto-rotation and one-key framing.
- **Animations.** Browse clips with their durations, play, pause and scrub through the timeline. Characters start on their idle animation when one is available.
- **Model statistics.** Triangles, vertices, meshes, materials, textures, bones and dimensions.
- **Texture recovery.** When a model references textures by absolute paths from the author's computer, Jakitomodel searches for them by name in nearby folders (such as `Textures/`). Any files it cannot locate are listed in a warning, and affected materials fall back to their base color.

### Workflow

- **Drag and drop export.** Drag a model into a game engine, Blender or File Explorer. Dependent files travel with it: `.bin` buffers and textures for glTF, `.mtl` for OBJ.
- **Keyboard-first navigation.** Every common action has a shortcut (see below).
- **Light and dark themes.**
- **Localization.** The interface is available in English and Polish.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| <kbd>↑</kbd> <kbd>↓</kbd> | Previous / next model |
| <kbd>←</kbd> <kbd>→</kbd> | Rotate the view by 30° (90° with <kbd>Shift</kbd>) |
| <kbd>Space</kbd> | Play / pause the animation |
| <kbd>[</kbd> <kbd>]</kbd> | Previous / next animation |
| <kbd>W</kbd> | Toggle wireframe |
| <kbd>G</kbd> | Toggle floor grid |
| <kbd>R</kbd> | Toggle auto-rotation |
| <kbd>C</kbd> or <kbd>Home</kbd> | Frame the model |
| <kbd>F</kbd> | Add to / remove from favorites |
| <kbd>Enter</kbd> | Open the selected folder or document |
| <kbd>Backspace</kbd> | Go up one folder |
| <kbd>Ctrl</kbd>+<kbd>F</kbd> or <kbd>/</kbd> | Search |

## Data and privacy

Jakitomodel works entirely offline. Its only network request is the update check against this repository's GitHub Releases, made by the installed version.

Model files cannot make the app connect to the internet. If a model references a texture by a web address, Jakitomodel looks for a file with the same name on disk instead, and the application window blocks all other outgoing connections. Opening a file from an untrusted pack therefore cannot reveal that you opened it.

| Data | Location |
| --- | --- |
| Settings (library, favorites, preferences) | `%APPDATA%\Jakitomodel\settings.json` |
| Thumbnail cache | `%APPDATA%\Jakitomodel\thumbs` |

See the full [privacy policy](PRIVACY.md).

## Building from source

**Requirements:** Windows 10 or 11 and [Node.js](https://nodejs.org/) 22 or newer.

```powershell
git clone https://github.com/solirty/jakitomodel.git
cd jakitomodel
npm install
```

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite dev server (port 5198) and Electron with hot reload. |
| `npm run build` | Type-checks the project and builds the renderer into `dist/`. |
| `npm start` | Runs the app from the production build in `dist/`. |
| `npm run dist` | Packages the installer and the portable executable into `release/`. |
| `npm run store` | Packages an MSIX for Microsoft Store submission into `release/`. |

Packaged builds include `LICENSE.txt` and `THIRD_PARTY_LICENSES.txt` alongside the executable.

### Tech stack

[Electron](https://www.electronjs.org/), [React](https://react.dev/), [Three.js](https://threejs.org/), [Vite](https://vite.dev/) and [electron-builder](https://www.electron.build/), with the Astryx design system for the interface.

## Releasing

Releases are built and published by GitHub Actions ([`release.yml`](.github/workflows/release.yml)) whenever a version tag is pushed:

```powershell
npm version patch   # or minor / major
git push --follow-tags
```

The workflow verifies that the tag matches `package.json`, builds both executables on Windows and publishes them, together with the `latest.yml` update manifest, as a GitHub Release.

## Localization

All interface strings are defined in [`src/lib/i18n.tsx`](src/lib/i18n.tsx), one dictionary per language, with English as the default. To add a language, copy the `pl` dictionary, translate its entries and register the language in `LANGUAGES`. TypeScript flags any missing keys at build time.

## License

Jakitomodel is released under the [MIT License](LICENSE). Third-party components, including the Figtree typeface (SIL Open Font License 1.1), are listed in `THIRD_PARTY_LICENSES.txt`, which is generated during the build.
