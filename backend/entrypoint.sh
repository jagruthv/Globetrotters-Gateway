#!/bin/sh
set -eu

# Auto-convert standard Neon / Render DATABASE_URL (postgresql://user:pass@host/db?sslmode=require)
# into Spring Boot JDBC environment variables when SPRING_DATASOURCE_URL is not set explicitly.
if [ -z "${SPRING_DATASOURCE_URL:-}" ] && [ -n "${DATABASE_URL:-}" ]; then
  case "$DATABASE_URL" in
    postgres://*|postgresql://*)
      stripped="${DATABASE_URL#*://}"
      case "$stripped" in
        *@*)
          creds="${stripped%@*}"
          host_and_db="$(printf '%s' "${stripped##*@}" | sed 's/channel_binding=/channelBinding=/g')"
          export SPRING_DATASOURCE_USERNAME="${SPRING_DATASOURCE_USERNAME:-${creds%%:*}}"
          export SPRING_DATASOURCE_PASSWORD="${SPRING_DATASOURCE_PASSWORD:-${creds#*:}}"
          export SPRING_DATASOURCE_URL="jdbc:postgresql://${host_and_db}"
          ;;
        *)
          normalized="$(printf '%s' "${stripped}" | sed 's/channel_binding=/channelBinding=/g')"
          export SPRING_DATASOURCE_URL="jdbc:postgresql://${normalized}"
          ;;
      esac
      ;;
    jdbc:postgresql://*)
      export SPRING_DATASOURCE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/channel_binding=/channelBinding=/g')"
      ;;
  esac
fi

if [ -n "${JAVA_OPTS:-}" ]; then
  exec java $JAVA_OPTS -jar /app/app.jar
fi

exec java \
  -XX:MaxRAMPercentage=55.0 \
  -XX:InitialRAMPercentage=30.0 \
  -XX:ReservedCodeCacheSize=48m \
  -XX:MaxMetaspaceSize=128m \
  -XX:+UseSerialGC \
  -Xss512k \
  -XX:TieredStopAtLevel=1 \
  -Djava.security.egd=file:/dev/./urandom \
  -jar /app/app.jar
