# PaperOS

PaperOS is a local-first research workspace focused on making figure and result
provenance visible. This repository currently contains the first UI foundation,
not the complete desktop application.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`, then preview it with
`npm run preview`.

## Current slice

- React, TypeScript, and Vite application shell
- Paper and Graphite themes based on the design tokens in `design.md`
- Responsive workspace layout with explorer, CodeMirror 6 editor, PDF.js preview,
  diagnostics panel, and instrument status bar
- Local theme, file selection, file filtering, panel, and command-palette controls
- Programming view with a per-project managed Python 3.12 runtime store
- Tectonic-default / system `latexmk` engine setting and native compile command
- Restricted-mode labels; compilation remains separate from script execution

The editor and explorer still show sample UI data; project file loading and
buffer persistence are not connected yet. The Python store is implemented in the
Tauri host and requires an explicitly trusted project. It verifies the official
uv GitHub release digest, places the Python runtime and venv in
`.paperos/local/`, and stores the trust decision in PaperOS app data. It does not
install third-party Python packages. LaTeX compilation reads
`paper/main.tex` from disk; it does not compile unsaved editor content. Fonts use
system fallbacks, and the app makes no network requests at startup.

Run the browser preview with `npm run dev`. Run the native desktop app with
`npm run tauri dev`; a working Rust/MSVC build toolchain is required on Windows.
Build a Windows NSIS installer with `npx tauri build --bundles nsis`. The build
requires Rust and the Visual C++ Build Tools workload; the installer is written
under `src-tauri/target/release/bundle/nsis/`. Desktop bundle icons are generated
from `assets/paperos-app-icon-graphite.svg` and configured in
`src-tauri/tauri.conf.json`.
The self-contained LaTeX fixture is in `examples/demo-project/`.

The project foundation and license remain undecided in `plan.md`. This initial
greenfield UI work does not adopt or copy code from any audited upstream project.
