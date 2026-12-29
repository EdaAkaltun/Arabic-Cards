// The study day starts at `startHour` local time (default 4 am, like Anki),
// so studying at 1 am still counts for the day before.

const pad = (n: number) => String(n).padStart(2, '0')

/** The study day a moment belongs to, as 'YYYY-MM-DD' (local time). */
export function studyDayKey(date: Date, startHour = 4): string {
  const d = new Date(date.getTime())
  d.setHours(d.getHours() - startHour)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** When the study day containing `date` began. */
export function studyDayStart(date: Date, startHour = 4): Date {
  const d = new Date(date.getTime())
  if (d.getHours() < startHour) d.setDate(d.getDate() - 1)
  d.setHours(startHour, 0, 0, 0)
  return d
}

/** The keys of the last `n` study days, oldest first, ending with today. */
export function lastStudyDays(now: Date, n: number, startHour = 4): string[] {
  const start = studyDayStart(now, startHour)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(start.getTime())
    d.setDate(d.getDate() - (n - 1 - i))
    d.setHours(startHour + 1) // safely inside that study day
    return studyDayKey(d, startHour)
  })
}
