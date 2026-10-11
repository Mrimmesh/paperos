# PaperOS M0 Checklist — Evidence Record

**Snapshot date:** 2026-10-11
**Overall status:** **IN PROGRESS — M0 has not passed.**
**Decision posture:** Greenfield and MIT remain provisional; D1–D7 are not owner-approved. No substantial S1–S6 implementation is authorized before the M0 exit review.

Status key: **PASS** means the named, limited check ran and passed. **IN PROGRESS** means some evidence exists but acceptance is incomplete. **BLOCKED** means the check cannot currently be performed or trusted. A build is not runtime evidence.

## 0. Baseline preservation — PASS for a new local baseline; BLOCKED for pre-existing history

- Git works: `git --version` returned `git version 2.49.0.windows.1`.
- Before initialization, `git -C D:\python learning\Research rev-parse --show-toplevel` and `remote -v` both confirmed that the PaperOS root was not a repository and had no remote. The pre-existing PaperOS Git history/diff is unavailable and cannot be reconstructed.
- A complete pre-Git copy was made at `D:\Research-backups\Research-pre-git-20261011-1343`. Verification: source and backup each contain **53,115 files** and **5,565,374,224 bytes**; SHA-256 matched for `plan.md`, `docs/M0_CHECKLIST.md`, `src-tauri/src/native.rs`, `src/App.tsx`, and `.gitignore`.
- Nearby Git roots included six upstream research clones under `engine/` (Oleafly, Tectonic, Scribe, Shoulders, YouResearch, LaTeX Desktop Studio), each with its own upstream GitHub remote. None is a PaperOS root remote. These source trees remain untouched locally and are excluded from the PaperOS initial snapshot.
- The prospective credential-pattern scan returned no matches in candidate PaperOS source files. Credential-like `.npmrc` and `secrets.rs` paths were inside the excluded upstream source clones; values were not printed. This targeted scan is not a substitute for a full secret scanner.
- `.gitignore` now excludes `node_modules/`, `.venv/`, `dist/`, `src-tauri/target/`, build/cache output, Playwright artifacts, local scanner logs, credential patterns, and the six upstream source clones; it preserves the app source, manifests/lockfiles, plans/checklists, SBOMs, sample project, icons/assets, and bundled Tectonic executable.
- A new local `main` branch is staged with **52 files** (**52,917,081 bytes**; 34,264 text insertions plus binary assets). The full staged path list is summarized below in the initial-commit record. `git diff --cached --check` passes. Git warned that LF in `design.md` will be normalized to CRLF on a future checkout; one pre-existing whitespace-only line was removed to make the staged whitespace check pass.
- Git identity is configured **locally only** as GitHub account `Mrimmesh` with its `users.noreply.github.com` address; no global Git configuration was changed.
- Authenticated GitHub account check found no same-name `paperos` repository in the first 200 account repositories. Created and verified private remote [Mrimmesh/paperos](https://github.com/Mrimmesh/paperos); project-local `origin` points there. The initial commit/push outcome is recorded below once verified.
- No project `LICENSE` file was added; the project license remains provisional and the GitHub repository is private.
- **PASS (build only):** `npm run build` exited 0 after current frontend changes. TypeScript and Vite completed; Vite emitted the chunk-size warning listed below.
- **PASS:** `cargo fmt --manifest-path src-tauri\Cargo.toml -- --check` exited 0.
- **PASS:** `cargo test --manifest-path src-tauri\Cargo.toml` exited 0: **5 passed, 0 failed**.
- **PASS:** `node --experimental-strip-types --test tests\errorMessage.test.mjs` exited 0: **4 passed, 0 failed**. Node emitted an `ExperimentalWarning` for type stripping.
- **Browser smoke only:** Vite page at `http://127.0.0.1:5180/`, viewport 1280×850. Programming and Settings navigation rendered their respective views instead of the editor; in Programming, editor display was `none`, editor bottom-panel count was 0, and document/body width equaled the 1280px viewport. Console reported one 404 for `/favicon.ico`. No native IPC, project-folder, compile, or installer first-run acceptance was exercised.
- **Existing Windows artifact (not rebuilt for current changes):** `src-tauri/target/release/bundle/nsis/PaperOS_0.1.0_x64-setup.exe`; 17,219,427 bytes; SHA-256 `748D763A6E81371BDFD9CF1581A209E79A997DED315416778D6B9086E155F338`. Earlier session evidence reports per-user install and launch; not independently repeated in this evidence pass. The exact packaging command and its exit log were not retained. Do not represent this artifact as containing the current source edits.
- The current frontend build emitted Vite's warning that `pdf.worker` (1,264.34 kB) and the main JS chunk (732.24 kB) exceed 500 kB. `PdfPreview` chunk: 483.73 kB. Build succeeded despite the warning.

## M0.1 — License and supply chain — IN PROGRESS

- **Provisional only:** PaperOS-owned MIT license has not been confirmed with the owner; no license change was made.
- **Partial inventory/SBOM:** CycloneDX 1.5 npm SBOM has 95 components at [audit/npm-sbom.cdx.json](./audit/npm-sbom.cdx.json); Rust SBOM has 304 components at [audit/rust-sbom.cdx.json](./audit/rust-sbom.cdx.json). These are preliminary and not a reviewed license report.
- Cargo SBOM components have license expressions. The SBOM generator logged that locked `xml-rs v0.8.19` is yanked; assess/update only through an approved dependency change. Four npm SBOM entries use Apache/MIT OR expressions. A separate installed-package metadata pass found 70 packages without a `license` field; this is an **unresolved metadata gap**, not proof those packages are unlicensed or incompatible.
- Tectonic 0.17.0 is bundled at `engine/tectonic.exe`, SHA-256 `99FFCFDBF1EBF8BDDA9E791942E3D06AEDB12463FDDC33F07DE6F5211C8BF08D`. Upstream repository license was observed as MIT; this binary is unsigned and is not represented by the Rust dependency SBOM. Verify exact binary source/build and redistribution obligations before release.
- Direct/transitive Python dependencies, all downloaded/bundled executables and assets (including fonts/templates), notices/attributions, and redistribution obligations have not been fully inventoried. No CI license/unknown-license gate exists. No explicit RO-Crate Process Run Crate profile version is pinned or validated.
- **Open decisions:** retain MIT vs another license; resolve missing JS metadata; establish provenance/redistribution rights for binaries/assets; assess the yanked crate; select/pin and validate the RO-Crate profile. Do not copy AGPL or unlicensed code.

## M0.2 — Real desktop and LaTeX loop — IN PROGRESS

- **PASS (engine-level smoke only):** `engine/tectonic.exe --version` reported Tectonic 0.17.0.
- **PASS (engine-level smoke only):** compiled `examples/demo-project/paper/main.tex`; Tectonic exited 0 and wrote a 31,725-byte PDF to `examples/demo-project/.paperos/local/build/latex/main.pdf` (SHA-256 `9748409E73D1258A412805C9E88BD8D3FA92FB1CD40185EB45C578B21C67268`). Fontconfig emitted a configuration warning.
- **PASS (negative engine test):** `tests/fixtures/latex-broken.tex` failed compilation with `Undefined control sequence` at line 3.
- **PASS (shell-escape negative test):** `tests/security/latex-write18.tex` compiled using `--untrusted`; Tectonic logged `runsystem(...)...disabled`, and the payload marker was not created. The security evidence is the disabled operation and absence of the marker, not a nonzero compile exit.
- **INCOMPLETE:** no verified interaction editing unsaved CodeMirror contents then compiling those exact contents through PaperOS; no actual PDF.js rendering check of the resulting file; no first-compile network/cache or offline characterization. Browser build smoke did not exercise native functionality.
- **Known limit:** Tectonic may fetch TeX packages on first compile; exact fetch/cache/offline behavior for this app is unverified.

## M0.3 — Execution and provenance — IN PROGRESS

- **PASS (external smoke only):** `tests/fixtures/python-streams.py` ran with the workspace Python 3.13.3 and emitted stdout and stderr. This was not executed by PaperOS and is not evidence of UI streaming.
- **INCOMPLETE:** PaperOS does not yet expose a Python script-run/cancellation workflow or provenance acceptance sufficient to test. No app run records, exit/cancel states, input/output hashes, reconstructable source snapshots, or staleness transitions have been demonstrated.
- **External process experiment only:** terminating a Python parent alone left its child alive; Windows `taskkill /T /F` removed the child. This does not establish that PaperOS creates or safely cancels process trees.
- Python audit-hook data, if later added, must remain labeled best-effort; it is not a sandbox or complete system-level input capture.

## M0.4 — Security and privacy — IN PROGRESS

- **PASS (selected path cases):** `cargo test --manifest-path src-tauri\Cargo.toml` includes tests rejecting parent traversal before outside-directory creation, rejecting a Windows junction escape before creating a child, and requiring a project-relative `.tex` source path. These do not cover all path classes.
- **INCOMPLETE:** UNC/device paths, reserved names, absolute external paths, archive zip-slip, import/open auto-execution, Restricted-mode end-to-end behavior, and all write/read path surfaces are not comprehensively tested.
- **Capability inspection only:** `src-tauri/capabilities/default.json` grants `core:default` and `dialog:allow-open`; no generic shell/fs/http capability was observed. No automated least-privilege CI gate is present.
- **NOT DEMONSTRATED:** app-originated startup/idle network capture; canary-secret exclusion from exports/logs; export manifest/archive integrity; content-hash-bound approval invalidation for all file types; scanner-failure behavior; Git pre-send scan of a secret committed then deleted but still in outgoing history; or diagnostic-bundle path/content leakage prevention.
- No Git repository metadata exists, so the required outgoing-history Git scan fixture cannot be exercised here.

## M0.5 — Packaging and platform claims — IN PROGRESS

- **Windows x64, partial existing evidence:** the unsigned NSIS installer listed above exists. An earlier session reports successful per-user install and launch, but this pass did not rebuild or reinstall it. Rebuild/first-run/remove/reinstall acceptance against the current code is outstanding.
- **macOS Apple Silicon:** no build or acceptance evidence. Do not claim support.
- **Ubuntu LTS x64:** no build or acceptance evidence. Do not claim support.
- Signing/notarization, installer contents, prerequisites, and exact end-to-end first-run acceptance remain release-readiness items.

## Browser smoke cases exercised

These are manual Playwright checks against the Vite browser preview, not a native end-to-end suite:

1. Load the home workspace; verify the Project explorer, Restricted label, editor, and status area render.
2. Select **Programming**; verify the editor is hidden and no editor bottom panel remains.
3. Select **Settings**; verify Settings content replaces the editor.
4. Select **Explorer** from Programming; verify the editor returns, Programming is hidden, and the bottom panel returns. At 1280×850, no horizontal overflow was observed.
5. Observe console; one missing `/favicon.ico` request returned 404. No other console errors were seen in this check.

## Owner decisions / approval — BLOCKED

- D1 project license: unapproved.
- D2 Greenfield foundation: provisional, unapproved.
- D3 platform claims: limited to evidence; macOS/Linux unverified.
- D4 signing/release budget: unapproved.
- D5 Git provisioning: unapproved.
- D6 run-record default sharing/commit policy: unapproved.
- D7 content-hash-bound visibility approval: unapproved.

## M0 exit review

- Required gates are not all evidenced; no exception has been approved.
- Architectural decisions remain provisional; no M0 pass and no S1–S6 authorization.
- **Next recommended task:** establish a trustworthy Git repository/baseline and reviewable diff (or provide the correct repository path), then finish M0.4 security/privacy acceptance without weakening any requirement.

**M0 status: IN PROGRESS — NOT PASSED**
