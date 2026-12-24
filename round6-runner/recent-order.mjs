// CW040/CW041: the root feed uses timestamp; compare parsed instants, not array order.
// This is a deterministic fixture helper, not a rendered-browser verdict.
export function parseTimestamp(value) {
  if (typeof value !== 'string') throw Error('invalid timestamp: expected string');
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) throw Error('invalid timestamp: explicit timezone and millisecond-or-coarser precision required');
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || hour > 23 || minute > 59 || second > 59) throw Error('invalid timestamp: calendar or clock value');
  if (m[8] !== 'Z' && (Number(m[8].slice(1, 3)) > 23 || Number(m[8].slice(4, 6)) > 59 || m[8] === '-00:00')) throw Error('invalid timestamp: invalid or unknown timezone offset');
  const instant = Date.parse(value);
  if (!Number.isFinite(instant)) throw Error('invalid timestamp: not parseable');
  return instant;
}

export function newestRecent(entries) {
  if (!Array.isArray(entries) || entries.length === 0) throw Error('invalid recent feed: expected nonempty array');
  const parsed = entries.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || typeof entry.title !== 'string' || !entry.title.trim() || typeof entry.link !== 'string' || !entry.link.trim()) throw Error('invalid recent entry at ' + index);
    return {index, instant_ms: parseTimestamp(entry.timestamp), entry};
  });
  const latest = Math.max(...parsed.map(row => row.instant_ms));
  const winners = parsed.filter(row => row.instant_ms === latest);
  if (winners.length !== 1) throw Error('unresolved newest timestamp tie: ' + winners.length + ' entries');
  return winners[0];
}

export function recentOrderEvidence(entries) {
  const original = newestRecent(entries);
  const reversed = newestRecent([...entries].reverse());
  const rotated = newestRecent(entries.slice(1).concat(entries.slice(0, 1)));
  const same = row => row.instant_ms === original.instant_ms && JSON.stringify(row.entry) === JSON.stringify(original.entry);
  const controls = [
    {id:'T5-ORDER-REVERSAL', outcome:same(reversed) ? 'PASS' : 'FAIL', winner_index:reversed.index},
    {id:'T5-ORDER-ROTATION', outcome:same(rotated) ? 'PASS' : 'FAIL', winner_index:rotated.index}
  ];
  if (controls.some(row => row.outcome !== 'PASS')) throw Error('recent winner is not permutation invariant');
  return {source_path:'recent.json', date_field:'timestamp', entry_count:entries.length, winner:original, controls};
}
