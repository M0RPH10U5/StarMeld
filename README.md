# StarMeld

StarMeld combines Star Citizen localization packs into a complete `global.ini`. It runs as a desktop application on Windows and Linux, and remains available as a static web app at [StarMeld](https://beltakoda.github.io/StarMeld/).

## Desktop

### Portable Windows executable

Download [StarMeld-Portable-1.2.0-x64.exe](https://github.com/M0RPH10U5/StarMeld/releases/download/v1.2.0/StarMeld-Portable-1.2.0-x64.exe) from the GitHub release or build it with `npm run build:portable`. Run the executable directly. No installer, Node.js, or separate Electron installation is needed.

The SHA-256 checksum is in `artifacts/StarMeld-Portable-1.2.0-x64.exe.sha256`.

The portable launcher extracts its bundled runtime to a temporary directory while running. Settings and browser data are stored in a `StarMeld-Data` folder beside the executable, so the folder can travel with it. Run from a writable location. Built-in GitHub sources still require an internet connection.

The executable is unsigned. Windows may display a SmartScreen warning.

On Windows, run the installer generated in `dist` or launch `dist/win-unpacked/StarMeld.exe` after building. The desktop app uses native file selection and save dialogs. Customizations can be remembered on the device using the option in Customizer.

### Run from source

Install Node.js and npm, then run these commands from the project folder.

```sh
npm ci
npm start
```

### Build

```sh
npm run build:win
npm run build:portable
npm run build:linux
```

Build on the target operating system for the most reliable results. Windows builds produce an NSIS installer or a portable executable. Linux builds target AppImage and deb. Artifacts are written to `dist`. Use `npm run build:dir` for an unpacked build on the current platform. Builds download Electron and packaging resources and require internet access. Windows builds are unsigned unless you configure a signing certificate.

### Verify

```sh
npm test
npx electron tests/desktop-smoke.cjs
```

The smoke test checks the desktop protocol, bundled assets, renderer modules, and merge logic. Set `STARMELD_NETWORK_TEST=1` to also test fetching the public stock file.

## Using StarMeld

1. Let the stock base load from GitHub, or choose a custom stock file.
2. Enable the desired GitHub language packs or import local INI files.
3. Select sources per category in Category Merge, or reorder sources in Priority Merge.
4. Browse categories, compare items, or edit individual values in Customizer as needed.
5. Merge and save `global.ini`. Place it in `StarCitizen\LIVE\data\Localization\english\global.ini`, replacing `LIVE` with your channel if necessary.
6. Ensure the channel's `user.cfg` contains `g_language = english`.

## Sources and privacy

Built-in sources include [BeltaKoda Remix](https://github.com/BeltaKoda/ScCompLangPackRemix), [ExoAE ScCompLangPack](https://github.com/ExoAE/ScCompLangPack), and [MrKraken StarStrings](https://github.com/MrKraken/StarStrings). Built-in packs and their update dates require internet access to GitHub. Local files and merging work without a network connection when you supply your own stock and packs.

Processing takes place locally. Imported files are not uploaded. The app requests public INI files from `raw.githubusercontent.com` and commit dates from `api.github.com`. The optional Customizer persistence uses the application's local storage. External links open in your default browser.

The desktop window uses an isolated, sandboxed renderer without Node.js integration. Its local protocol exposes only the web application assets.

## Web version

Serve the repository as static files, for example with `python -m http.server`, and open the local address shown by the server. GitHub Pages deployment remains configured in `.github/workflows/pages.yml`.

## License

MIT
