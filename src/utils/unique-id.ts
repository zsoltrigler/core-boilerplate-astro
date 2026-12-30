// * Ids that are unique within one rendered page and identical between builds.
//   The first use of a base id keeps it as-is; repeats get "-2", "-3", …
const used = new WeakMap<Request, Map<string, number>>()

export function uniqueId(request: Request, base: string): string {
  const counts = used.get(request) ?? new Map<string, number>()
  used.set(request, counts)
  const n = (counts.get(base) ?? 0) + 1
  counts.set(base, n)
  return n === 1 ? base : `${base}-${n}`
}
