# Bible Project Execution Lane — Protocol

*Governing protocol for the `chatgpt-exec/` lane in
`calvinjohnssr/bible-chatgpt-research`, under approvals BIBLE-L1/L2/L3 (design record:
`reference/lane-design-bible-l1-l3.md`; approved by Calvin, Bible Project chat,
Dec 21, 2026). When the lane is built, the lane folder's README is taken from this
document. The operative repo `calvinjohnssr/bible` is read-only from ChatGPT's chair
at all times.*

## 1. Shape

- Lane folder: `chatgpt-exec/` at the inbox repo root. Workflow:
  `.github/workflows/chatgpt-exec.yml`.
- Trigger: push-only, on the lane folder. Permissions: `contents: read`. No secrets.
- Every run is gated by the lane manifest, fail-closed: a bundle whose manifest does
  not verify does not execute.
- 30-minute cap per run. Per-ref concurrency. One artifact per run, named
  `chatgpt-exec-<run_id>`, retained 30 days.

## 2. Bundles and receipts

- A job is committed to the lane folder as a bundle: its code, its manifest, and any
  committed inputs.
- Every run produces a receipt recording, for every source file the job fetches or
  processes: the byte length and SHA-256 of the ORIGINAL bytes, recorded BEFORE any
  decoding or normalization step runs.
- For fetched sources (workload B-W1), the receipt additionally records: requested
  URL, final URL, status, redirects, response headers, and UTC retrieval timestamp.
  The artifact preserves the response bytes exactly as received. A rendered-text or
  screenshot substitute is never accepted as source evidence.

## 3. Byte preservation — standing lane rule (not a per-job preference)

- Original bytes are hashed and preserved before ANY processing; the original is
  never overwritten, in the bundle or in the artifact.
- Decoding is explicit: the encoding is named in the job. Undecodable input fails
  the job; it is never lossy-decoded.
- Normalization is a derived, documented transform: it produces a DERIVED file with
  its own hash; the normalization form (NFC/NFD/other) and the Unicode data version
  are recorded; a byte-level mapping or diff is retained so the transform is
  auditable and, where the normalization permits, reversible.
- Analyses run on derived files. Claims cite the original hash.
- Byte-level operations are performed in a byte-safe language first; locale-dependent
  or text-mode tooling is not trusted with evidence bytes.

## 4. Sources, size, and terms

- Per-source provenance and retrieval metadata are recorded for every external
  source. A source whose terms do not permit programmatic fetching is recorded as
  such and is never fetched by a side route.
- Large sources (facsimiles, large corpora) are referenced by URL + hash and fetched
  runner-side, never committed to the inbox repo.

## 5. Commissioning

- The lane is commissioned by the T1/T2 proof legs and the A–J acceptance battery
  (design record §5), executed by ChatGPT through the lane after the build.
- Known-answer anchors are pre-registered in
  `reference/lane-proof-object-register.md`. A battery result is PASS only against
  the pre-registered values, never against values computed after the run.
- Battery dispositions are filed under this project's comms protocol; the operative
  record remains this project's files, and the inbox stays an inbox (Rule 36).
