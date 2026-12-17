import { fireEvent, render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { server } from './server'

const intro = { id: 1, name: 'Знакомство', description: '', durationMinutes: 30 }

function renderAdmin() {
  server.use(http.get('/api/bookings', () => HttpResponse.json([])))
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <App />
    </MemoryRouter>,
  )
}

async function openTypesTab() {
  fireEvent.click(screen.getByRole('tab', { name: 'Типы встреч' }))
  await screen.findByRole('heading', { name: 'Новый тип встречи' })
}

describe('Админка: вкладки', () => {
  it('открывается на вкладке «Встречи»', () => {
    renderAdmin()

    expect(screen.getByRole('tab', { name: 'Встречи', selected: true })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Типы встреч', selected: false })).toBeInTheDocument()
  })

  it('переключение на «Типы встреч» показывает форму и список созданных типов', async () => {
    server.use(http.get('/api/meeting-types', () => HttpResponse.json([intro])))
    renderAdmin()

    await openTypesTab()

    expect(screen.getByLabelText('Название')).toBeInTheDocument()
    expect(screen.getByLabelText('Описание')).toBeInTheDocument()
    expect(screen.getByLabelText('Длительность')).toBeInTheDocument()
    const list = await screen.findByRole('list')
    expect(within(list).getByText('Знакомство')).toBeInTheDocument()
  })
})

describe('Админка: создание типа встречи', () => {
  it('отправляет введённые поля, новый тип появляется в списке', async () => {
    let sent: unknown
    server.use(
      http.get('/api/meeting-types', () => HttpResponse.json([])),
      http.post('/api/meeting-types', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(
          { id: 5, name: 'Консультация', description: 'Разбор задачи', durationMinutes: 90 },
          { status: 201 },
        )
      }),
    )
    renderAdmin()
    await openTypesTab()

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Консультация' } })
    fireEvent.change(screen.getByLabelText('Описание'), { target: { value: 'Разбор задачи' } })
    fireEvent.change(screen.getByLabelText('Длительность'), { target: { value: '90' } })
    fireEvent.click(screen.getByRole('button', { name: 'Создать тип' }))

    const list = await screen.findByRole('list')
    expect(within(list).getByText('Консультация')).toBeInTheDocument()
    expect(sent).toEqual({ name: 'Консультация', description: 'Разбор задачи', durationMinutes: 90 })
  })

  it('длительность выбирается из фиксированного набора', async () => {
    server.use(http.get('/api/meeting-types', () => HttpResponse.json([])))
    renderAdmin()
    await openTypesTab()

    const options = within(screen.getByLabelText('Длительность')).getAllByRole('option')

    expect(options.map((option) => option.textContent)).toEqual([
      '30 мин',
      '60 мин',
      '90 мин',
      '120 мин',
      '180 мин',
      '240 мин',
    ])
  })

  it('ошибки 400 с fieldErrors показываются у нужных полей', async () => {
    server.use(
      http.get('/api/meeting-types', () => HttpResponse.json([])),
      http.post('/api/meeting-types', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'Некорректные данные запроса',
            fieldErrors: [{ field: 'name', message: 'Название не может быть пустым' }],
          },
          { status: 400 },
        ),
      ),
    )
    renderAdmin()
    await openTypesTab()

    fireEvent.click(screen.getByRole('button', { name: 'Создать тип' }))

    const nameField = screen.getByLabelText('Название').closest('label')!
    expect(await within(nameField).findByText('Название не может быть пустым')).toBeInTheDocument()
  })
})
