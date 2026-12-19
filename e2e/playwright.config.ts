import { defineConfig, devices } from '@playwright/test'

// Тест идёт против запущенного стека (docker compose): браузер → nginx → бэкенд → PostgreSQL.
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  // Один воркер: все тесты делят одну БД, а пересекающиеся Бронирования запрещены (ADR 0001),
  // поэтому параллельные файлы борются за одно и то же свободное время и дают случайный 409.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'ru-RU',
    // E2E_TRACE=on — писать trace и у успешных тестов (браузерная проверка PR, .github/workflows/browser-check.yml).
    trace: (process.env.E2E_TRACE as 'on' | undefined) ?? 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
