# PaperOS — Architecture & Delivery Plan

**Status:** Draft for approval. A scoped UI/native foundation exists; M0 evidence collection and targeted fixes are in progress. S1–S6 remain unapproved and incomplete.
**Date:** 2026-10-11
**Audience:** Project owner + engineering team
**Gate:** Do not start substantial implementation until §2 decisions are answered and §6 Milestone M0 passes.

**Current evidence record:** [M0 checklist](./docs/M0_CHECKLIST.md). M0 is **IN PROGRESS**, not passed. The project initially had no root Git metadata; a new baseline is now committed and pushed to the private GitHub repository. Pre-existing PaperOS history/diff cannot be reconstructed.

---

## 0. How to read this plan

Every factual claim about an upstream project carries an evidence tag:

| Tag | Meaning |
|---|---|
| **[V]** | Verified this session from the upstream README, docs, or repo page |
| **[K]** | From general knowledge; **must be re-verified in M0** before it drives a decision |
| **[?]** | Unknown / not found |

### Limits of this audit (read before trusting §3)

The master prompt requires inspecting *source code*, not just descriptions. This session had web access only (no `git clone`), so what was actually reviewed is **READMEs, one architecture doc (Oleafly), and repo landing pages**, plus targeted searches for licenses and tool facts. Consequences:

- Architecture and "fit" judgments for the five workspace repos are based on documentation, not code. Milestone M0 exists to close that gap.
- Release history and maintenance cadence were only partially visible (commit counts, star counts, latest-release dates for some projects). Issue/PR responsiveness was not assessed.
- Star counts differ between page snapshots (e.g., Oleafly showed 12 and 19). Treat all popularity numbers as approximate.
- License findings are engineering notes, **not legal advice**. §3.4 lists what needs qualified review.

---

## 1. Executive summary

**What PaperOS is.** A local-first desktop research environment whose defining feature is *figure/result provenance*: every tracked output traceable to code, inputs, config, and environment — with honest distinctions between "recorded", "environment available", and "verified by rerun".

**What the audit found.**

1. **LaTeX editing + compile + PDF + SyncTeX + Git is already well-solved** by existing open-source desktop apps on the exact stack the spec proposes (Tauri 2, React, TypeScript, CodeMirror 6, Tectonic, PDF.js). Rebuilding that layer is the largest avoidable cost.
2. **None of the five audited apps provide PaperOS's differentiators**: managed Python execution with cancellation, figure provenance, a content-hash-bound visibility model enforced at export, or secret-scanned sharing. (Shoulders has REPLs/Jupyter but no provenance [V].) PaperOS's novel work is therefore orthogonal to what can be reused.
3. **Oleafly is the strongest audited architectural reference, not the selected foundation.** It uses Tauri 2 + React + TS + CM6, bundles Tectonic, and documents SyncTeX, path handling, CI, and e2e tests [V]. It is **AGPL-3.0-or-later** [V], so it is not compatible with the current Greenfield/provisional-MIT direction absent an owner-approved license change. Study patterns only; do not copy or incorporate its code. Greenfield feasibility and all owner decisions remain provisional.
4. The other four are poor foundations: Scribe is server-centric (Supabase/Redis/Axum) [V]; YouResearch is Electron + Next.js + FastAPI + Docker and macOS-only [V]; LaTeX Desktop Studio and Shoulders show **no license file** in the repo root listing [V], so their code cannot be reused as-is. Shoulders is also Vue-based, not React [V].
5. **ReproZip packs only on Linux** [V], so it cannot be the cross-platform reproducibility mechanism. PaperOS needs its own small manifest + lockfile approach, exportable as an RO-Crate "Process Run Crate" [V], with ReproZip/containers as optional later layers.

**Provisional recommendation (subject to M0 evidence and owner approval):**

- **Foundation:** Greenfield on the same stack. Study Oleafly for architectural patterns, but do not copy or incorporate its AGPL code. Complete the Greenfield feasibility gates in §3.2 before a go/no-go.
- **Stack:** Tauri 2 · React/TS/Vite · CodeMirror 6 (not Monaco) · Tectonic default with optional system TeX · PDF.js · git CLI (hardened) · Python runner subprocess with JSON-lines over stdio · own provenance manifest · gitleaks sidecar as *advisory* scanner behind an enforced visibility model.
- **Delivery:** Audit → approval → thin but *real* vertical slice covering the 10-step workflow in the spec → incremental completion to the Definition of Done.

---

## 2. Decisions needed from you (blocking)

| # | Decision | Provisional recommendation | Why it blocks |
|---|---|---|---|
| D1 | **Project license** for PaperOS | MIT provisionally; reassess Apache-2.0 before publication if its express patent grant is desired | Third-party dependency/binary redistribution conditions still need audit; don't change license after contributors rely on it |
| D2 | **Foundation** | Greenfield provisionally; study other projects, do not copy code | Determines implementation layout and keeps the project aligned with its boundaries |
| D3 | **MVP platform claims** | Validate Windows x64, macOS Apple Silicon, and Ubuntu LTS x64; claim only what builds and acceptance evidence cover | A successful build alone does not prove the complete workflow |
| D4 | **Code-signing budget** | Plan and budget for signing/notarization before stable release; not an M0 prerequisite | Unsigned installers trigger OS warnings; checksums do not replace publisher signing |
| D5 | **Git availability** | Detect system Git; offer explicit, integrity-verified provisioning if absent; never elevate or install silently | Distribution/update mechanism needs platform validation |
| D6 | **Run-record sharing** | Local by default; explicit project choice and content review before committing/sharing | Run metadata can expose sensitive paths, arguments, and research context |
| D7 | **Visibility approval binding** | Bind approvals to content hash for every file type, including manuscripts | Paths/globs classify eligibility but must not authorize changed content |

Non-blocking open questions are in §9.

### M0 Decision Record — Provisional

**Status:** Proposed working defaults, pending owner approval and M0 evidence. This record does not change the project's license, authorize repository/foundation changes, or approve substantial implementation.

| Decision | Provisional direction |
|---|---|
| D1 — License | MIT for PaperOS-owned code; reassess Apache-2.0 before publication if its express patent grant is desired. Complete the dependency and redistribution audit first. |
| D2 — Foundation | Greenfield. Do not incorporate Oleafly code; it may be studied as an architectural reference. |
| D3 — Platforms | Validate Windows x64, macOS Apple Silicon, and Ubuntu LTS x64. Public support claims require successful builds and acceptance evidence for each. |
| D4 — Signing | Budget for Windows signing and Apple signing/notarization before stable release. Signing credentials are not an M0 prerequisite; controlled unsigned builds need clear warnings and checksums. |
| D5 — Git | Detect system Git and offer an explicit, integrity-verified provisioning flow if absent. Never silently install Git or elevate an installer. |
| D6 — Run records | Keep run records local by default. Sharing/committing requires an explicit project-level choice and review of record contents. |
| D7 — Visibility | Bind approvals to content hashes for all file types, including manuscripts. Content changes revoke approval. |

These are not final approvals. MIT applies to PaperOS's own code, not third-party dependencies or bundled binaries; each retains its own license and redistribution terms.

---

## 3. Mandatory Open-Source Reuse Audit

### 3.1 Research-workspace applications

| Repo | Stack | License | Signals | Verdict |
|---|---|---|---|---|
| **Oleafly** | Tauri 2, React, TS, CodeMirror 6, Zustand, Tailwind, PDF.js; Rust backend; pnpm monorepo; bundled Tectonic + Typst sidecars [V] | **AGPL-3.0-or-later** [V] | ~767 commits; CI badge; `e2e/`, Vitest, `cargo test`; SECURITY.md; THIRD_PARTY_LICENSES.md; labeled *beta*; Windows builds unsigned; installers: macOS Apple Silicon, Windows x64, Linux x64 [V] | **Study only** under the provisional Greenfield direction; do not copy code |
| **Shoulders** | Tauri v2, **Vue 3** + Pinia, CM6; Rust modules for fs, pty (portable-pty), AI proxy; Bun [V] | **None visible in root listing** [V] | ~254 commits; ~37 stars; has Jupyter kernel, R/Python/Julia REPLs, xterm terminals, CSL-JSON reference library, Git history UI [V] | **Study only.** Closest scope match for code execution, but Vue ≠ React and no license → cannot reuse code until maintainers clarify |
| **LaTeX Desktop Studio** | Tauri, React, Vite, TS, **Monaco**, PDF.js, Rust [V] | **None visible in root listing** [V] | ~9 commits; ~2 stars; macOS-focused; needs system TeX (`latexmk`+`xelatex`) and local Codex CLI for AI [V] | **Reject as base.** Good *ideas*: path-escape/symlink rejection, fake-`latexmk` integration tests so CI needs no TeX Live [V] |
| **Scribe** | React + CM6 + Yjs; Rust Axum API; Supabase + Redis; Tauri 2 desktop with SQLite mirror and bundled Tectonic [V] | **AGPL-3.0-or-later** [V] | ~61 commits; ~4 stars [V] | **Reject as base.** Real-time/cloud architecture contradicts local-first/no-accounts. Study its bundled-Tectonic packaging and three-way conflict modal |
| **YouResearch** | Electron + Next.js + FastAPI (Python) + Monaco; LaTeX via Docker [V] | MIT per README; no LICENSE file in root listing [V] | ~8 commits; macOS 14+ only; unsigned ~230 MB DMG [V] | **Reject.** Wrong runtime (Electron, Docker dependency), AI-agent-first, macOS-only |

**What none of them provide (PaperOS's real work):** managed Python environments with cancellation; run records; figure→code→data provenance; visibility model enforced at export; secret-scanned sharing; reproducibility packaging.

#### Oleafly — detailed notes (most relevant)

*Take (if forking):* project sandbox that resolves all paths in Rust before fs/process/Git/export operations [V]; `DocumentEngine` capability contract so UI never infers behavior from file extensions [V]; contribution registry for tabs/commands [V]; pinned, checksum-verified runtime downloads with manifest-validated extraction [V]; package boundaries enforced by "ports" (packages must not import app stores or Tauri globals) [V]; bidirectional SyncTeX; diagnostics parsing.

*Must change or remove for PaperOS:*
- **Auto-commit** after successful compiles and quiet editing periods [V] — conflicts with "never silently modify history"; replace with explicit **Save version**.
- **AI assistant + MCP server** [V] — spec forbids AI in the MVP. Remove or compile-time flag off; verify no network calls at startup.
- **Typst, resume/ATS preflight, project template gallery, conference-deadline lookups** [V] — out of MVP scope; strip or disable to cut maintenance surface.
- Encrypted app-managed API-key storage [V] — unnecessary if AI is removed.

*Risks:* beta maturity; apparently small maintainer base [V: "built by [one person] and contributors"]; AI-forward product direction diverging from PaperOS; rebase burden if we keep tracking upstream; AGPL obligations for every future PaperOS contributor and distributor.

### 3.2 Foundation options

| Criterion | A. Fork Oleafly | B. Greenfield (spec's layout) | C. Greenfield + vendor selected AGPL modules |
|---|---|---|---|
| Time to working LaTeX loop | Fastest (already exists) | Slowest (~2–3 months extra) | Medium |
| License freedom | **Locked to AGPL-3.0-or-later** | Free choice | AGPL anyway if code is copied |
| Alignment with spec stack | Near-exact | Exact | Exact |
| Scope-creep / dead code | High until stripped | None | Low |
| Maintenance burden | Rebase vs. hard-fork decision | Only our code | Per-module drift |
| Risk if upstream stalls | We own a large codebase we didn't write | Lowest | Medium |
| Security posture | Inherits sandbox design (good) + unknowns (AI/MCP surface) | Designed for spec from day one | Mixed |

**Provisional recommendation:** Option **B**, Greenfield. Study upstream implementations as architectural references only; do not copy or incorporate their code. This avoids tying PaperOS's license to a candidate foundation and keeps the implementation aligned to the approved product boundaries.

**M0 feasibility gates (all required before a go decision):**

| Gate | Evidence required |
|---|---|
| M0.1 — License and supply chain | Inventory direct/transitive dependencies and distributed binaries, fonts, and icons; produce a preliminary SBOM and license/redistribution report. |
| M0.2 — Desktop and document loop | Demonstrate editing a real LaTeX project with CodeMirror, compiling with Tectonic, and displaying the resulting PDF. Record OS-specific failures. |
| M0.3 — Execution and provenance | Run a Python fixture, cancel another run, record results, and show that changing source or inputs invalidates the appropriate provenance status. |
| M0.4 — Security and privacy | Pass path-escape, process-cancellation, secret-leakage, and archive-content tests. Test outbound Git review against a canary committed and then deleted but still present in outgoing history. |
| M0.5 — Packaging and platforms | Produce test builds and exercise the defined acceptance workflow on Windows x64, macOS Apple Silicon, and Ubuntu LTS x64. Record any unverified behavior. |

M0 passes only when all five gates have evidence. A failed gate requires a documented design adjustment, remediation cost, and review of scope/platform claims. Oleafly may still inform the architecture, but the fork-specific gates (feature removal, auto-commit changes, AGPL approval, and upstream maintenance) do not determine the Greenfield go/no-go.

### 3.3 Engines and libraries

Final choices are recorded as ADRs after M0 verification. "Mode" = how it is integrated.

| Area | Choice | Alternatives considered | License | Mode | Notes / known limits |
|---|---|---|---|---|---|
| Desktop shell | **Tauri 2** | Electron | Apache-2.0/MIT [K] | Framework | Default-deny capability ACL; permissions scoped per window [V]. Uses system WebViews (WebView2/WKWebView/WebKitGTK) → cross-engine rendering differences [K]. Sidecar binaries need target-triple filenames [V] |
| UI | **React + TS (strict) + Vite** | — | MIT [K] | Library | Per spec |
| Code editor | **CodeMirror 6** | Monaco | MIT [K] | Library | 3 of 5 audited apps use CM6 (Oleafly, Shoulders, Scribe), 2 use Monaco [V]. CM6 is modular and lighter; "VS Code-familiar" is a layout/shortcut goal, not an editor-engine requirement. Python intelligence (LSP) deferred to Phase 2 |
| LaTeX engine | **Tectonic** default; **system TeX via latexmk** opt-in per project | TeX Live only | MIT [K] | Subprocess (sidecar) | Latest seen: 0.16.9, Apr 2026; ~248 releases; ~5k stars [V]. XeTeX-based; fetches packages on first compile and caches (offline mode possible; Oleafly implements this) [V]. Re-verify: biber, shell-escape/minted, LuaTeX/pdfTeX-specific projects [K] |
| PDF viewing | **PDF.js** | pdfium (native) | Apache-2.0 [K] | Library | Used by Oleafly, LDS, Scribe [V] |
| SyncTeX | Tectonic `--synctex` + small parser | `synctex` CLI (needs TeX Live) | — | Library/own code | Oleafly implements both directions [V]; parser reuse only if forking |
| Python env | **Detect existing; managed venv** (leaning `uv` with venv+pip fallback) | conda/mamba; venv+pip only | uv: MIT/Apache [K] | Subprocess | ADR-006. `pip install` from sdists can execute arbitrary build code → consent UI + "prefer binary wheels" toggle |
| Execution protocol | Python **runner package** over stdio JSON-lines | Local HTTP/WebSocket service | — | Subprocess | No listening sockets; not a microservice |
| Notebooks (Phase 2) | `jupyter_client` + `nbformat` | Custom runtime (forbidden) | BSD-3 [K] | Library/subprocess | Use nbformat ≥4.5 cell IDs for provenance |
| Git | **git CLI, hardened** | libgit2 (via git2-rs), gitoxide, isomorphic-git | libgit2: GPLv2 + linking exception [V]; others MIT/Apache [K] | Subprocess | See §4.6 hardening. Revisit libgit2 only if measured perf demands it |
| BibTeX parsing | Maintained parser lib (e.g., `@retorquere/bibtex-parser`) | Own parser | MIT [K] | Library | Verify handling of biblatex fields/strings |
| Citation formatting | **Defer** (LaTeX/BibTeX does formatting in MVP) | citeproc-js; Pandoc citeproc; hayagriva | citeproc-js: **CPAL-1.0 OR AGPL** [V]; others [K] | — | Only needed for non-LaTeX export. CPAL attribution rules matter if license is permissive |
| Zotero / DOI | Post-MVP, optional | — | — | HTTP to local Zotero; Crossref | Never auto-insert unverified citations |
| Doc conversion | **Pandoc**, download-on-demand | Bundling | GPL-2.0-or-later [K] | Subprocess | Keeping it a separate executable avoids linking questions; still ship notices if bundled |
| Reproducibility | **Own manifest + env lockfile; RO-Crate export** | ReproZip; containers | ReproZip BSD-3 [V] | Own code | ReproZip **packing is Linux-only**; unpack on macOS/Windows via Docker/Vagrant [V]. Optional Linux power-user layer in Phase 2. RO-Crate *Process Run Crate* profile (v0.4) is the export target [V] |
| File watching | `notify` crate | chokidar | CC0/Artistic [K] | Library | Debounce; handle network drives and renames |
| Diff / merge | Git diff/merge-file + `@codemirror/merge` view | — | MIT [K] | Library | No custom merge engine |
| Secret scanning | **gitleaks** sidecar (advisory) + built-in filename/size heuristics | TruffleHog; own regex set | gitleaks: MIT [V]; TruffleHog: **AGPL-3.0** [V] | Subprocess | Regex-only, no live verification [V]. Scanner absence must not weaken visibility enforcement |
| Safe filesystem | Own thin layer (candidate: `cap-std`) | — | Apache-2.0/MIT [K] | Crate | Canonicalize + root check + symlink policy + atomic writes |
| IPC types | `tauri-specta` or `ts-rs` | Hand-written | MIT [K] | Codegen | Verify Tauri 2 support |
| SBOM/licenses | `cargo-deny`, `cargo-about`/CycloneDX, `pnpm licenses`, REUSE | — | — | CI tooling | Fail CI on disallowed licenses |
| Terminal (post-MVP) | xterm.js + `portable-pty` | — | MIT [K] | Library | Pattern seen in Shoulders [V] |

### 3.4 License & distribution considerations

- **Project license (D1).** Oleafly and Scribe are AGPL-3.0-or-later [V]. Copying or forking either makes the combined work AGPL. Reading them for design inspiration and reimplementing independently does not carry that obligation, but keep a written clean-room note.
- **No visible license ≠ permission.** Shoulders and LaTeX Desktop Studio show no LICENSE in the root listing [V]. Default copyright applies: **do not copy code**. Optionally ask maintainers to add a license.
- **YouResearch** states MIT in its README only [V]; confirm a LICENSE file exists before relying on it (we don't plan to).
- **libgit2** is GPLv2 *with a linking exception* [V]; static linking is permitted without making the whole binary GPL, but it is not our primary Git path.
- **TruffleHog** is AGPL-3.0 [V]; gitleaks is MIT [V]. Prefer gitleaks.
- **citeproc-js** is dual CPAL-1.0 / AGPL [V]; acceptable for an AGPL project, but defer it anyway.
- **Pandoc** (GPL) and **TeX distributions**: ship as separate downloadable executables with notices; do not statically link.
- **Datasets/fonts/templates** have their own licenses; the repro package must list non-redistributable items rather than bundle them (spec §11).
- **Mandatory artifacts:** SBOM (CycloneDX) generated in CI; `THIRD_PARTY_NOTICES.md`; license allow-list in `cargo-deny`/JS checker; ADR-002. **Seek qualified legal review** before the first public release, particularly if AGPL + bundled third-party binaries (Tectonic bundles, TinyTeX) are combined.

---

## 4. Proposed Architecture

### 4.1 Component diagram

```
┌────────────────────────── Tauri 2 shell ──────────────────────────┐
│ WebView: React + TS (strict) + Vite                                │
│  features/: workspace · editor · preview · exec · provenance ·     │
│             git · privacy/export · references                      │
│        │ typed IPC only (commands + event channels, capability ACL)│
├────────▼───────────────────────────────────────────────────────────┤
│ Rust core (native + security boundary)                             │
│  paperos-fs ........ safe paths, atomic save, watcher, trust       │
│  paperos-exec ...... process manager, cancel, output streaming     │
│  paperos-provenance  hashing, run records, graph, staleness        │
│  paperos-privacy ... visibility, ExportPlanner, scanner adapter    │
│  paperos-git ....... hardened git CLI port                         │
│  engines ........... DocumentEngine (Tectonic | system TeX)        │
├──────────────┬──────────────┬──────────────┬───────────────────────┤
│ Tectonic/TeX │ Python runner│ git CLI      │ gitleaks / pandoc     │
│ subprocess   │ subprocess   │ subprocess   │ optional, on-demand   │
└──────────────┴──────────────┴──────────────┴───────────────────────┘
```

Rules: the UI never spawns processes, never touches arbitrary paths, never implements Git. Rust owns every process and every filesystem write. No local network services. No microservices.

### 4.2 Subsystems and their ports

| # | Subsystem | Lives in | Port (small, documented) | Reuses |
|---|---|---|---|---|
| 1 | Project & workspace | Rust `paperos-fs` + TS feature | `ProjectPort`: open/create/import, tree ops, search, watch, trust | `notify`, safe-fs layer |
| 2 | Editing & navigation | TS | `EditorPort` (buffers, tabs, splits) | CodeMirror 6 |
| 3 | LaTeX compile & PDF | Rust `engines` + TS preview | `DocumentEngine`: compile → {pdf, synctex, diagnostics} | Tectonic, latexmk, PDF.js |
| 4 | Computational execution | Rust `paperos-exec` + Python runner | `ExecPort`: plan/run/cancel/stream | Python, venv/uv |
| 5 | Data & artifacts | Rust `paperos-provenance` | `ArtifactPort`: register, hash, locate, status | sha256 |
| 6 | Provenance & reproducibility | Rust `paperos-provenance` | `ProvenancePort`: record, query, staleness, verify | RO-Crate profile |
| 7 | Git & collaboration | Rust `paperos-git` | `GitPort`: status/diff/commit/branch/pull/push/conflicts | git CLI |
| 8 | References | TS + Rust | `RefPort`: parse/import/export BibTeX, key completion, diagnostics | BibTeX parser |
| 9 | Import/export/packaging | Rust `paperos-privacy` | `ExportPort`: `plan()` → manifest → `execute(manifest)` | zip lib, Pandoc (later) |
| 10 | Privacy, permissions, security | Rust `paperos-privacy` + `paperos-fs` | `VisibilityPort`, `ScanPort`, `TrustPort` | gitleaks |

### 4.3 IPC and error model

- Tauri commands with `serde` types; TypeScript types **generated** from Rust (tauri-specta or ts-rs) — no hand-duplicated shapes.
- Long-running work (compile, run, scan, export) returns a job ID and streams typed events over a channel with backpressure; cancellation is a first-class command.
- Every command returns `Result<T, AppError>` where `AppError = { code, message, details?, recoverable, userAction? }`. No string-matched errors; no swallowed exceptions; no "success" returned from a partial failure.
- Capability files grant the main window only the custom commands above; **no** generic `shell`, `fs`, or `http` plugin permissions exposed to the WebView. A CI test fails if a capability file grants a broad permission.

### 4.4 Repository structure

**Variant 1 — fork of Oleafly (if M0 = go).** Keep upstream layout; don't restructure a mature codebase without cause.

```
src/                      # app shell + stores + adapters (upstream)
src-tauri/src/            # upstream Rust + our new modules:
  exec/  provenance/  privacy/  export/  git_hardened/
packages/                 # upstream packages + ours:
  provenance/             # TS domain types, schema validation, UI-agnostic logic
  privacy/                # visibility rules, export-plan types
services/execution/       # Python runner package (paperos_runner) + tests
docs/adr/  docs/audit/    # decisions + M0 audit notes
tests/                    # cross-layer e2e, security, fixtures
```

**Variant 2 — greenfield (if M0 = no-go).** The spec's layout:

```
apps/desktop/                 # Tauri app: src/ (React) + src-tauri/
apps/desktop/src/features/    # workspace, editor, preview, exec, provenance, git, privacy
crates/                       # paperos-fs, -exec, -provenance, -privacy, -git
packages/core/                # shared types, schemas, interfaces
packages/ui/                  # design-system components
services/execution/           # Python runner
tests/                        # unit/integration/e2e/security/regression
docs/adr/  docs/              # decisions, setup, architecture, security, user docs
```

Rust crates are justified only as security boundaries (fs, exec, privacy, git invocation) and hashing performance; everything else stays TypeScript.

### 4.5 Process-execution & security model

**Trust model (modeled on editor "workspace trust").**
- Opening a project never runs anything. A newly opened/imported project starts **Restricted**: view/edit/compile-with-Tectonic-no-shell-escape allowed; **running scripts, installing dependencies, and enabling shell-escape require an explicit per-project Trust action.**
- Trust decisions live in **app data, never in the project directory**, so a malicious repo cannot pre-trust itself.
- `.paperos/project.json` and manifests are **data only**: no command strings, no hooks. Entry points are project-relative script paths validated at use.

**Filesystem.**
- All paths canonicalized and checked against authorized roots (project root + explicitly added external roots). Reject `..`, absolute paths outside roots, UNC/device paths, Windows reserved names; define a symlink policy (default: refuse to follow links escaping the root; offer explicit "add external folder").
- Atomic saves (write temp → fsync → rename), plus rolling backups and crash recovery journal. Imports/exports never modify originals; archive extraction guards against zip-slip.
- Prefer handle-based checks to reduce TOCTOU races (candidate: `cap-std`).

**Processes.**
- Spawn with **argv arrays only** — never `sh -c`, never string interpolation of untrusted input. Executables resolved from a fixed allow-list (project env's Python, Tectonic, git, gitleaks, pandoc).
- Environment is a curated minimum plus a user-approved pass-through list (e.g., CUDA vars); PaperOS's own secrets are never inherited.
- Cancellation kills the **process tree** (Unix process groups; Windows Job Objects). Output is streamed with caps and truncated in UI; full logs go to `.paperos/local/logs/` (gitignored, excluded from diagnostic bundles by default).
- **Be explicit in docs and UI:** the MVP does *not* sandbox user research code. Trust + consent is the control. OS sandboxing / containers are Phase 2.

**Dependency installation.** Never silent. Show the exact command, packages, index URL, and size; offer binary-wheels-only; record the result in the environment record.

**LaTeX.** Shell-escape off by default. Tectonic compile in a scratch build dir; system-TeX path runs `latexmk` with no-shell-escape unless trusted. Test with hostile `.tex` (`\write18`, `\input{|…}`).

**Git hardening** (repos are untrusted input). Run git with neutralized repo-controlled execution vectors, e.g. `-c core.fsmonitor=false`, disabled hooks path, `GIT_OPTIONAL_LOCKS=0`, no repo-defined `core.sshCommand`/filter drivers unless trusted. [K] — exact flags verified by tests in M8/D4. PaperOS can gate what *it* sends; it cannot govern a user's terminal `git push` (optional opt-in pre-push hook documented as a limitation).

**Updates & telemetry.** None in MVP. Updater (if any) separate from project contents, signed, user-initiated.

**Logs.** No file contents, paths marked Private, or secrets in logs; redaction tests required.

---

## 5. Data Models

### 5.1 On-disk layout (ordinary files; no opaque DB)

```
<project>/
  paper/ src/ data/ figures/ …            # researcher's layout, untouched
  .paperos/
    project.json          # committed: schema, main doc, groups, env refs
    visibility.json       # committed: visibility rules + approvals
    pipelines/*.json      # committed: declared execution manifests
    runs/*.json           # only explicitly reviewed records approved for collaboration
    store/                # content-addressed snapshots needed to reconstruct recorded source state
    local/                # gitignored: session, caches, logs, scanner state, local run records
```

Logs, caches, scanner state, and local run records live under `.paperos/local/` and are gitignored by default. A run record may be deliberately promoted into `.paperos/runs/` for collaboration only after reviewing its exact contents and redacting sensitive arguments or machine-specific details. Machine-local state (recent projects, trust decisions, window layout) lives in app-data, not the project.

### 5.2 `project.json` (v1)

```json
{
  "schema": "paperos.project/1",
  "projectId": "uuid",
  "name": "My Paper",
  "documents": { "main": "paper/main.tex", "engine": "tectonic" },
  "groups": {
    "documents": ["paper/**"],
    "code": ["src/**", "notebooks/**"],
    "outputs": ["figures/**", "results/**"]
  },
  "python": { "mode": "managed", "lockfile": "requirements.lock" },
  "visibility": { "default": "private" }
}
```

Rules: JSON Schema published in `docs/`; unknown keys preserved on write; forward/backward migration tested; groups are a *presentation layer* (manual overrides allowed, no file moves).

### 5.3 Execution manifest (declared; "prospective provenance")

```json
{
  "schema": "paperos.manifest/1",
  "id": "fig1",
  "entry": { "kind": "python-script", "path": "src/make_fig1.py", "args": ["--seed", "42"] },
  "env": { "ref": "default" },
  "inputs":  [ { "path": "data/results.csv" } ],
  "outputs": [ { "path": "figures/fig1.pdf", "kind": "figure" } ],
  "determinism": "deterministic | nondeterministic | unknown"
}
```

Starts small; no general workflow engine in the MVP.

### 5.4 Run record (observed; "retrospective provenance")

```json
{
  "schema": "paperos.run/1",
  "runId": "uuid", "manifest": "fig1",
  "status": "succeeded | failed | cancelled | incomplete",
  "startedAt": "…", "durationMs": 0, "exitCode": 0,
  "command": { "argv": ["…"], "cwd": "." },
  "source": {
    "gitCommit": "abc123", "dirty": true, "dirtyDiffSha256": "…",
    "snapshot": [{ "path": "src/make_fig1.py", "sha256": "…", "storeRef": "sha256/…" }]
  },
  "inputs":  [ { "path": "data/results.csv", "sha256": "…", "origin": "declared|observed" } ],
  "outputs": [ { "path": "figures/fig1.pdf", "sha256": "…", "origin": "declared|observed" } ],
  "env": { "python": "3.12.x", "impl": "CPython", "platform": "linux-x86_64",
           "packages": [ { "name": "numpy", "version": "…" } ], "lockfileSha256": "…" },
  "seeds": { "declared": { "numpy": 42 } },
  "parents": [ "runId", "…" ]
}
```

**Evidence tiers.** Every input/output carries `origin`: **declared** (in manifest), **observed** (seen at runtime), **inferred** (derived). Capture strategy (to be validated in M0 spike):

- **Outputs:** hash snapshot of declared output dirs before/after the run (cross-platform, reliable).
- **Inputs:** declared in manifest + best-effort observation via a runner-installed Python audit hook (`sys.addaudithook`, PEP 578) for `open` events [K]. Native code reading files via libc is invisible to it, so observed inputs are **never presented as complete**; UI says "observed (best effort)".
- **Source state:** git commit + dirty flag + hash of the uncommitted diff are useful identifiers, but do not preserve the source. Also store content-addressed, retrievable snapshots and hashes for the entry point, declared project-local modules/configuration, and lockfile needed to reconstruct the recorded source state. Never imply that a diff hash or entry-script snapshot alone preserves imported code.
- **Seeds:** only what the script declares through a tiny `paperos` helper or env var — PaperOS never guesses.

### 5.5 Artifact status (UI vocabulary is part of the spec)

| Status | Meaning | Never means |
|---|---|---|
| **Recorded** | A run record exists linking this artifact to code/inputs/env | That it can be reproduced |
| **Environment available** | Recorded interpreter + lockfile can be resolved on this machine now | That a rerun was tried |
| **Verified** | A rerun in this environment produced matching output under the recorded comparison method | That it will reproduce elsewhere |
| **Stale** | Current hash of script, inputs, args, or lockfile differs from the record | — |
| **Unknown** | Required hashes/files are missing or unreadable | — |
| **Failed / Incomplete** | The producing run failed or didn't finish | — |

Verification stores `{ runId, verifiedByRunId, method: sha256-exact | text-normalized | image-tolerance, result }`. Figures often embed timestamps/metadata, so comparison method is explicit and shown; "differs" is reported, never hidden.

### 5.6 Dependency graph & caching

- **Single source of truth = run records.** The graph is *computed* from them: nodes = files, runs, artifacts; edges = reads, writes, derived-from, and *document-uses-artifact* (resolved from `\includegraphics`, honoring `\graphicspath` and extension search).
- **Cache key** = hash(script, args, inputs, env fingerprint, manifest). A rerun is skipped only if `determinism = deterministic`, the key matches, outputs exist, and output hashes match. `nondeterministic` or `unknown` → never silently reused. If validity can't be established → run (or ask), never assume.
- Failures and incomplete runs are recorded and visible; they never satisfy a cache lookup.

### 5.7 Visibility model & export enforcement

- Every file is **Private** by default. `visibility.json` holds rules (globs) and approvals `{ path, sha256, approvedAt, approvedBy }`. Per D7, approvals for **all files**, including manuscripts and metadata, are **invalidated when content hash changes**. Paths and globs classify eligibility; they never authorize changed content.
- **One archive-export chokepoint:** `ExportPlanner.plan(request) → ExportManifest` is the only way to obtain an exportable file list; `ExportExecutor.execute(manifest)` accepts *only* a manifest (never raw paths) — enforced by types and tested. This backs PDF/source archive/repro-package exports.
- Outbound Git is a separate review boundary, not an ordinary file export. Inspect the exact commits and objects the proposed push would send, including deleted files still reachable in outgoing history; apply visibility checks and secret scanning before confirmation. A clean current working tree is not evidence that outgoing history is safe. PaperOS cannot govern Git invoked outside its controls.
- Plan review shows the exact file list, sizes, reasons (approved / auto-included build output), scanner findings, and large-file warnings. Private files require explicit confirmation to include. **Scanner findings never auto-delete, modify, or publish anything.**
- Scanner = advisory layer (gitleaks + filename heuristics: `.env`, `id_rsa`, `*.pem`, `credentials.json`, `.netrc`, `.pypirc`, cloud credential files; notebook output cells; large data). Missing scanner → warn loudly; visibility enforcement still applies.

### 5.8 Reproducibility package (export)

Contents: code, **user-selected** data, env spec (lockfile + interpreter version), explicitly reviewed and approved `provenance/` run records, and an RO-Crate `ro-crate-metadata.json` conforming to the **Process Run Crate** profile [V]. A generated `REPRODUCING.md` states what is **included**, what must be **installed separately**, and what **could not be redistributed** (licenses, size, credentials). No credentials, restricted software, unapproved machine-specific metadata, or unrelated local files, ever.

---

## 6. Delivery Plan

Every milestone: describe behavior → implement → run tests → test failure paths → update docs → report done/remaining → check regressions. No mock UIs presented as finished. Sizes are planning guesses (S ≈ 1–2 wks, M ≈ 2–4, L ≈ 4–6 for 2–3 engineers) and must be re-estimated after M0.

### Phase A — Reconnaissance (finish Stage A)

**M0 — Greenfield feasibility, audit & spikes (S–M)**
- Study upstream source for sandbox, compile pipeline, SyncTeX, Git, and export patterns; do not copy code. Record clean-room notes and useful design findings.
- Complete M0.1: inventory direct/transitive dependencies and distributable binaries/assets; produce a preliminary SBOM and license/redistribution report.
- Complete M0.2: demonstrate edit → Tectonic compile → PDF preview with a real LaTeX project and record platform-specific failures.
- Complete M0.3: run a Python fixture, cancel a separate process tree, record provenance, and demonstrate source/input staleness.
- Complete M0.4: test traversal/symlink/Windows path defenses, cancellation, secret leakage, archive contents, and outgoing Git history containing a deleted canary secret.
- Complete M0.5: produce test builds and exercise shared acceptance criteria on Windows x64, macOS Apple Silicon, and Ubuntu LTS x64; document platform-specific test methods and anything unverified.
- **Exit:** evidence for all M0.1–M0.5 gates; design/cost/scope adjustment for failures; draft relevant ADRs; review provisional D1–D7 with the owner and record the go/no-go. The provisional record is not approval.

**Evidence captured so far (2026-10-11; details and limits in [M0 checklist](./docs/M0_CHECKLIST.md)):**

- `npm run build` passed after the current frontend changes (TypeScript + Vite); Vite warned about chunks over 500 kB. A focused Node error-formatting suite passed 4/4, with Node's experimental type-stripping warning.
- `cargo fmt --manifest-path src-tauri\Cargo.toml -- --check` passed. `cargo test --manifest-path src-tauri\Cargo.toml` passed 5/5, including traversal, Windows junction, and TeX-source path validation regressions.
- Browser smoke at 1280×850 verified Programming and Settings replace the editor; while in Programming the editor is `display:none`, the editor bottom panel is absent, and there is no horizontal overflow. This is a browser-only smoke test, not native acceptance. Browser console recorded one `/favicon.ico` 404.
- Preliminary CycloneDX 1.5 SBOMs exist: npm (95 components) and Rust (304 components), plus a generated normalized inventory at [docs/audit/license-report.json](./docs/audit/license-report.json). These are not a completed dependency/license/redistribution audit; there is no verified license-policy gate in CI. Python dependencies and bundled/downloaded executable redistribution obligations remain unresolved.
- Tectonic 0.17.0 compiled the real demo TeX fixture and an intentionally broken fixture produced an undefined-control-sequence diagnostic. `--untrusted` disabled a `\write18` payload. The compiled PDF was not verified in the application's PDF.js workflow; editor-buffer-to-compile behavior and offline/cache behavior remain unverified.
- A direct Python stdout/stderr fixture ran outside PaperOS. No PaperOS script runner, streamed UI output, run records, complete source snapshots, hash-based provenance, or stale-state behavior has been demonstrated. A manual Windows process experiment showed parent-only termination leaves a child alive; `taskkill /T /F` removed it, but PaperOS does not yet implement or test process-tree cancellation.
- Five native Rust tests pass for selected path boundaries: parent traversal is rejected before outside-directory creation; a Windows junction escape is rejected; and TeX paths require project-relative `.tex` paths. These are not comprehensive filesystem-security/privacy tests. Tauri capabilities were inspected and appear limited to `core:default` and `dialog:allow-open`; no export enforcement, secret-leakage, approval-invalidation, idle-network, archive-integrity, or outgoing-Git-history scan acceptance has been demonstrated.
- A fresh `npx tauri build --bundles nsis` passed using the installed VS 2022 Build Tools and an isolated `CARGO_TARGET_DIR`, without replacing the previous installer. The new unsigned installer is 17,223,791 bytes (SHA-256 `D4A2651970DE27DF0C26260D03853BC65DF63D8FD8182AD9C4D6DFB5EABD7121`); its executable displayed a PaperOS window for 8 seconds and closed gracefully. Installer installation/uninstallation and full workflow acceptance remain unverified. The prior installer is preserved. macOS and Linux builds/acceptance are absent and must not be claimed.
- Rechecking the CycloneDX SBOMs found nonempty license fields on all 95 npm and 304 Rust components, but this is not a completed compatibility/redistribution review; a separate package-metadata scan found gaps to reconcile. The Tectonic executable is `engine/bin/tectonic-x86_64-pc-windows-msvc.exe` (0.17.0; SHA-256 `99FFCFDBF1EBF8BDDA9E791942E3D06AEDB12463FDDC33F07DE6F5211C8BF08D`), with exact binary provenance/redistribution evidence still open.
- Before local repository initialization, the requested Git commands failed because `D:\python learning\Research` had no `.git` directory. The pre-existing PaperOS history and original working-tree diff therefore cannot be reconstructed. A complete verified copy was made before Git changes; the new local baseline includes all reviewed project files while excluding generated dependencies/builds and retained upstream research clones. Exact commit contents and private remote are recorded in [the M0 checklist](./docs/M0_CHECKLIST.md).
- The reviewed 52-file initial baseline is committed on `main` and pushed to the private [PaperOS GitHub repository](https://github.com/Mrimmesh/paperos). The local worktree is clean; the pushed commit hash and complete manifest are in [the M0 checklist](./docs/M0_CHECKLIST.md).

Accordingly, M0.1–M0.5 remain incomplete and **M0 has not passed**. D1–D7 remain provisional and unapproved. Do not begin S1–S6 feature implementation before all M0 gates have evidence and the owner approves the decisions.

### Phase B — Architecture approval gate

This document + ADRs + M0 findings reviewed. **No substantial implementation before sign-off.**

### Phase C — Vertical slice (thin but real; maps to the spec's 10 steps)

| Slice | Delivers | Spec steps | Acceptance (all automated where possible) |
|---|---|---|---|
| **S1** Skeleton & safety baseline | Repo/CI matrix, lint/format, strict TS, SBOM + license gate, capability baseline, safe-fs layer, create/open project, `project.json` v1, Restricted/Trusted prompt | 1, 10 (partial) | Traversal/symlink tests pass; CI fails on broad capability or disallowed license; reopen restores project |
| **S2** LaTeX loop | Editor, Tectonic compile with debounce + manual compile, PDF.js preview, diagnostics with locations | 2, 3 | Fixture paper compiles on 3 OSes; broken `.tex` yields located diagnostic; failure message is understandable |
| **S3** Python run | Detect/create managed env, run script, stdout/stderr/exit/time, cancel, run record skeleton | 4, 5 (partial) | Fixture script produces `figures/fig1.pdf`; cancel kills child tree; UI stays responsive under heavy output |
| **S4** Provenance v1 | Manifest, hashing, output snapshot diff, observed-input hook, artifact index, provenance panel (open producing source), `\includegraphics` → artifact link, status vocabulary | 5, 6, 7 | Selecting the figure from the paper/output panel shows script, inputs+hashes, env, source state; shows **Recorded**, not "reproducible" |
| **S5** Regenerate & compare | "What will run" preview (script, args, inputs, env), rerun → new run record, output comparison, **Verified/Differs** | 8 | Rerun yields second record; unchanged deterministic fixture → Verified; modified input → Stale; nondeterministic fixture → never auto-reused |
| **S6** Export v0 & persistence | Visibility defaults, `ExportPlanner/Executor`, PDF + source archive + repro package v0 (+ RO-Crate), session restore | 9, 10 | Canary secrets (`.env`, fake key in source) absent from export unless explicitly approved; export manifest equals archive contents; close/reopen preserves state |

**Slice exit criteria:** one scripted demo on a fixture project; shared acceptance criteria exercised with a documented test method on each supported OS; an architecture review listing any boundary violations (UI touching processes/paths, Git internals in UI, etc.) and corresponding ADR amendments.

### Phase D — Incremental completion to Definition of Done

| Milestone | Scope | Size |
|---|---|---|
| **D1** Workspace completeness | Tabs/splits/dirty indicators, rename/move/delete/search, import directories & Git repos, recents, settings, watcher invalidation, backups/crash recovery | L |
| **D2** LaTeX completeness | Multi-file, main-doc selection UI, label/cite/ref completion, SyncTeX both directions, system-TeX engine opt-in, BibTeX import/export, reference diagnostics | M |
| **D3** Execution completeness | Existing user env, explicit dependency-install flow with consent, environment records, large-output handling, long-run responsiveness benchmarks | M |
| **D4** Git | Hardened git port; status/diff; **Save version**, review changes; branches/history; pull/push with explicit confirmation; conflict detection and presentation; pre-send review via `ExportPlanner` | L |
| **D5** Privacy & export hardening | Full scanner integration, large-file/sensitive-output warnings, DOCX via Pandoc (on-demand), leakage test suite expanded, notebook files treated as untrusted data | M |
| **D6** Packaging & release readiness | Installers + first-run setup (detect/download toolchains with size/progress/version), docs (setup, limits, deps, recovery), a11y pass, third-party notices, security review, platform-claims audit | M |

### Definition-of-Done traceability

| DoD item | Milestone |
|---|---|
| Installs/launches on explicitly supported platforms | S1, D6 |
| Create/open/import real projects; originals preserved | S1, D1 |
| LaTeX compile + PDF preview end-to-end | S2, D2 |
| Python execution with diagnostics + cancellation | S3, D3 |
| Provenance records actual inputs/metadata; viewer identifies code and data | S4 |
| Regeneration creates new record + comparison | S5 |
| Git without repo corruption | D4 |
| Export respects privacy; only approved files | S6, D5 |
| Offline core without accounts/AI | All (CI offline test) |
| Automated tests cover critical workflows | S6 onward |
| Docs: setup, limits, deps, recovery | D6 |
| No unresolved critical security issues | D6 review |

**Rough total:** ~5–7 months with 2–3 engineers is a planning hypothesis only. Re-estimate after M0 against its evidence, team availability, and supported-platform scope.

---

## 7. Test Strategy

| Layer | What | Tooling (candidates) |
|---|---|---|
| Unit | Domain logic: schemas, hashing, status derivation, cache-key rules, graph/staleness, visibility rules, path validation | Vitest, `cargo test`, pytest (runner) |
| Property-based | Path normalization, cache invalidation ("any input change ⇒ stale"), manifest round-trip/migration | fast-check, proptest |
| Integration | Real subprocesses: Tectonic compile, Python runner, git CLI, gitleaks; **fake `latexmk`** so CI doesn't need TeX Live for pipeline tests | Rust integration tests |
| E2E | Shared 10-step acceptance criteria across Windows/macOS/Linux, using a documented test method appropriate to each platform | WebDriver via `tauri-driver` where supported (not macOS WKWebView [K]) + UI tests on Vite dev server with real IPC mocked at the boundary + native-side Rust tests for macOS parity |
| **Security** | Traversal/symlink escape/Windows reserved names; zip-slip on import; hostile project (`project.json` with command-like fields, huge `.ipynb` outputs); hostile `.tex`; **hostile git config** (`core.fsmonitor`, hooks, filters); outgoing Git containing a deleted canary secret; capability-file lint; no-network-at-idle capture | Dedicated `tests/security/` fixtures |
| **Leakage** | Plant canary secrets (`.env`, `id_rsa`, fake cloud keys, notebook output tokens, sensitive run metadata) → assert absent from exports, logs, and diagnostic bundles unless explicitly approved; verify export manifest equals archive listing and inspect exactly which Git history is sent | CI gate |
| Reliability | Kill -9 during save; power-loss simulation via journal replay; disk-full; concurrent external edits | Fault injection |
| Performance | Budgets set from baseline in S1: startup, 10k-file tree, compile latency (warm/cold), UI frame time during heavy output | Benchmarks in CI (trend, non-flaky thresholds) |
| Compliance | SBOM generation, license allow-list, notices completeness | `cargo-deny`, license checker |
| Accessibility | Keyboard-only paths, contrast, screen-reader labels on critical flows | axe-core + manual |

Shared acceptance criteria run in CI on all claimed OSes using platform-appropriate documented methods. No feature is "done" until its failure paths are tested.

---

## 8. Key Risks

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| R1 | Dependency or bundled-binary license is incompatible with the selected PaperOS license | M | H | Greenfield; do not copy AGPL code; inventory licenses/SBOM in M0.1; legal review before release |
| R2 | Design assumptions based on upstream documentation fail against real source or tests | M | M | Study code as reference only; validate PaperOS's own boundaries in M0 and preserve a clean-room note |
| R3 | Provenance **over-claims** (users read "Recorded" as "reproducible") | M | H | Fixed status vocabulary (§5.5), copy review, tests asserting labels |
| R4 | Input capture is incomplete (native reads, subprocesses, network) | H | M | Evidence tiers, "best effort" labeling, declared manifests as the reliable path; ReproZip/containers later |
| R5 | Nondeterministic figures make "verified" noisy | H | M | Explicit comparison method; determinism flag; show diffs |
| R6 | Executing untrusted project code/deps | H | H | Restricted mode, trust in app data, consent for installs, binary-wheel preference; document no-sandbox honestly |
| R7 | Malicious repo config executes via Git | M | H | Hardened invocation + tests; treat repos as untrusted |
| R8 | Tectonic limits (packages, biber, shell-escape) break some projects | M | M | System-TeX opt-in; compatibility matrix in docs; clear failure messages |
| R9 | WebView differences (WebKitGTK/WKWebView/WebView2) | M | M | Cross-OS CI + manual QA; avoid exotic web APIs |
| R10 | Signing/notarization cost and friction | H | M | Budget early (D4); document first-launch steps until signed |
| R11 | Scope creep (notebooks, Zotero, collaboration, AI) | H | M | Non-goals enforced in review; roadmap hooks only |
| R12 | Visibility only protects what PaperOS sends | M | M | Pre-send review for Git; optional pre-push hook; state limitation in docs |
| R13 | Dependency license surprises (bundled binaries/fonts/packages) | M | H | SBOM gate; legal review before release |

(L = likelihood, I = impact.)

---

## 9. Unresolved Decisions & Trade-offs (non-blocking, but need ADRs)

1. **Python env manager:** `uv` vs `venv`+`pip` vs conda — leaning `uv` with venv fallback; spike on Windows/offline/air-gapped behavior.
2. **Git provisioning:** detect-only vs managed download vs bundled MinGit (Windows).
3. **Supported Python versions** and minimum interpreter for the runner package.
4. **Figure verification policy:** default comparison method per file type (PDF/PNG/SVG metadata normalization).
5. **Run-record retention:** pruning policy and repo-size growth.
6. **Notebook provenance (Phase 2):** cell identity (nbformat ≥4.5 IDs), execution-count handling, output stripping on export.
7. **Typst/resume features in a fork:** remove vs hidden-behind-flag.
8. **Security review timing:** external review before 1.0? (recommended)
9. **Telemetry:** none in MVP (proposed policy).
10. **Documentation hosting** and contribution/CLA policy (relevant to D1).

### ADR index to create

ADR-001 Foundation (fork/greenfield) · 002 License · 003 Shell/UI stack · 004 Editor engine · 005 LaTeX engines & fallback · 006 Python environments · 007 Execution & provenance capture · 008 Git integration · 009 Visibility & export enforcement · 010 IPC typing & errors · 011 Platforms & packaging · 012 Secret scanning · 013 Reproducibility package format

---

## 10. Non-Goals & Roadmap Hooks

**Not in the first release** (per spec): custom language/LaTeX compiler/Git/notebook engine, new reference database, account system, forced sync, real-time collaboration, AI agent, ML runtime, full VS Code/Word/Overleaf/Jupyter parity.

**Hooks left open deliberately:** `ExecPort` can gain container/HPC backends; `DocumentEngine` can gain more engines; manifests can reference notebook cells; the graph is derived from run records so richer staleness logic needs no data migration; **no AI port exists** until the core is dependable, and any future AI must be optional and produce reviewable diffs only.

---

## Appendix A — Sources consulted this session

- Oleafly: https://github.com/Oleafly/Oleafly and docs/architecture.md
- Shoulders: https://github.com/abundance-ds/shoulders (redirect target of shoulders-ai/shoulders)
- LaTeX Desktop Studio: https://github.com/junzhe-c/latex-desktop-studio
- Scribe: https://github.com/sunnyallana/Scribe
- YouResearch: https://github.com/youware-labs/YouResearch
- Tectonic: https://github.com/tectonic-typesetting/tectonic
- ReproZip: https://github.com/VIDA-NYU/reprozip
- Tauri v2 capabilities: https://v2.tauri.app/security/capabilities/
- Workflow Run RO-Crate profiles: https://www.researchobject.org/workflow-run-crate/profiles/
- citeproc-js licensing (CPAL/AGPL): https://github.com/Juris-M/citeproc-js
- libgit2 license (GPLv2 + linking exception): https://github.com/libgit2/libgit2/blob/main/COPYING
- Gitleaks vs TruffleHog (licenses): https://appsecsanta.com/gitleaks-vs-trufflehog

Items tagged **[K]** above were not re-verified against upstream in this session.

## Appendix B — Immediate next actions (after approval)

1. Complete the real native desktop LaTeX→PDF.js acceptance workflow and record exact evidence in [docs/M0_CHECKLIST.md](./docs/M0_CHECKLIST.md).
2. Complete remaining M0.1 supply-chain/license and M0.3–M0.5 acceptance checks; stop at any failed security/privacy criterion rather than weakening it.
3. Review M0 findings with the owner and resolve D1–D7; update ADRs and platform claims from evidence.
4. Re-issue this plan with approved decisions and updated estimates. Start S1 only after M0 passes and the owner approves the architecture.
