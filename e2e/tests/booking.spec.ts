import { expect, test } from '@playwright/test'

// Основной сценарий: Гость выбирает тип встречи, занимает свободный слот и видит подтверждение,
// а Владелец видит эту встречу в списке на /admin.
test('гость бронирует свободный слот, владелец видит встречу в списке', async ({ page, request }) => {
  // Уникальные данные, чтобы повторные прогоны на одной БД не мешали друг другу.
  const stamp = Date.now()
  const typeName = `E2E Знакомство ${stamp}`
  const guestName = `Аня E2E ${stamp}`
  const guestEmail = `anna.${stamp}@example.com`
  const topic = `Тема E2E ${stamp}`

  // Подготовка: Владелец уже создал тип встречи (создание типа покрыто тестами фронтенда и API).
  const created = await request.post('/api/meeting-types', {
    data: { name: typeName, description: 'Сквозной тест', durationMinutes: 30 },
  })
  expect(created.status()).toBe(201)

  // Гость: каталог → выбор типа
  await page.goto('/meeting-types')
  await page.getByRole('link', { name: new RegExp(typeName) }).click()
  await expect(page.getByRole('heading', { level: 1, name: typeName })).toBeVisible()

  // Календарь: сетка недель с подсказкой; берём первое свободное время предвыбранного дня
  await expect(page.getByText('Свободное время на ближайшие 14 дней')).toBeVisible()
  const firstTime = page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first()
  const time = (await firstTime.textContent())!.trim()
  await firstTime.click()

  // Форма и подтверждение
  await page.getByLabel('Имя').fill(guestName)
  await page.getByLabel('Email').fill(guestEmail)
  await page.getByLabel('Тема').fill(topic)
  await page.getByRole('button', { name: 'Забронировать', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()
  await expect(page.getByText(typeName, { exact: true }).last()).toBeVisible()
  await expect(page.getByText(guestName)).toBeVisible()
  await expect(page.getByText(guestEmail)).toBeVisible()
  await expect(page.getByText(topic)).toBeVisible()
  await expect(page.getByText(new RegExp(`${time}–\\d{2}:\\d{2} МСК`))).toBeVisible()

  // Владелец: вкладка «Встречи» на /admin показывает эту встречу
  await page.goto('/admin')
  const row = page.getByRole('row').filter({ hasText: guestName })
  await expect(row).toBeVisible()
  await expect(row).toContainText(typeName)
  await expect(row).toContainText(guestEmail)
  await expect(row).toContainText(topic)
  await expect(row).toContainText(time)
})
