import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { apiError, fieldErrorMap } from '../api/errors'
import type { AvailableSlot, Booking, MeetingType } from '../api/generated'
import { formatDay, formatTime } from '../time'
import SlotPicker from './SlotPicker'

type Props = {
  type: MeetingType
  initialSlots: AvailableSlot[]
}

type Step =
  | { name: 'pick' }
  | { name: 'form'; slot: AvailableSlot }
  | { name: 'done'; booking: Booking }

const SLOT_TAKEN_BANNER = 'Это время только что заняли. Выберите другое.'

/** Выбор слота → форма → подтверждение; при 409 возврат к слотам с баннером. */
function BookingFlow({ type, initialSlots }: Props) {
  const [slots, setSlots] = useState(initialSlots)
  const [slotsVersion, setSlotsVersion] = useState(0)
  const [step, setStep] = useState<Step>({ name: 'pick' })
  const [banner, setBanner] = useState<string | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [topic, setTopic] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function reloadSlots() {
    try {
      const response = await api.slotsList({ meetingTypeId: type.id })
      setSlots(response.data)
    } catch {
      // оставляем прежний список: Гость увидит конфликт при следующей попытке
    }
    setSlotsVersion((version) => version + 1)
  }

  function backToPicking() {
    setErrors({})
    setFormError(null)
    setStep({ name: 'pick' })
  }

  async function submit(event: FormEvent, slot: AvailableSlot) {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    setFormError(null)
    try {
      const response = await api.bookingsCreate({
        createBookingRequest: {
          meetingTypeId: type.id,
          guestName,
          guestEmail,
          topic: topic.trim(),
          startTime: slot.startTime,
        },
      })
      setBanner(null)
      setStep({ name: 'done', booking: response.data })
    } catch (error) {
      const body = apiError(error)
      if (body?.status === 409) {
        await reloadSlots()
        setBanner(SLOT_TAKEN_BANNER)
        setStep({ name: 'pick' })
      } else if (body?.status === 400) {
        const fieldErrors = fieldErrorMap(body)
        setErrors(fieldErrors)
        if (!body.fieldErrors?.length || fieldErrors.startTime) {
          setFormError(fieldErrors.startTime ?? body.message)
        }
      } else {
        setFormError('Не удалось создать бронирование. Попробуйте ещё раз.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function bookAnother() {
    setBanner(null)
    await reloadSlots()
    setStep({ name: 'pick' })
  }

  if (step.name === 'done') {
    const { booking } = step
    return (
      <section aria-labelledby="confirmation">
        <h2 id="confirmation">Вы записаны</h2>
        <dl className="summary">
          <dt>Тип встречи</dt>
          <dd>{booking.meetingTypeName}</dd>
          <dt>Когда</dt>
          <dd>
            {formatDay(booking.startTime)}, {formatTime(booking.startTime)}–
            {formatTime(booking.endTime)} МСК
          </dd>
          <dt>Имя</dt>
          <dd>{booking.guestName}</dd>
          <dt>Email</dt>
          <dd>{booking.guestEmail}</dd>
          <dt>Тема</dt>
          <dd>{booking.topic}</dd>
        </dl>
        <button className="button" type="button" onClick={bookAnother}>
          Забронировать ещё
        </button>
      </section>
    )
  }

  if (step.name === 'form') {
    const { slot } = step
    const canSubmit = guestName.trim() !== '' && guestEmail.trim() !== '' && !submitting
    return (
      <form onSubmit={(event) => submit(event, slot)} noValidate>
        <h2>Ваши данные</h2>
        <p className="selected">
          Выбрано: {formatDay(slot.startTime)}, {formatTime(slot.startTime)} МСК{' '}
          <button className="link-button" type="button" onClick={backToPicking}>
            Выбрать другое время
          </button>
        </p>
        <label className="field">
          Имя
          <input value={guestName} onChange={(e) => setGuestName(e.target.value)} />
          {errors.guestName && <span className="field-error">{errors.guestName}</span>}
        </label>
        <label className="field">
          Email
          <input
            type="email"
            value={guestEmail}
            onChange={(e) => setGuestEmail(e.target.value)}
          />
          {errors.guestEmail && <span className="field-error">{errors.guestEmail}</span>}
        </label>
        <label className="field">
          Тема
          <input value={topic} onChange={(e) => setTopic(e.target.value)} />
          {errors.topic && <span className="field-error">{errors.topic}</span>}
        </label>
        {formError && <p role="alert">{formError}</p>}
        <button className="button" type="submit" disabled={!canSubmit}>
          {submitting ? 'Бронируем…' : 'Забронировать'}
        </button>
      </form>
    )
  }

  return (
    <section aria-labelledby="pick-time">
      <h2 id="pick-time">Выберите время</h2>
      {banner && <p role="alert" className="banner">{banner}</p>}
      <SlotPicker
        key={slotsVersion}
        slots={slots}
        onPick={(slot) => setStep({ name: 'form', slot })}
      />
    </section>
  )
}

export default BookingFlow
