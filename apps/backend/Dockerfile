FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace
COPY . .
RUN ./mvnw -q -DskipTests clean package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S timebridge && adduser -S timebridge -G timebridge
COPY --from=build /workspace/target/*.jar app.jar
USER timebridge
EXPOSE 7077
ENTRYPOINT ["java", "-jar", "app.jar"]
