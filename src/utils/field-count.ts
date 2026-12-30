// * Character counter rules, shared by FormField's server render and its client script.

/** "12 / 20", or just "12" without a maximum. */
export const formatCount = (current: number, max?: number) =>
  max === undefined ? `${current}` : `${current} / ${max}`

/** Announcement level: 0 = below 90% of max, 1 = near the limit, 2 = at it. */
export const countLevel = (current: number, max: number) =>
  current >= max ? 2 : current >= max * 0.9 ? 1 : 0
