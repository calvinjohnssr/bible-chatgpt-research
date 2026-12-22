# Round 6 Pack — Runbook

Execution instructions for the CG-GR-01B workflow (or any conforming runner) implementing `test-register.json`. Bounds throughout are APR-018's: manual dispatch only, free standard runners, read-only token, no deployment capability, no production credentials, no recurring schedule, bounded timeout (the run's wall-clock budget is **30 minutes**; a run that would exceed it stops at a checkpoint and reports partial results as partial).

## 1. Pinned toolchain

| Component | Pin | Notes |
|---|---|---|
| Node.js | **24.22.1** (24 LTS line) | Matches the publisher-side toolchain of record. |
| Playwright | **1.57.0** (`playwright` + `@playwright/test` if used) | Exact version in `package.json`; `package-lock.json` committed; install with `npm ci`. |
| Chromium | The revision bundled with Playwright 1.57.0 | Installed via `npx playwright install chromium`; the run records `browser.version()` in results. No system Chrome, no channel drift. |
| axe-core | **4.10.3** | Used only by TEST-S9-AXE. |
| Static server | Any, behaviour-pinned | Must serve the tree at literal paths, return the snapshot's own `404.html` body with status 404 for missing paths if the server supports it, and never rewrite URLs. (`npx serve`-class tools that clean URLs are NOT conforming.) A 20-line Node `http` server in the harness is the reference behaviour. |

If the CG-GR-01B skeleton as built pins different versions, that is a **deviation**: the workflow records both the pack pins and its actual pins in `results.json.toolchain`, and the publisher-side verification names the deviation. Pins change only by a filed amendment to this runbook, never silently.

## 2. Snapshot intake — raw-byte verification (before any browser opens)

Inputs: `snapshot_dir`, `expected_pin` (the ai-library manifest digest for the generation under test).

1. Compute SHA-256 of `snapshot_dir/ai/manifest.json`. **Must equal `expected_pin`.** Mismatch → abort, result `INTAKE_FAIL`, no tests run.
2. Load the manifest; for every entry, hash the corresponding file under `snapshot_dir/ai/` and compare `bytes` and `sha256`. Also assert the on-disk `ai/` file set equals the manifest's path set exactly (no extras, no missing). Any mismatch → `INTAKE_FAIL` with the offending paths listed.
3. Compute the **full-tree inventory**: every file under `snapshot_dir` (all subtrees), as sorted `{path, bytes, sha256}` entries; write `tree-inventory.json`; its SHA-256 is `tree_inventory_sha256`, recorded in results. (This binds the HTML shell, which the publisher manifest does not cover — GAPS.md G-3.)
4. Record `publication.json`'s `source_revision` block verbatim into results (it is part of the snapshot and cross-checks the pin).

## 3. Serving

Serve `snapshot_dir` over `http://127.0.0.1:<ephemeral>` with the behaviour-pinned server (§1). Tests address pages by literal path (`/index.html`, `/studies/014-….html`, …) — the GitHub Pages form. Production clean-URL behaviour (Cloudflare form) is a class-C concern and is out of scope for this pack.

## 4. Execution and checkpointing

- Items execute in register order: controls first (§5), then the 25 executable items. The 4 non-executable items are written to results as `NOT_EXECUTED` with their register reasons at the point they would have run.
- **Checkpoint after every item:** append the item's result entry to `results.partial.json` (write to temp file + atomic rename). On restart, a run resumes after the last checkpointed item *for the same (pin, tree_inventory_sha256) pair*; a different pair starts a fresh run. Checkpoint state is evidence: the final artifact includes the partial file's history (item completion timestamps).
- One browser context per item group that shares a mode (default / JS-disabled / reduced-motion); a fresh page per item. Console errors and failed same-origin requests are captured for every page load and attached to the item that caused them.
- Screenshots are taken exactly where the register's `evidence_outputs` name them — tied to the step that produced them, named `<item-id>__<viewport>__<step>.png`.

## 5. Controls (run first; gate everything)

| Control | Procedure | Required outcome |
|---|---|---|
| **CTRL-POS-SMOKE** (known passing) | Load snapshot `index.html` at 1440px; assert: exactly one topbar before `<main>`; brand text present; skip link is the first focusable element; drawer present and closed; the filed one-liner present. | **PASS.** Any failure = harness or intake fault: stop the run, report the control failure; item results are not read. |
| **CTRL-NEG-OVERFLOW** (deliberately failing; must be detected) | Serve the harness fixture page (fixed 1200px-wide element, supplied by the harness, *not* part of the snapshot) and run TEST-S9-OVERFLOW's measurement at viewport 390. | The harness must report **FAIL** for the fixture. A PASS means the overflow measurement is broken and **invalidates the entire run**. |
| **CTRL-NEG-404** (deliberately failing; must be detected) | Request `/__control_no_such_page__.html` from the snapshot server. | The harness must record **HTTP 404** and must not treat the body as page content. Otherwise the run is invalid. |

Control outcomes are reported in their own results section, never merged into item tallies.

## 6. Results format and evidence return

One artifact per run, containing: `results.json`, `tree-inventory.json`, `results.partial.json` history, `screenshots/`, `measurements/` (per-item JSON named in the register), `axe/` (TEST-S9-AXE raw output), `logs/` (console/network capture), and `evidence-manifest.json` — `{path, bytes, sha256}` for every file in the artifact, itself excluded from its own listing.

`results.json` schema (sketch; field names binding, extra fields permitted):

```json
{
  "pack": {"name": "round6-browser-verification-pack", "version": "1.0",
           "file_hashes": {"README.md": "<sha256>", "test-register.json": "<sha256>",
                           "runbook.md": "<sha256>", "GAPS.md": "<sha256>"}},
  "run": {"started_utc": "...", "finished_utc": "...", "runner": "<host/runner id>",
          "dispatch": "manual"},
  "toolchain": {"node": "24.22.1", "playwright": "1.57.0",
                "chromium": "<browser.version() as executed>", "axe_core": "4.10.3"},
  "snapshot": {"pin": "<ai-library manifest digest>",
               "tree_inventory_sha256": "<sha256>",
               "file_count": 0, "ai_manifest_file_count": 0,
               "publication_source_revision": { "...": "verbatim from publication.json" }},
  "intake": {"pin_match": true, "ai_subtree_match": true, "mismatches": []},
  "controls": [
    {"id": "CTRL-POS-SMOKE", "outcome": "PASS"},
    {"id": "CTRL-NEG-OVERFLOW", "outcome": "DETECTED"},
    {"id": "CTRL-NEG-404", "outcome": "DETECTED"}
  ],
  "items": [
    {"id": "TEST-D56", "class": "B", "outcome": "PASS | FAIL | NOT_EXECUTED",
     "reason": "<required when NOT_EXECUTED>",
     "viewports_css_px": [390], "pages": ["index.html"],
     "assertions": [{"criterion": "<from register>", "outcome": "PASS | FAIL",
                     "measured": "<value>", "evidence": ["screenshots/..."]}]}
  ],
  "summary": {"items_total": 29, "executed": 25, "pass": 0, "fail": 0,
              "not_executed": 4, "run_valid": true}
}
```

Rules: `items` always has **29 entries** (non-executable items included as `NOT_EXECUTED`); a FAIL item names the failed criteria and attaches its evidence; `run_valid` is false if any control misbehaves, and a run with `run_valid: false` reports no item verdicts as findings. Evidence is returned **with hashes** (the artifact manifest above) and retained within free allowances per APR-018.

## 7. What the publisher side does with a returned artifact

Identity first (every file against `evidence-manifest.json`), then the pin and intake block, then controls, then item results, then a spot re-execution (CTRL-POS-SMOKE + one rotating item) against the same pin. The verification is filed as a cross-walk (CW034 §7 step 3). Disagreements are filed as disagreements — results are never edited after the fact by either side.
