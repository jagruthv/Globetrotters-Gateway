# ── Stage 1: Build Spring Boot JAR with Maven Wrapper ────────────────────────
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /build

# Copy Maven wrapper and pom first for layer caching
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw dependency:go-offline -B

# Copy source and build fat JAR
COPY src src
RUN ./mvnw clean package -DskipTests -B && mv target/*.jar target/app.jar

# ── Stage 2: Minimal Non-Root Java 21 Runtime (Tuned for 512MB Render Free) ──
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=builder /build/target/app.jar /app/app.jar
COPY entrypoint.sh /app/entrypoint.sh
RUN sed -i 's/\r$//' /app/entrypoint.sh && chmod +x /app/entrypoint.sh && chown -R appuser:appgroup /app

USER appuser
ENV PORT=8085
EXPOSE 8085

ENTRYPOINT ["/app/entrypoint.sh"]
