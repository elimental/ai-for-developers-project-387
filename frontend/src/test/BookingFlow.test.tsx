import { fireEvent, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, vi } from 'vitest'
import App from '../App'
import { server } from './server'

const consult = { id: 2, name: 'Консультация', description: '', durationMinutes: 60 }
const nine = { startTime: '2030-01-08T06:00:00Z', endTime: '2030-01-08T07:00:00Z' }
const ten = { startTime: '2030-01-08T07:00:00Z', endTime: '2030-01-08T08:00:00Z' }

const booking = {
  id: 1,
  meetingTypeId: 2,
  meetingTypeName: 'Консультация',
  guestName: 'Аня',
  guestEmail: 'anna@example.com',
  topic: 'Обсуждение бюджета',
  startTime: nine.startTime,
  endTime: nine.endTime,
}

function renderType() {
  render(
    <MemoryRouter initialEntries={['/meeting-types/2']}>
      <App />
    </MemoryRouter>,
  )
}

/** Ответы слотов по порядку вызовов: первый — при открытии страницы, следующие — при перезапросе. */
function mockSlots(...responses: (typeof nine)[][]) {
  let call = 0
  server.use(
    http.get('/api/meeting-types/2', () => HttpResponse.json(consult)),
    http.get('/api/meeting-types/2/slots', () => {
      const response = responses[Math.min(call, responses.length - 1)]
      call += 1
      return HttpResponse.json(response)
    }),
  )
}

async function pickNineAndOpenForm() {
  fireEvent.click(await screen.findByRole('button', { name: '09:00' }))
  await screen.findByRole('heading', { name: 'Ваши данные' })
}

function fillForm(name: string, email: string, topic = 'Обсуждение бюджета') {
  fireEvent.change(screen.getByLabelText('Имя'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/^Тема/), { target: { value: topic } })
}

describe('Бронирование гостем', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date('2030-01-07T12:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('кнопка отправки неактивна, пока имя или email пусты', async () => {
    mockSlots([nine])
    renderType()
    await pickNineAndOpenForm()

    const submit = screen.getByRole('button', { name: 'Забронировать' })
    expect(submit).toBeDisabled()

    fillForm('Аня', '')
    expect(submit).toBeDisabled()

    fillForm('', 'anna@example.com')
    expect(submit).toBeDisabled()

    fillForm('Аня', 'anna@example.com')
    expect(submit).toBeEnabled()
  })

  it('отправляет тип, имя, email и startTime выбранного слота в UTC; затем показывает подтверждение', async () => {
    let sent: unknown
    mockSlots([nine, ten])
    server.use(
      http.post('/api/bookings', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(booking, { status: 201 })
      }),
    )
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'anna@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

    expect(await screen.findByRole('heading', { name: 'Вы записаны' })).toBeInTheDocument()
    expect(sent).toEqual({
      meetingTypeId: 2,
      guestName: 'Аня',
      guestEmail: 'anna@example.com',
      topic: 'Обсуждение бюджета',
      startTime: '2030-01-08T06:00:00Z',
    })
    expect(screen.getByText('Консультация', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(/8 января, 09:00–10:00 МСК/)).toBeInTheDocument()
    expect(screen.getByText('Аня')).toBeInTheDocument()
    expect(screen.getByText('anna@example.com')).toBeInTheDocument()
    expect(screen.getByText('Обсуждение бюджета')).toBeInTheDocument()
  })

  it('«Забронировать ещё» возвращает к выбору слота', async () => {
    mockSlots([nine, ten], [ten])
    server.use(http.post('/api/bookings', () => HttpResponse.json(booking, { status: 201 })))
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'anna@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))
    await screen.findByRole('heading', { name: 'Вы записаны' })

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать ещё' }))

    expect(await screen.findByRole('heading', { name: 'Выберите время' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '10:00' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '09:00' })).not.toBeInTheDocument()
  })

  it('409: возврат к выбору слота с баннером, слоты перезапрошены, имя и email сохранены', async () => {
    mockSlots([nine, ten], [ten])
    server.use(
      http.post('/api/bookings', () =>
        HttpResponse.json(
          { code: 'SLOT_TAKEN', message: 'Это время только что заняли' },
          { status: 409 },
        ),
      ),
    )
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'anna@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

    expect(
      await screen.findByText('Это время только что заняли. Выберите другое.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Выберите время' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '09:00' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '10:00' }))
    expect(await screen.findByLabelText('Имя')).toHaveValue('Аня')
    expect(screen.getByLabelText('Email')).toHaveValue('anna@example.com')
  })

  it('400 с fieldErrors показывает ошибки у полей формы', async () => {
    mockSlots([nine])
    server.use(
      http.post('/api/bookings', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'Некорректные данные запроса',
            fieldErrors: [{ field: 'guestEmail', message: 'Неверный формат' }],
          },
          { status: 400 },
        ),
      ),
    )
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'bad')

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

    expect(await screen.findByText('Неверный формат')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ваши данные' })).toBeInTheDocument()
  })

  it('во время запроса кнопка показывает «Бронируем…»', async () => {
    mockSlots([nine])
    server.use(http.post('/api/bookings', () => new Promise(() => {})))
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'anna@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

    expect(await screen.findByRole('button', { name: 'Бронируем…' })).toBeDisabled()
  })

  it('тема из пробелов или пустая: ошибка в форме, кнопка неактивна, запрос не уходит', async () => {
    let requests = 0
    mockSlots([nine])
    server.use(
      http.post('/api/bookings', () => {
        requests += 1
        return HttpResponse.json(booking, { status: 201 })
      }),
    )
    renderType()
    await pickNineAndOpenForm()
    const submit = screen.getByRole('button', { name: 'Забронировать' })

    fillForm('Аня', 'anna@example.com', '')
    expect(submit).toBeDisabled()

    fillForm('Аня', 'anna@example.com', '    ')
    expect(submit).toBeDisabled()
    expect(screen.getByText('Тема не может состоять из одних пробелов')).toBeInTheDocument()
    fireEvent.submit(screen.getByRole('button', { name: 'Забронировать' }).closest('form')!)
    expect(requests).toBe(0)
  })

  it('лимит темы 50 символов: 50 допустимо, 51 — ошибка; пробелы по краям не считаются', async () => {
    mockSlots([nine])
    renderType()
    await pickNineAndOpenForm()
    const submit = screen.getByRole('button', { name: 'Забронировать' })
    expect(screen.getByText('Тема встречи: до 50 символов')).toBeInTheDocument()

    fillForm('Аня', 'anna@example.com', 'т'.repeat(51))
    expect(submit).toBeDisabled()
    expect(screen.getByText(/Тема не длиннее 50 символов/)).toBeInTheDocument()

    fillForm('Аня', 'anna@example.com', 'т'.repeat(50))
    expect(submit).toBeEnabled()

    fillForm('Аня', 'anna@example.com', `  ${'т'.repeat(50)}  `)
    expect(submit).toBeEnabled()
  })

  it('отправляет тему без пробелов по краям', async () => {
    let sent: { topic?: string } = {}
    mockSlots([nine])
    server.use(
      http.post('/api/bookings', async ({ request }) => {
        sent = (await request.json()) as { topic?: string }
        return HttpResponse.json(booking, { status: 201 })
      }),
    )
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'anna@example.com', '  Бюджет  ')

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

    await screen.findByRole('heading', { name: 'Вы записаны' })
    expect(sent.topic).toBe('Бюджет')
  })

  it('400 по теме от сервера показывается у поля', async () => {
    mockSlots([nine])
    server.use(
      http.post('/api/bookings', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'Некорректные данные запроса',
            fieldErrors: [{ field: 'topic', message: 'Тема должна содержать от 1 до 50 символов' }],
          },
          { status: 400 },
        ),
      ),
    )
    renderType()
    await pickNineAndOpenForm()
    fillForm('Аня', 'anna@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Забронировать' }))

    expect(
      await screen.findByText('Тема должна содержать от 1 до 50 символов'),
    ).toBeInTheDocument()
  })
})
