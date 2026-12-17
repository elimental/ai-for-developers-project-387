import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { apiError, fieldErrorMap } from '../api/errors'
import type { MeetingType } from '../api/generated'

const DURATIONS = [30, 60, 90, 120, 180, 240]

function MeetingTypesTab() {
  const [types, setTypes] = useState<MeetingType[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(DURATIONS[0])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    api
      .meetingTypesList()
      .then((response) => active && setTypes(response.data))
      .catch(() => active && setLoadFailed(true))
    return () => {
      active = false
    }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    setFormError(null)
    try {
      const response = await api.meetingTypesCreate({
        createMeetingTypeRequest: { name, description, durationMinutes },
      })
      setTypes((current) => [...(current ?? []), response.data])
      setName('')
      setDescription('')
      setDurationMinutes(DURATIONS[0])
    } catch (error) {
      const body = apiError(error)
      if (body?.status === 400) {
        setErrors(fieldErrorMap(body))
        if (!body.fieldErrors?.length) setFormError(body.message)
      } else {
        setFormError('Не удалось создать тип встречи. Попробуйте ещё раз.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="split">
      <form onSubmit={submit} noValidate>
        <h2>Новый тип встречи</h2>
        <label className="field">
          Название
          <input value={name} onChange={(e) => setName(e.target.value)} />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </label>
        <label className="field">
          Описание
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </label>
        <label className="field">
          Длительность
          <select
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
          >
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} мин
              </option>
            ))}
          </select>
          {errors.durationMinutes && (
            <span className="field-error">{errors.durationMinutes}</span>
          )}
        </label>
        {formError && <p role="alert">{formError}</p>}
        <button className="button" type="submit" disabled={submitting}>
          Создать тип
        </button>
      </form>

      <section aria-labelledby="types-list">
        <h2 id="types-list">Созданные типы</h2>
        {loadFailed && <p role="alert">Не удалось загрузить типы встреч.</p>}
        {types && types.length === 0 && <p>Типов встреч пока нет.</p>}
        {types && types.length > 0 && (
          <ul className="plain-list">
            {types.map((type) => (
              <li key={type.id}>
                <strong>{type.name}</strong>, {type.durationMinutes} мин
                {type.description && <div>{type.description}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default MeetingTypesTab
