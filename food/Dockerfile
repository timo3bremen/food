# --- Build ---
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
# Tests laufen lokal (./mvnw test), nicht im Image-Build.
RUN mvn -B -q -DskipTests package

# --- Laufzeit ---
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 1001 food
COPY --from=build /app/target/*.jar app.jar
USER food
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
