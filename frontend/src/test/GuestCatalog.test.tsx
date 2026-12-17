import { fireEvent, render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { server } from './server'

const intro = { id: 1, name: 'Знакомство', description: 'Первая встреча', durationMinutes: 30 }
const consult = { id: 2, name: 'Консультация', description: '', durationMinutes: 60 }

function renderApp(initialPath: string) {
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
    </MemoryRouter>,
  )
}

describe('Каталог типов встреч', () => {
  it('показывает типы из API: название, длительность, описание', async () => {
    server.use(http.get('/api/meeting-types', () => HttpResponse.json([intro, consult])))
    renderApp('/meeting-types')

    const card = await screen.findByRole('link', { name: /Знакомство/ })
    expect(card).toHaveTextContent('30 мин')
    expect(card).toHaveTextContent('Первая встреча')
    expect(screen.getByRole('link', { name: /Консультация/ })).toHaveTextContent('60 мин')
  })

  it('при пустом списке показывает пустое состояние', async () => {
    server.use(http.get('/api/meeting-types', () => HttpResponse.json([])))
    renderApp('/meeting-types')

    expect(await screen.findByText(/Пока нет типов встреч/)).toBeInTheDocument()
  })

  it('клик по карточке ведёт на страницу типа', async () => {
    server.use(
      http.get('/api/meeting-types', () => HttpResponse.json([intro])),
      http.get('/api/meeting-types/1', () => HttpResponse.json(intro)),
      http.get('/api/meeting-types/1/slots', () => HttpResponse.json([])),
    )
    renderApp('/meeting-types')

    fireEvent.click(await screen.findByRole('link', { name: /Знакомство/ }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Знакомство' }),
    ).toBeInTheDocument()
  })
})

describe('Страница типа встречи', () => {
  it('показывает данные типа, загруженные одним запросом по id', async () => {
    server.use(
      http.get('/api/meeting-types/2', () => HttpResponse.json(consult)),
      http.get('/api/meeting-types/2/slots', () => HttpResponse.json([])),
    )
    renderApp('/meeting-types/2')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Консультация' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/60 мин/)).toBeInTheDocument()
  })

  it('для неизвестного id (404) показывает «не найден»', async () => {
    const notFound = () =>
      HttpResponse.json({ code: 'NOT_FOUND', message: 'Тип встречи не найден' }, { status: 404 })
    server.use(
      http.get('/api/meeting-types/999', notFound),
      http.get('/api/meeting-types/999/slots', notFound),
    )
    renderApp('/meeting-types/999')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Тип встречи не найден' }),
    ).toBeInTheDocument()
  })
})
