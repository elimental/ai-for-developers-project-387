import { fireEvent, render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { server } from './server'

const anna = {
  id: 1,
  meetingTypeId: 2,
  meetingTypeName: 'Консультация',
  guestName: 'Анна',
  guestEmail: 'anna@example.com',
  topic: 'Бюджет',
  startTime: '2030-01-08T06:00:00Z',
  endTime: '2030-01-08T07:00:00Z',
}
const boris = {
  id: 2,
  meetingTypeId: 1,
  meetingTypeName: 'Знакомство',
  guestName: 'Борис',
  guestEmail: 'boris@example.com',
  topic: 'Найм',
  startTime: '2030-01-08T09:30:00Z',
  endTime: '2030-01-08T10:00:00Z',
}

function renderAdmin() {
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <App />
    </MemoryRouter>,
  )
}

describe('Админка: вкладка «Встречи»', () => {
  it('показывает таблицу: когда (МСК), тип, тема, гость, email; число в заголовке совпадает со строками', async () => {
    server.use(http.get('/api/bookings', () => HttpResponse.json([anna, boris])))
    renderAdmin()

    expect(
      await screen.findByRole('heading', { name: 'Предстоящие встречи (2)' }),
    ).toBeInTheDocument()
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    const first = within(rows[0]).getAllByRole('cell').map((cell) => cell.textContent)
    expect(first[0]).toMatch(/8 января, 09:00–10:00/)
    expect(first.slice(1)).toEqual(['Консультация', 'Бюджет', 'Анна', 'anna@example.com'])
    const second = within(rows[1]).getAllByRole('cell').map((cell) => cell.textContent)
    expect(second[0]).toMatch(/8 января, 12:30–13:00/)
  })

  it('пустой ответ — «Пока нет встреч»', async () => {
    server.use(http.get('/api/bookings', () => HttpResponse.json([])))
    renderAdmin()

    expect(await screen.findByText('Пока нет встреч')).toBeInTheDocument()
  })

  it('по умолчанию запрос без includePast, с флажком — includePast=true и прошедшие появляются', async () => {
    const requests: (string | null)[] = []
    server.use(
      http.get('/api/bookings', ({ request }) => {
        const includePast = new URL(request.url).searchParams.get('includePast')
        requests.push(includePast)
        return HttpResponse.json(includePast === 'true' ? [anna, boris] : [boris])
      }),
    )
    renderAdmin()
    await screen.findByRole('heading', { name: 'Предстоящие встречи (1)' })
    expect(requests).toEqual([null])

    fireEvent.click(screen.getByRole('checkbox', { name: 'показать прошедшие' }))

    expect(await screen.findByText('Анна')).toBeInTheDocument()
    expect(requests).toEqual([null, 'true'])
  })
})
