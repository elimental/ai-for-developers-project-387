#!/bin/sh
# Ждёт, пока через фронтенд (nginx → /api → бэкенд → БД) станет доступен API.
URL="${E2E_BASE_URL:-http://localhost:5173}/api/meeting-types"
for i in $(seq 1 90); do
  if curl -sf "$URL" >/dev/null; then
    echo "Стек готов: $URL"
    exit 0
  fi
  sleep 2
done
echo "Стек не поднялся за 180 секунд: $URL" >&2
exit 1
