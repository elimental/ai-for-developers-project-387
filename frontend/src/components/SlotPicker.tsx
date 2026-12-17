import { useState } from 'react'
import type { AvailableSlot } from '../api/generated'
import { dayKey, formatDay, formatTime } from '../time'
import { weekdayIndex, windowDays } from '../windowDays'

type Props = {
  slots: AvailableSlot[]
  onPick: (slot: AvailableSlot) => void
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт']

/** Сетка недель пн–пт по Окну записи и время выбранного дня (МСК). */
function SlotPicker({ slots, onPick }: Props) {
  const days = windowDays()
  const byDay = new Map<string, AvailableSlot[]>()
  for (const slot of slots) {
    const key = dayKey(slot.startTime)
    byDay.set(key, [...(byDay.get(key) ?? []), slot])
  }
  const firstWithSlots = days.find((day) => byDay.has(day)) ?? [...byDay.keys()].sort()[0]
  const [selectedDay, setSelectedDay] = useState<string | undefined>(firstWithSlots)

  // Дни, пришедшие от API, но не попавшие в окно по часам браузера, всё равно показываем.
  const allDays = [...new Set([...days, ...byDay.keys()])].sort()
  const weeks: (string | null)[][] = []
  for (const day of allDays) {
    const index = weekdayIndex(day)
    if (index > 4) continue
    if (weeks.length === 0 || index === 0) weeks.push([null, null, null, null, null])
    weeks[weeks.length - 1][index] = day
  }

  if (slots.length === 0) return <p>Свободного времени нет.</p>

  const selectedSlots = selectedDay ? (byDay.get(selectedDay) ?? []) : []

  return (
    <div className="slot-picker">
      <p className="hint">Свободное время на ближайшие 14 дней (будни, 09:00–18:00 МСК)</p>
      <div className="split">
        <div>
          <div className="week week-head">
            {WEEKDAYS.map((name) => (
              <div key={name}>{name}</div>
            ))}
          </div>
          {weeks.map((week, weekIndex) => (
            <div className="week" key={weekIndex}>
              {week.map((day, index) => {
                if (!day) return <div key={index} />
                const count = byDay.get(day)?.length ?? 0
                const label = `${formatDay(`${day}T12:00:00+03:00`)} — ${count > 0 ? `${count} св.` : 'занято'}`
                return (
                  <button
                    key={day}
                    type="button"
                    className={`day ${selectedDay === day ? 'day-selected' : ''}`}
                    aria-label={label}
                    aria-pressed={selectedDay === day}
                    disabled={count === 0}
                    onClick={() => setSelectedDay(day)}
                  >
                    <b>{Number(day.slice(8))}</b>
                    <small>{count > 0 ? `${count} св.` : 'занято'}</small>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <div>
          <h3>{selectedDay ? formatDay(`${selectedDay}T12:00:00+03:00`) : 'Выберите день'}</h3>
          <div className="times">
            {selectedSlots.map((slot) => (
              <button
                key={slot.startTime}
                type="button"
                className="time"
                onClick={() => onPick(slot)}
              >
                {formatTime(slot.startTime)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SlotPicker
