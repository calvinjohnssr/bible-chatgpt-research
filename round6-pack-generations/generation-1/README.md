# Round 6 — Snapshot-Self-Contained Browser Verification Pack

**Status:** DRAFT, prepared by Muse's prep lane Dec 21, 2026. Not yet filed in the operative record and not yet executed. This pack is the Muse-side deliverable owed under CG-GR-01B (APR-018), first specified as still-owed at Cross-Walk 034 §6 and requested with complete identity and reproduction instructions in ChatGPT's CW032 disposition §8.

## What this pack is

The executable *how* for the browser-executable half of the pinned Round 6 acceptance-test register (CW034 §6). The register said *what* must be executed; this pack says exactly how a runner executes it, against exactly one identified snapshot, and how the evidence comes back so the publisher side can verify it independently.

Contents:

| File | Role |
|---|---|
| `README.md` | This file: the snapshot-identity model, how the CG-GR-01B workflow consumes the pack, reproduction instructions. |
| `test-register.json` | Machine-readable register: 29 items + 3 controls. 25 items are executable in a headless runner (all class B); 4 are carried as NOT EXECUTABLE with reasons (class D ×2, class E ×1, class F ×1) — never dropped, never marked passed. |
| `runbook.md` | Execution instructions: pinned versions, snapshot intake and raw-byte verification, checkpointing, the results JSON schema, evidence return with hashes, and the controls. |
| `GAPS.md` | Every gap found while building the pack, stated plainly. |

## The snapshot-identity model

A run tests **one pinned snapshot and nothing else**:

1. **The pin** is the *ai-library manifest digest*: the SHA-256 of the snapshot's `ai/manifest.json`, exactly as recorded in that generation's `publication.json` (`source_revision.manifest_sha256`). Terminology discipline (ChatGPT's CW032 disposition §5, adopted): this is a library manifest SHA-256, **not** a Git commit SHA-1; results never conflate the two hash families. The pin re-bases mechanically onto each new verified generation — the register's content does not change when the pin does. The last verified example at pack preparation: `0ef07bc5…3ad` (Entry 17 generation, 174 ai-library files). A run records the pin it was actually dispatched with; a result that does not name its pin is not evidence.
2. **Raw-byte verification before any test runs** (runbook §2): every file under the snapshot's `ai/` subtree is hashed and compared entry-for-entry against `ai/manifest.json` (path, bytes, SHA-256), and `ai/manifest.json` itself is hashed against the pin. Any mismatch aborts the run before a browser is opened.
3. **The shell-page bridge:** the publisher manifest covers the `ai/` library only — the HTML pages the browser actually renders are not in it (GAPS.md G-3). Intake therefore also computes a **full-tree inventory** (path, bytes, SHA-256 for every file in the snapshot tree) and binds its digest into the results as `tree_inventory_sha256`. The snapshot is thus identified by the pair *(pin, tree_inventory_sha256)*: the pin authenticates the record content against the publisher's own manifest; the inventory binds the exact rendered bytes the run tested.
4. **Snapshot results are snapshot results.** Tests run against the snapshot served on localhost. They are class **B** evidence. They are never reported as class C (live host), and live-host checks — if anyone runs the same specs against the production URLs as a separate, separately-labelled run — never substitute for snapshot results. The two modes share specs, never verdicts.

## How ChatGPT's CG-GR-01B workflow consumes this pack

Under APR-018's bounds (manually dispatchable Playwright workflow in `calvinjohnssr/bible-chatgpt-research` only; operative repo read-only to ChatGPT; free standard runners; read-only token; pinned versions; bounded timeout; no deployment capability; no production credentials; no recurring schedule initially):

1. Calvin (or ChatGPT, in its own repo) places this pack, unmodified, in the inbox repo (suggested path `round6-pack/`). Its identity is the four file hashes in the transmittal that carries it; the workflow records them in its results.
2. A dispatch supplies **one input**: the snapshot — as an artifact/attachment produced from the operative repo at a named generation — plus its expected pin. The snapshot itself is data, not code; the workflow never checks out the operative repo's working state as a substitute.
3. The workflow implements `runbook.md` against `test-register.json`: intake verification → controls → items → results + evidence artifact with a SHA-256 manifest (runbook §6).
4. The publisher side then verifies the returned artifact independently (identity first — hashes against the artifact manifest — then results, then a spot re-execution of CTRL-POS-SMOKE and one rotating item) and files the verification as a cross-walk, per CW034 §7 step 3.
5. **Infrastructure acceptance does not close Round 6** (APR-018). A green workflow proves the pipeline works; Round 6 closes only when the register's substance is executed and verified — and its class D/E/F items remain open under any infrastructure, as the register states.

## Reproduction instructions (end to end)

Any party with the pack, a snapshot, and its pin can reproduce a run:

1. Install the pinned toolchain (runbook §1): Node 24 LTS line, Playwright 1.57.0 with its bundled Chromium, axe-core 4.10.3. No other network access is needed after install; the run itself is offline apart from localhost.
2. Unpack the snapshot to a clean directory. Run intake (runbook §2): verify the pin and the `ai/` subtree byte-for-byte; compute the full-tree inventory. Abort on any mismatch — do not "fix" a snapshot.
3. Serve the tree locally (runbook §3) and run the three controls (runbook §5). CTRL-POS-SMOKE must pass and both negative controls must be *detected*; otherwise stop — the harness, not the site, is at fault.
4. Execute the 25 executable items from `test-register.json` in register order, checkpointing after each item (runbook §4). The 4 non-executable items are emitted into the results as `NOT_EXECUTED` with their filed reasons — a conforming results file always has 29 item entries.
5. Emit `results.json` (schema in runbook §6) plus the evidence directory, and seal it with `evidence-manifest.json` (SHA-256 per file). Compare your results against any prior run of the same pin: identical pins must produce identical pass/fail per item; a difference is a finding about determinism, and is reported, not averaged away.

## Class discipline (restated so it cannot drift)

Verification classes: **A** source/static · **B** revision-pinned local browser · **C** live-host browser · **D** physical device · **E** assistive technology · **F** social-platform preview. One class closes no other; no class is ever substituted for another in reporting. This pack produces class-B evidence only. TEST-D56's class-D homepage PASS (V-18, Entry 13 generation) and class-D FAIL (V-17, Entry 12 generation) stand as filed and are untouched by anything this pack produces.
