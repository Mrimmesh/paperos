# PaperOS — Agent Operating Rules

This file gives coding agents repo-level instructions. `plan.md` remains the product/architecture source of truth; when this file and `plan.md` conflict, report the conflict instead of silently choosing.

## Current project posture

- The Windows NSIS installer has reportedly built and the app has reportedly launched. Treat those as scoped Windows evidence, not proof that M0 is complete.
- Foundation: Greenfield is provisional.
- License: MIT is provisional, pending dependency and redistribution audit.
- No macOS/Linux support claim until each target has meaningful build and acceptance evidence.
- M0 must pass before substantial feature implementation.

## Mandatory workflow before changing code

1. Inspect `git status --short`, `git diff --stat`, `git diff --check`, and the relevant source/tests/docs. Identify user changes and preserve them.
2. Never discard, reset, overwrite, or commit existing changes without explicit authorization. Do not run destructive cleanup commands as a shortcut.
3. Make the smallest change that advances a named requirement or M0 gate.
4. Add or update tests for every behavior change, especially failure paths and security boundaries.
5. Run the narrowest relevant test first, then broader checks as practical. Report exact commands and truthful results: passed, failed, skipped, or not run. Distinguish build success from runtime/acceptance success.
6. Update `plan.md` or the M0 evidence record with findings, limits, open issues, and links to logs/screenshots where appropriate.
7. At the end of each task, report: changed files, behavior, tests run/results, risks, unresolved decisions, and the single next recommended task.

## Architecture invariants

- Local-first MVP: no accounts, telemetry, updater, AI agent, or network service. Do not add hidden startup/idle network calls.
- Rust owns process creation, filesystem writes, Git invocation, export planning, and security-sensitive decisions. The UI uses narrow typed IPC; it must not spawn commands or access arbitrary paths directly.
- No generic shell/filesystem/HTTP capability exposed to the WebView. Tauri capabilities are explicit and least-privilege; add a test/lint gate against broad permissions.
- New/imported projects start Restricted. Opening a project never executes its scripts. Trust decisions live in app data, not in the project being opened.
- Spawn subprocesses with argument arrays, never shell-interpolated commands. Cancellation must terminate the process tree. Limit streamed output and redact sensitive data from logs.
- Project files/manifests are data, never command hooks. Validate project-relative paths at point of use; guard traversal, symlinks, Windows UNC/device paths, reserved names, and archive zip-slip.
- Do not silently install packages, run shell-escape, mutate Git history, commit, push, or publish files. Show exact actions and require user consent.
- Visibility defaults to Private. Export and outbound-share operations must pass through a single reviewed plan. Approval is content-hash-bound for every file type; content changes revoke approval.
- Scanner results are advisory, but visibility enforcement must remain active even if a scanner is missing or fails. Never silently delete or modify findings.
- Git pre-send review must inspect the commits/objects that would be sent, not only the current working tree. Test a secret that was committed and later deleted but remains in history being pushed.
- Provenance must say what was declared, observed (best effort), or inferred. Python audit hooks are not a sandbox and cannot guarantee full input capture.
- Never claim “reproducible” or “Verified” just because a run record exists. A Verified status requires a rerun and the recorded comparison policy.
- A hash is not a preserved snapshot. If exact source reconstruction is promised, preserve retrievable snapshots or identify all required immutable objects, including relevant imported modules/configuration—not just the entry script or a diff hash.
- Run records remain local by default unless the owner explicitly opts in to sharing them. Exclude logs, caches, secrets, and machine-local state from Git/export by default.
- Greenfield + provisional MIT means do not copy code from AGPL or unlicensed repositories. Existing component licenses, bundled executables, fonts, icons, and redistribution obligations must be reviewed separately. Reading public code for ideas does not authorize code copying.

## M0: required evidence before substantial implementation

M0 is not passed until the M0 checklist has evidence for every gate and the owner approves the resulting decisions.

- Dependency/supply chain: identify direct/transitive dependencies and bundled/downloaded tools; review licenses/redistribution; generate a preliminary SBOM and license report.
- Desktop/document loop: edit a real fixture LaTeX project, compile using the chosen Tectonic configuration, show the generated PDF, and capture useful diagnostics for a deliberately broken fixture.
- Execution/provenance: run a Python fixture, stream stdout/stderr, cancel a long-running process tree, create a run record, hash inputs/outputs, and demonstrate stale status after source/input/lockfile change.
- Privacy/security: path traversal and symlink tests; untrusted project remains Restricted; no startup/idle network calls; canary secrets absent from exports and logs; export manifest equals actual archive contents; outbound Git-history secret case is blocked or clearly surfaced.
- Packaging/platform: produce builds and run the defined acceptance workflow per claimed platform. Windows success alone does not establish macOS/Linux support.
- Document limitations honestly; do not present best-effort runtime observation as complete system-level tracking or user-code execution as sandboxed.

## Implementation sequencing after M0 approval

Follow the plan's slices in order: S1 safety baseline → S2 LaTeX/PDF → S3 Python execution → S4 provenance → S5 rerun/compare → S6 export/privacy. A slice is not complete until acceptance tests and failure-path tests pass, docs are updated, and known gaps are listed. Avoid mock-only implementations presented as finished features.

## Stop and ask for a decision when

- a change alters the project license or pulls in code with incompatible/unclear license terms;
- a security/privacy gate fails or needs weakening;
- a change expands scope materially (AI, cloud/accounts, collaboration, notebooks, telemetry, updater);
- a public platform/support guarantee would exceed the evidence;
- an architecture decision conflicts with `plan.md` or requires an owner-level trade-off.

Continue independent, reversible work when safe, but clearly flag the blocked decision.

## Windows verification commands

Run from the repository root, adapting only if the package scripts differ:

```powershell
npm run build
cargo test --manifest-path src-tauri\Cargo.toml
npx tauri build --bundles nsis
```

If MSVC tools are not on PATH in a fresh terminal, initialize the installed Visual Studio Build Tools environment before Cargo/Tauri native builds. Never report a command as passed unless its exit code and output were inspected.

## Primary references

- Tauri capabilities/security: https://v2.tauri.app/security/capabilities/
- Tauri test strategies: https://v2.tauri.app/develop/tests/
- Tectonic project/CLI: https://github.com/tectonic-typesetting/tectonic
- CodeMirror documentation: https://codemirror.net/docs/
- PDF.js: https://mozilla.github.io/pdf.js/
- Python PEP 578 (audit hooks and limitations): https://peps.python.org/pep-0578/
- Git configuration reference: https://git-scm.com/docs/git-config
- GitHub Actions OS matrix: https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/run-job-variations
- GitHub-hosted runner reference: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- RO-Crate Process Run Crate profile: https://www.researchobject.org/workflow-run-crate/profiles/process_run_crate/
- cargo-deny: https://embarkstudios.github.io/cargo-deny/

**Versioning note:** pin a specific RO-Crate profile version in the ADR/exports and validate generated metadata against that version. Do not copy the older profile version from the initial plan without rechecking the current specification.
