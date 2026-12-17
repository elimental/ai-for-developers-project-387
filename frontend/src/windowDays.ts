import { dayKey } from './time'

const WINDOW_DAYS = 14

/**
 * Рабочие дни Окна записи («завтра» и ещё 13 календарных дней, без сб и вс) в виде ключей «YYYY-MM-DD» по МСК.
 * Окно считается по часам браузера; сервер отдаёт только свободные слоты.
 */
export function windowDays(now: Date = new Date()): string[] {
  const [year, month, day] = dayKey(now.toISOString()).split('-').map(Number)
  const days: string[] = []
  for (let offset = 1; offset <= WINDOW_DAYS; offset++) {
    const date = new Date(Date.UTC(year, month - 1, day + offset))
    const weekday = date.getUTCDay()
    if (weekday !== 0 && weekday !== 6) days.push(date.toISOString().slice(0, 10))
  }
  return days
}

/** День недели по ключу «YYYY-MM-DD»: пн = 0 … вс = 6. */
export function weekdayIndex(key: string): number {
  return (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7
}
