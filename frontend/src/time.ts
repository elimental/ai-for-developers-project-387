/** Время API — UTC, интерфейс показывает московское время (Europe/Moscow). */
const ZONE = 'Europe/Moscow'

const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const dayFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'long',
})

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** «09:30» в МСК. */
export const formatTime = (iso: string) => timeFormat.format(new Date(iso))

/** «ср, 8 января» в МСК. */
export const formatDay = (iso: string) => dayFormat.format(new Date(iso))

/** Календарная дата в МСК в виде «2030-01-08» — ключ для группировки по дням. */
export const dayKey = (iso: string) => dayKeyFormat.format(new Date(iso))
