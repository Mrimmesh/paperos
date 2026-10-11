# PaperOS M0 Checklist — Evidence Required

> Legacy checklist template. The actively maintained evidence record is [docs/M0_CHECKLIST.md](./docs/M0_CHECKLIST.md). Update that file; this copy is retained to avoid discarding the original checklist.

**Rule:** do not mark a gate complete because the code looks plausible or compiles. Link a test, log, command output, fixture, CI run, or reviewed report. `Pass` means evidence exists and was checked.

Record status as `NOT STARTED`, `IN PROGRESS`, `PASS`, `FAIL`, or `BLOCKED`.

## 0. Baseline preservation

- [ ] Record `git status --short`, `git diff --stat`, and `git diff --check` before changes.
- [ ] Review existing changes; identify user edits and generated artifacts.
- [ ] Record current Windows installer path, size, SHA-256, build command, exit code, and launch check.
- [ ] Confirm app build, Rust tests, and browser smoke results from actual output; list warnings/failures.

## M0.1 — License and supply chain

- [ ] Confirm provisional project license with owner before public release.
- [ ] Inventory direct and transitive Rust/JS/Python dependencies.
- [ ] Inventory bundled and downloaded executables, fonts, icons, templates, and other assets.
- [ ] Confirm each relevant license and redistribution obligations; do not infer permission from a missing LICENSE file.
- [ ] Generate preliminary SBOM and machine-readable license report.
- [ ] Add/check CI gate for prohibited or unknown licenses.
- [ ] Pin an explicit RO-Crate Process Run Crate profile version and validate against it.

Evidence / links:
- Dependency inventory:
- SBOM:
- License report:
- Open legal questions:

## M0.2 — Real desktop and LaTeX loop

- [ ] Open a real fixture project.
- [ ] Edit a `.tex` file in CodeMirror.
- [ ] Compile with the configured Tectonic version.
- [ ] Display resulting PDF in PDF.js.
- [ ] Deliberately break the fixture and verify a useful diagnostic is shown.
- [ ] Verify no shell-escape is enabled by default.
- [ ] Record first-compile network/cache behavior and offline behavior accurately.

Evidence / links:
- Fixture:
- Build/test output:
- Known LaTeX limits:

## M0.3 — Execution and provenance

- [ ] Run a Python fixture and stream stdout/stderr without freezing UI.
- [ ] Cancel a long-running fixture and verify its whole child-process tree exits.
- [ ] Record exit status and failed/cancelled/incomplete runs correctly.
- [ ] Hash declared inputs, outputs, code/config/lockfile needed for the source-state claim.
- [ ] Preserve retrievable source snapshots or explicitly document reconstruction limits.
- [ ] Change source, input, args, or lockfile and verify the run/artifact becomes stale.
- [ ] Ensure a run record alone never yields “Verified”.
- [ ] Label Python audit-hook observations as best effort, not complete capture or a sandbox.

Evidence / links:
- Fixture and expected outputs:
- Cancellation test:
- Staleness tests:
- Provenance limitations:

## M0.4 — Security and privacy

- [ ] Reject `../` traversal and absolute paths outside approved roots.
- [ ] Reject or safely handle symlink escape, UNC/device paths, reserved names, and archive zip-slip.
- [ ] Opening/importing a project does not execute scripts or auto-trust it.
- [ ] Capture or otherwise test zero app-originated network requests at startup/idle (excluding explicitly documented external tool behavior).
- [ ] Seed canary secrets in `.env`, source, notebook output, and credential-like files; verify exports and logs exclude them unless deliberately approved.
- [ ] Assert export manifest contents equal actual archive contents.
- [ ] Verify a changed content hash invalidates approval for every file type.
- [ ] Verify missing/failing secret scanner does not bypass visibility enforcement.
- [ ] Test a secret committed then deleted but still present in outgoing Git history; pre-send review must detect/block or clearly surface it.
- [ ] Inspect Tauri capabilities for least privilege; no generic shell/fs/http access exposed to frontend.
- [ ] Confirm logs/diagnostic bundles do not leak private paths, contents, or secrets.

Evidence / links:
- Security tests:
- Leakage tests:
- Tauri capability review:
- Known limitations:

## M0.5 — Packaging and platform claims

- [ ] Windows x64 build + launch acceptance evidence recorded.
- [ ] macOS Apple Silicon build + acceptance evidence recorded before claiming support.
- [ ] Ubuntu LTS x64 build + acceptance evidence recorded before claiming support.
- [ ] Include dependency prerequisites and exact tool versions in CI/setup docs.
- [ ] Record which checks are automated, manual, skipped, or unsupported on each OS.
- [ ] Verify installer contents, app launch, first-run behavior, and removal/reinstall behavior on each claimed platform.
- [ ] Keep code-signing/notarization as an explicit release-readiness item; do not imply unsigned binaries are signed.

Evidence / links:
- Windows CI/build:
- macOS CI/build:
- Linux CI/build:
- Packaging gaps:

## Owner decisions / approval

- [ ] D1 project license
- [ ] D2 foundation
- [ ] D3 supported platform claims
- [ ] D4 signing/release budget
- [ ] D5 Git provisioning
- [ ] D6 run records default sharing/commit policy
- [ ] D7 content-hash-bound visibility approval

## M0 exit review

- [ ] All required gates have evidence and are PASS, or any exception is explicitly approved and documented.
- [ ] ADRs updated from actual findings, not assumptions.
- [ ] Security/privacy gaps and limitations documented.
- [ ] Owner approves foundation and architecture before substantial implementation.
- [ ] Next approved milestone named:

**M0 status:** NOT STARTED / IN PROGRESS / PASS / FAIL / BLOCKED

**Reviewer / date:**
