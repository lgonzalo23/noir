FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /build
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
COPY src/ src/
RUN ./mvnw --batch-mode --no-transfer-progress -DskipTests package

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S noir && adduser -S -G noir noir
WORKDIR /app
COPY --from=build --chown=noir:noir /build/target/noir-reservas-backend-*.jar app.jar
USER noir
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
