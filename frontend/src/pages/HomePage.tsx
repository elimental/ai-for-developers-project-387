import { Link } from 'react-router-dom'

function HomePage() {
  return (
    <main className="page">
      <h1>Календарь звонков</h1>
      <p className="lead">
        Запишитесь на встречу в удобное свободное время: выберите тип встречи,
        время и оставьте контакты
      </p>

      <section aria-labelledby="how-it-works">
        <h2 id="how-it-works">Как это работает</h2>
        <ol className="steps">
          <li>Выберите тип встречи</li>
          <li>Выберите свободное время</li>
          <li>Укажите имя и email</li>
        </ol>
      </section>

      <Link className="button" to="/meeting-types">
        Выбрать тип встречи
      </Link>
    </main>
  )
}

export default HomePage
