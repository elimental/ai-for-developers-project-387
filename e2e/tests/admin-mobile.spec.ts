import { expect, test } from '@playwright/test'

// На узком экране список встреч Владельца не должен расширять страницу:
// длинный email остаётся в пределах экрана, горизонтального скролла нет.
test.use({ viewport: { width: 375, height: 812 } })

test('список встреч владельца помещается в экран 375 px', async ({ page, request }) => {
  const stamp = Date.now()
  const typeName = `E2E Мобильный ${stamp}`
  const guestName = `Мобильный гость ${stamp}`
  const guestEmail = `very.long.guest.email.address.${stamp}@some-long-example-domain.example.com`

  // Подготовка: тип встречи и бронирование с длинным email через API.
  const created = await request.post('/api/meeting-types', {
    data: { name: typeName, description: 'Мобильный тест', durationMinutes: 30 },
  })
  expect(created.status()).toBe(201)
  const { id } = await created.json()

  const slots = await (await request.get(`/api/meeting-types/${id}/slots`)).json()
  expect(slots.length).toBeGreaterThan(0)
  const booked = await request.post('/api/bookings', {
    data: { meetingTypeId: id, guestName, guestEmail, topic: 'Тема', startTime: slots[0].startTime },
  })
  expect(booked.status()).toBe(201)

  await page.goto('/admin')
  const row = page.getByRole('row').filter({ hasText: guestName })
  await expect(row).toBeVisible()

  // Страница не шире экрана.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)

  // Email целиком внутри экрана.
  const email = row.getByText(guestEmail)
  await expect(email).toBeVisible()
  const box = (await email.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(375)
})
