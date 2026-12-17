package com.example.calendar

import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import java.time.Clock
import java.time.Duration
import java.time.LocalTime
import java.time.ZoneId

/** Правила календаря: рабочее время Владельца и Шаг слотов (см. GLOSSARY.md). */
object CalendarRules {
    val ZONE: ZoneId = ZoneId.of("Europe/Moscow")
    val WORK_START: LocalTime = LocalTime.of(9, 0)
    val WORK_END: LocalTime = LocalTime.of(18, 0)
    val SLOT_STEP: Duration = Duration.ofMinutes(30)
    const val BOOKING_WINDOW_DAYS = 14L
}

@Configuration
class ClockConfig {
    @Bean
    fun clock(): Clock = Clock.systemUTC()
}
