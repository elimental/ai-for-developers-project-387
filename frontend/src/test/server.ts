import { setupServer } from 'msw/node'

/** Мок HTTP на границе API: обработчики регистрируются в тестах через server.use(...). */
export const server = setupServer()
