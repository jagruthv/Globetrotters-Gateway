package com.globetrotter.gateway.config;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.util.StringUtils;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Normalizes Neon connection URIs (pooled DATABASE_URL or unpooled DATABASE_URL_UNPOOLED)
 * and Neon service environment variables for Spring Boot & PostgreSQL JDBC without breaking H2 tests.
 */
public class NeonEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String existingJdbcUrl = environment.getProperty("spring.datasource.url", "");
        if (existingJdbcUrl.startsWith("jdbc:h2:")) {
            return;
        }

        Map<String, String> dotEnv = loadLocalEnvFallback();
        Map<String, Object> overrides = new LinkedHashMap<>();

        String explicitSpringUrl = firstNonBlank(
                environment.getProperty("SPRING_DATASOURCE_URL"),
                dotEnv.get("SPRING_DATASOURCE_URL")
        );

        if (!StringUtils.hasText(explicitSpringUrl)) {
            boolean preferUnpooled = "true".equalsIgnoreCase(firstNonBlank(
                    environment.getProperty("NEON_USE_UNPOOLED"),
                    dotEnv.get("NEON_USE_UNPOOLED")
            ));
            String rawDatabaseUrl = preferUnpooled
                    ? firstNonBlank(
                            environment.getProperty("DATABASE_URL_UNPOOLED"),
                            dotEnv.get("DATABASE_URL_UNPOOLED"),
                            environment.getProperty("DATABASE_URL"),
                            dotEnv.get("DATABASE_URL")
                    )
                    : firstNonBlank(
                            environment.getProperty("DATABASE_URL"),
                            dotEnv.get("DATABASE_URL"),
                            environment.getProperty("DATABASE_URL_UNPOOLED"),
                            dotEnv.get("DATABASE_URL_UNPOOLED")
                    );

            if (StringUtils.hasText(rawDatabaseUrl)) {
                applyParsedDatabaseUrl(rawDatabaseUrl, environment, overrides);
            }
        }

        forwardOptionalProperty(environment, dotEnv, overrides, "NEON_AI_GATEWAY_BASE_URL", "app.ai.neon-gateway.base-url");
        forwardOptionalProperty(environment, dotEnv, overrides, "NEON_AI_GATEWAY_TOKEN", "app.ai.neon-gateway.token");
        forwardOptionalProperty(environment, dotEnv, overrides, "NEON_AUTH_BASE_URL", "app.neon.auth.base-url");
        forwardOptionalProperty(environment, dotEnv, overrides, "NEON_AUTH_JWKS_URL", "app.neon.auth.jwks-url");
        forwardOptionalProperty(environment, dotEnv, overrides, "APP_JWT_SECRET", "app.jwt.secret");
        forwardOptionalProperty(environment, dotEnv, overrides, "QR_HMAC_SECRET", "app.qr.hmac-secret");

        if (!overrides.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("neonEnvironment", overrides));
        }
    }

    private void applyParsedDatabaseUrl(String rawUrl, ConfigurableEnvironment environment, Map<String, Object> overrides) {
        String trimmed = rawUrl.trim();
        if (trimmed.startsWith("jdbc:postgresql://")) {
            overrides.put("spring.datasource.url", normalizePgJdbcParams(trimmed));
            return;
        }
        if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) {
            return;
        }

        String httpLike = "http://" + trimmed.substring(trimmed.indexOf("://") + 3);
        URI uri = URI.create(httpLike);
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(uri.getHost());
        if (uri.getPort() > 0) {
            jdbc.append(':').append(uri.getPort());
        }
        jdbc.append(StringUtils.hasText(uri.getRawPath()) ? uri.getRawPath() : "/neondb");
        if (StringUtils.hasText(uri.getRawQuery())) {
            jdbc.append('?').append(normalizePgJdbcParams(uri.getRawQuery()));
        }

        overrides.put("spring.datasource.url", jdbc.toString());
        overrides.put("spring.datasource.driver-class-name", "org.postgresql.Driver");

        String userInfo = uri.getRawUserInfo();
        if (StringUtils.hasText(userInfo)) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                String user = urlDecode(userInfo.substring(0, colon));
                String pass = urlDecode(userInfo.substring(colon + 1));
                if (!StringUtils.hasText(environment.getProperty("SPRING_DATASOURCE_USERNAME"))) {
                    overrides.put("spring.datasource.username", user);
                }
                if (!StringUtils.hasText(environment.getProperty("SPRING_DATASOURCE_PASSWORD"))) {
                    overrides.put("spring.datasource.password", pass);
                }
            } else if (!StringUtils.hasText(environment.getProperty("SPRING_DATASOURCE_USERNAME"))) {
                overrides.put("spring.datasource.username", urlDecode(userInfo));
            }
        }
    }

    private static String normalizePgJdbcParams(String queryOrUrl) {
        return queryOrUrl.replace("channel_binding=", "channelBinding=");
    }

    private static String urlDecode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static void forwardOptionalProperty(
            ConfigurableEnvironment environment,
            Map<String, String> dotEnv,
            Map<String, Object> overrides,
            String envKey,
            String springProperty
    ) {
        if (StringUtils.hasText(environment.getProperty(envKey))) {
            return;
        }
        String fallback = dotEnv.get(envKey);
        if (StringUtils.hasText(fallback)) {
            overrides.put(springProperty, fallback);
        }
    }

    private static Map<String, String> loadLocalEnvFallback() {
        Map<String, String> values = new LinkedHashMap<>();
        List<Path> candidates = List.of(Path.of(".env.local"), Path.of("..", ".env.local"));
        for (Path candidate : candidates) {
            if (!Files.isRegularFile(candidate)) {
                continue;
            }
            try {
                for (String rawLine : Files.readAllLines(candidate, StandardCharsets.UTF_8)) {
                    String line = rawLine.trim();
                    if (line.isEmpty() || line.startsWith("#")) {
                        continue;
                    }
                    int eq = line.indexOf('=');
                    if (eq <= 0) {
                        continue;
                    }
                    String key = line.substring(0, eq).trim();
                    String val = line.substring(eq + 1).trim();
                    if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
                        val = val.substring(1, val.length() - 1);
                    }
                    values.putIfAbsent(key, val);
                }
                break;
            } catch (IOException ignored) {
                // Local dev fallback only; production containers use runtime env vars.
            }
        }
        return values;
    }

    private static String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (StringUtils.hasText(c)) {
                return c.trim();
            }
        }
        return null;
    }
}
