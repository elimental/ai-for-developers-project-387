import { expect, test } from '@playwright/test'

// Негативный и соседний сценарии темы встречи (спецификация #3).
// Негативный: пустая тема, тема из пробелов и тема в 51 символ не дают создать Бронирование —
// ни через форму Гостя, ни напрямую через API. Соседний: ровно 50 символов допустимы.
test('тема встречи: некорректная отклоняется, ровно 50 символов проходят', async ({ page, request }) => {
  const stamp = Date.now()
  const typeName = `E2E Тема ${stamp}`
  const guestEmail = `topic.${stamp}@example.com`
  const topic50 = 'Т'.repeat(50)

  const created = await request.post('/api/meeting-types', {
    data: { name: typeName, description: 'Сквозной тест темы', durationMinutes: 30 },
  })
  expect(created.status()).toBe(201)
  const typeId = (await created.json()).id
  const slots = await (await request.get(`/api/meeting-types/${typeId}/slots`)).json()

  // Сервер: без поля, пустая, из пробелов и 51 символ → 400; Бронирование не создаётся.
  const base = { meetingTypeId: typeId, guestName: 'Аня', guestEmail, startTime: slots[0].startTime }
  for (const topic of [undefined, '', '   ', 'Т'.repeat(51)]) {
    const response = await request.post('/api/bookings', { data: { ...base, topic } })
    expect(response.status(), `тема: ${JSON.stringify(topic)}`).toBe(400)
  }
  const afterRejected = await (await request.get('/api/bookings')).json()
  expect(afterRejected.filter((b: { guestEmail: string }) => b.guestEmail === guestEmail)).toHaveLength(0)

  // Форма Гостя
  await page.goto(`/meeting-types/${typeId}`)
  await page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first().click()
  await page.getByLabel('Имя').fill('Аня')
  await page.getByLabel('Email').fill(guestEmail)
  const submit = page.getByRole('button', { name: 'Забронировать', exact: true })

  await page.getByLabel('Тема').fill('   ')
  await expect(page.getByText('Тема не может состоять из одних пробелов')).toBeVisible()
  await expect(submit).toBeDisabled()

  await page.getByLabel('Тема').fill('Т'.repeat(51))
  await expect(page.getByText(/Тема не длиннее 50 символов/)).toBeVisible()
  await expect(submit).toBeDisabled()

  // Соседний сценарий: ровно 50 символов допустимы, тема видна на подтверждении.
  await page.getByLabel('Тема').fill(topic50)
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page.getByRole('heading', { name: 'Вы записаны' })).toBeVisible()
  await expect(page.getByText(topic50)).toBeVisible()

  const final = await (await request.get('/api/bookings')).json()
  const mine = final.filter((b: { guestEmail: string }) => b.guestEmail === guestEmail)
  expect(mine).toHaveLength(1)
  expect(mine[0].topic).toBe(topic50)
})
