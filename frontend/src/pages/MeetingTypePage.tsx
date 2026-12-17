import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { apiError } from '../api/errors'
import type { AvailableSlot, MeetingType } from '../api/generated'
import BookingFlow from '../components/BookingFlow'

type State =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error' }
  | { status: 'ready'; type: MeetingType; slots: AvailableSlot[] }

function MeetingTypePage() {
  const { id } = useParams()
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    const meetingTypeId = Number(id)
    Promise.all([
      api.meetingTypesRead({ id: meetingTypeId }),
      api.slotsList({ meetingTypeId }),
    ])
      .then(
        ([type, slots]) =>
          active && setState({ status: 'ready', type: type.data, slots: slots.data }),
      )
      .catch((error) => {
        if (!active) return
        setState({ status: apiError(error)?.status === 404 ? 'notFound' : 'error' })
      })
    return () => {
      active = false
    }
  }, [id])

  return (
    <main className="page">
      {state.status === 'loading' && <p>Загрузка…</p>}
      {state.status === 'notFound' && (
        <>
          <h1>Тип встречи не найден</h1>
          <p>Возможно, ссылка устарела.</p>
        </>
      )}
      {state.status === 'error' && (
        <p role="alert">Не удалось загрузить тип встречи. Попробуйте обновить страницу.</p>
      )}
      {state.status === 'ready' && (
        <>
          <h1>{state.type.name}</h1>
          <p className="lead">
            {state.type.durationMinutes} мин
            {state.type.description && ` · ${state.type.description}`}
          </p>
          <BookingFlow key={state.type.id} type={state.type} initialSlots={state.slots} />
        </>
      )}
      <Link className="link" to="/meeting-types">
        К списку типов встреч
      </Link>
    </main>
  )
}

export default MeetingTypePage
