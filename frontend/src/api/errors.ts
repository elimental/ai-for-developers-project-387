import { isAxiosError } from 'axios'
import type { ErrorResponse } from './generated'

/** Достаёт тело ошибки API ({ code, message, fieldErrors }) из исключения axios, если оно есть. */
export function apiError(error: unknown): (ErrorResponse & { status: number }) | undefined {
  if (!isAxiosError(error) || !error.response) return undefined
  const data = error.response.data as Partial<ErrorResponse> | undefined
  if (!data || typeof data.code !== 'string') return undefined
  return { ...(data as ErrorResponse), status: error.response.status }
}

/** Ошибки полей формы: имя поля -> сообщение. */
export function fieldErrorMap(error: ErrorResponse | undefined): Record<string, string> {
  const result: Record<string, string> = {}
  for (const item of error?.fieldErrors ?? []) result[item.field] = item.message
  return result
}
