import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Booking } from '../api/generated'
import { formatDay, formatTime } from '../time'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; bookings: Booking[] }

function MeetingsTab() {
  const [includePast, setIncludePast] = useState(false)
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    api
      .bookingsList({ includePast: includePast ? true : undefined })
      .then((response) => active && setState({ status: 'ready', bookings: response.data }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [includePast])

  return (
    <section aria-labelledby="meetings-title">
      {state.status === 'ready' ? (
        <h2 id="meetings-title">
          {includePast ? 'Все встречи' : 'Предстоящие встречи'} ({state.bookings.length})
        </h2>
      ) : (
        <h2 id="meetings-title">{includePast ? 'Все встречи' : 'Предстоящие встречи'}</h2>
      )}
      <label className="checkbox">
        <input
          type="checkbox"
          checked={includePast}
          onChange={(e) => setIncludePast(e.target.checked)}
        />
        показать прошедшие
      </label>
      {state.status === 'loading' && <p>Загрузка…</p>}
      {state.status === 'error' && <p role="alert">Не удалось загрузить встречи.</p>}
      {state.status === 'ready' && state.bookings.length === 0 && <p>Пока нет встреч</p>}
      {state.status === 'ready' && state.bookings.length > 0 && (
        <table className="meetings">
          <thead>
            <tr>
              <th>Когда</th>
              <th>Тип</th>
              <th>Тема</th>
              <th>Гость</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {state.bookings.map((booking) => (
              <tr key={booking.id}>
                <td data-label="Когда">
                  {formatDay(booking.startTime)}, {formatTime(booking.startTime)}–
                  {formatTime(booking.endTime)}
                </td>
                <td data-label="Тип">{booking.meetingTypeName}</td>
                <td data-label="Тема">{booking.topic}</td>
                <td data-label="Гость">{booking.guestName}</td>
                <td data-label="Email">{booking.guestEmail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default MeetingsTab
