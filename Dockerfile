# Единый образ приложения: собранный фронтенд раздаётся Spring Boot-бэкендом.
# Без внешних зависимостей: БД — in-memory H2 (профиль standalone), порт берётся из PORT.

# ── 1. Фронтенд ────────────────────────────────────────────────────────────────
FROM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── 2. Бэкенд (+ статика фронтенда внутри jar) ─────────────────────────────────
FROM maven:3.10.2-eclipse-temurin-21 AS backend
WORKDIR /build
# Контракт нужен openapi-generator при сборке бэкенда
COPY openapi.yaml openapi.yaml
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
COPY --from=frontend /app/dist backend/src/main/resources/static
WORKDIR /build/backend
RUN mvn -B package -DskipTests

# ── 3. Рантайм ─────────────────────────────────────────────────────────────────
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=backend /build/backend/target/calendar-*.jar app.jar

ENV SPRING_PROFILES_ACTIVE=standalone \
    PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+UseSerialGC -XX:TieredStopAtLevel=1"

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
