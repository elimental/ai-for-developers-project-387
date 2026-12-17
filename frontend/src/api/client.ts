import { Configuration, DefaultApi } from './generated'

/** Клиент API. В dev и в Docker запросы к бэкенду идут через префикс /api. */
export const api = new DefaultApi(new Configuration({ basePath: '/api' }))
