package com.example.calendar

import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import org.springframework.core.io.ClassPathResource
import org.springframework.http.CacheControl
import org.springframework.core.io.Resource
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.method.HandlerTypePredicate
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer
import org.springframework.web.servlet.resource.PathResourceResolver
import java.util.concurrent.TimeUnit

/**
 * Профиль standalone: один процесс раздаёт и API (под префиксом /api, как в nginx-конфиге фронтенда),
 * и собранный фронтенд из classpath:/static с SPA-фолбэком на index.html.
 */
@Configuration
@Profile("standalone")
class StandaloneWebConfig : WebMvcConfigurer {
    override fun configurePathMatch(configurer: PathMatchConfigurer) {
        configurer.addPathPrefix("/api", HandlerTypePredicate.forAnnotation(RestController::class.java))
    }

    override fun addResourceHandlers(registry: ResourceHandlerRegistry) {
        // Файлы с хешем в имени (Vite) неизменны — кешируем надолго. Без SPA-фолбэка: промах = 404.
        registry.addResourceHandler("/assets/**")
            .addResourceLocations("classpath:/static/assets/")
            .setCacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())

        // index.html и всё остальное всегда перевалидируем, чтобы после деплоя подтягивались новые бандлы.
        registry.addResourceHandler("/**")
            .addResourceLocations("classpath:/static/")
            .setCacheControl(CacheControl.noCache())
            .resourceChain(true)
            .addResolver(SpaFallbackResolver())
    }
}

private class SpaFallbackResolver : PathResourceResolver() {
    override fun getResource(
        resourcePath: String,
        location: Resource,
    ): Resource? {
        val requested = location.createRelative(resourcePath)
        val isApi = resourcePath.startsWith("api/")
        return when {
            requested.exists() && requested.isReadable -> requested
            isApi -> null
            else -> ClassPathResource("static/index.html")
        }
    }
}
