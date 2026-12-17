import { fireEvent, render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, vi } from 'vitest'
import App from '../App'
import { server } from './server'

const consult = { id: 2, name: 'Консультация', description: '', durationMinutes: 60 }

const slot = (startTime: string, endTime: string) => ({ startTime, endTime })

function mockApi(slots: ReturnType<typeof slot>[]) {
  server.use(
    http.get('/api/meeting-types/2', () => HttpResponse.json(consult)),
    http.get('/api/meeting-types/2/slots', () => HttpResponse.json(slots)),
  )
}

function renderType() {
  render(
    <MemoryRouter initialEntries={['/meeting-types/2']}>
      <App />
    </MemoryRouter>,
  )
}

describe('Выбор слота', () => {
  beforeEach(() => {
    // Понедельник 2030-01-07, 15:00 МСК: окно записи — 8–21 января, будни
    vi.setSystemTime(new Date('2030-01-07T12:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('показывает подсказку про окно записи и рабочее время', async () => {
    mockApi([slot('2030-01-08T06:00:00Z', '2030-01-08T07:00:00Z')])
    renderType()

    expect(
      await screen.findByText('Свободное время на ближайшие 14 дней (будни, 09:00–18:00 МСК)'),
    ).toBeInTheDocument()
  })

  it('день со слотами показывает число свободных, день без слотов недоступен, но виден', async () => {
    mockApi([
      slot('2030-01-08T06:00:00Z', '2030-01-08T07:00:00Z'),
      slot('2030-01-08T06:30:00Z', '2030-01-08T07:30:00Z'),
    ])
    renderType()

    const busy = await screen.findByRole('button', { name: /(^|\s)8 января/ })
    expect(busy).toHaveTextContent('2 св.')
    expect(busy).toBeEnabled()

    const empty = screen.getByRole('button', { name: /(^|\s)9 января/ })
    expect(empty).toHaveTextContent('занято')
    expect(empty).toBeDisabled()
  })

  it('предвыбран первый день со слотами; выбор другого дня меняет список времени (МСК)', async () => {
    mockApi([
      slot('2030-01-09T06:00:00Z', '2030-01-09T07:00:00Z'),
      slot('2030-01-10T07:30:00Z', '2030-01-10T08:30:00Z'),
    ])
    renderType()

    expect(await screen.findByRole('button', { name: '09:00' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '10:30' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /(^|\s)9 января/ })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /(^|\s)10 января/ }))

    expect(screen.getByRole('button', { name: '10:30' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '09:00' })).not.toBeInTheDocument()
  })

  it('граница суток: слот 21:30 UTC попадает в следующий день по МСК', async () => {
    mockApi([slot('2030-01-08T21:30:00Z', '2030-01-08T22:30:00Z')])
    renderType()

    expect(await screen.findByRole('button', { name: /(^|\s)9 января/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /(^|\s)8 января/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: '00:30' })).toBeInTheDocument()
  })

  it('выбранный слот запоминается и показывается', async () => {
    mockApi([slot('2030-01-08T06:00:00Z', '2030-01-08T07:00:00Z')])
    renderType()

    fireEvent.click(await screen.findByRole('button', { name: '09:00' }))

    expect(screen.getByText(/Выбрано: .*8 января, 09:00 МСК/)).toBeInTheDocument()
  })

  it('пустой список слотов — «Свободного времени нет»', async () => {
    mockApi([])
    renderType()

    expect(await screen.findByText('Свободного времени нет.')).toBeInTheDocument()
  })

  it('сетка недель включает все будни окна, а выходные не показываются', async () => {
    mockApi([slot('2030-01-08T06:00:00Z', '2030-01-08T07:00:00Z')])
    renderType()
    await screen.findByRole('button', { name: /(^|\s)8 января/ })

    const days = screen
      .getAllByRole('button')
      .filter((button) => button.className.includes('day'))
    expect(days).toHaveLength(10)
    expect(within(days[0]).getByText('8')).toBeInTheDocument()
    expect(within(days[9]).getByText('21')).toBeInTheDocument()
  })
})
