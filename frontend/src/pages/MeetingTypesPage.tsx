import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { MeetingType } from '../api/generated'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; types: MeetingType[] }

function MeetingTypesPage() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let active = true
    api
      .meetingTypesList()
      .then((response) => active && setState({ status: 'ready', types: response.data }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="page">
      <h1>Типы встреч</h1>
      {state.status === 'loading' && <p>Загрузка…</p>}
      {state.status === 'error' && (
        <p role="alert">Не удалось загрузить типы встреч. Попробуйте обновить страницу.</p>
      )}
      {state.status === 'ready' && state.types.length === 0 && (
        <p>Пока нет типов встреч, на которые можно записаться.</p>
      )}
      {state.status === 'ready' && state.types.length > 0 && (
        <ul className="cards">
          {state.types.map((type) => (
            <li key={type.id}>
              <Link className="card" to={`/meeting-types/${type.id}`}>
                <span className="card-title">{type.name}</span>
                <span className="card-meta">{type.durationMinutes} мин</span>
                {type.description && <span className="card-text">{type.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link className="link" to="/">
        На главную
      </Link>
    </main>
  )
}

export default MeetingTypesPage
