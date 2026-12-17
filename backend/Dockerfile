FROM maven:3.10.2-eclipse-temurin-21 AS build
WORKDIR /build
# Copy the API contract first (needed by openapi-generator during mvn package)
COPY openapi.yaml openapi.yaml
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
WORKDIR /build/backend
RUN mvn -B package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/backend/target/calendar-*.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]
