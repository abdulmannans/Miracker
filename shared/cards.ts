import { metrics, type Entry } from './health.ts'

// One card per recorded metric, in descending date order within each group.
export function healthCards(rows: Entry[], pins: string[] = []) {
  const grouped = new Map<string, Entry[]>()
  for (const row of [...rows].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!grouped.has(row.metric)) grouped.set(row.metric, [])
    grouped.get(row.metric)!.push(row)
  }
  return Array.from(grouped, ([id, rows]) => ({
    id,
    rows,
    label: metrics[id]![1],
    last: rows[0]!,
    previous: rows[1],
  })).sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)))
}
