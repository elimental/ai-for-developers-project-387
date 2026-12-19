package com.example.calendar.support

import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.testcontainers.service.connection.ServiceConnection
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.context.annotation.Primary
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.web.servlet.MockMvc
import org.testcontainers.postgresql.PostgreSQLContainer
import java.time.Clock
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset

@TestConfiguration(proxyBeanMethods = false)
class TestInfrastructure {
    @Bean
    @ServiceConnection
    fun postgres(): PostgreSQLContainer = PostgreSQLContainer("postgres:17")

    @Bean
    fun mutableClock(): MutableClock = MutableClock()

    @Bean
    @Primary
    fun testClock(mutableClock: MutableClock): Clock = mutableClock
}

/** Базовый класс интеграционных тестов: настоящая PostgreSQL, управляемые часы, чистые таблицы. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestInfrastructure::class)
abstract class IntegrationTest {
    @Autowired
    protected lateinit var mockMvc: MockMvc

    @Autowired
    protected lateinit var jdbc: JdbcTemplate

    @Autowired
    protected lateinit var clock: MutableClock

    @BeforeEach
    fun cleanDatabase() {
        jdbc.execute("TRUNCATE booking, meeting_type RESTART IDENTITY CASCADE")
    }

    /** Вставляет тип встречи напрямую в БД и возвращает его id. */
    protected fun insertMeetingType(
        durationMinutes: Int,
        name: String = "Тип $durationMinutes",
    ): Long =
        jdbc.queryForObject(
            "INSERT INTO meeting_type (name, description, duration_minutes) VALUES (?, '', ?) RETURNING id",
            Long::class.java,
            name,
            durationMinutes,
        )!!

    /** Вставляет бронирование напрямую в БД (минуя API). */
    protected fun insertBooking(
        meetingTypeId: Long,
        start: Instant,
        end: Instant,
        guestName: String = "Гость",
        guestEmail: String = "guest@example.com",
        topic: String = "Тема",
    ) {
        jdbc.update(
            "INSERT INTO booking (meeting_type_id, guest_name, guest_email, topic, start_at, end_at) " +
                "VALUES (?, ?, ?, ?, ?, ?)",
            meetingTypeId,
            guestName,
            guestEmail,
            topic,
            OffsetDateTime.ofInstant(start, ZoneOffset.UTC),
            OffsetDateTime.ofInstant(end, ZoneOffset.UTC),
        )
    }
}
