FROM eclipse-temurin:21-jdk-noble AS build
WORKDIR /build
COPY .mvn/ .mvn/
COPY --chmod=755 mvnw ./
COPY pom.xml ./
COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 \
    ./mvnw -B package && cp target/*.jar /build/presnap.jar

FROM eclipse-temurin:21-jre-noble
WORKDIR /app
COPY --from=build /build/presnap.jar ./presnap.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/presnap.jar"]
