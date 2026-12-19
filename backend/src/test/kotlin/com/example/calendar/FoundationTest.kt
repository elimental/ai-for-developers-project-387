package com.example.calendar

import com.example.calendar.booking.BookingRecord
import com.example.calendar.booking.BookingRepository
import com.example.calendar.meetingtype.MeetingTypeRecord
import com.example.calendar.meetingtype.MeetingTypeRepository
import com.example.calendar.support.IntegrationTest
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.core.io.ClassPathResource
import org.springframework.http.MediaType
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.time.Instant
import javax.sql.DataSource

class FoundationTest : IntegrationTest() {
    @Autowired
    private lateinit var meetingTypes: MeetingTypeRepository

    @Autowired
    private lateinit var bookings: BookingRepository

    @Autowired
    private lateinit var dataSource: DataSource

    @Test
    fun `список типов встреч на пустой БД - пустой массив`() {
        mockMvc.get("/meeting-types").andExpect {
            status { isOk() }
            content { json("[]") }
        }
    }

    @Test
    fun `битый JSON на POST даёт 400 VALIDATION_ERROR`() {
        mockMvc.post("/meeting-types") {
            contentType = MediaType.APPLICATION_JSON
            content = "{ not json"
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
        }
    }

    @Test
    fun `поле неверного типа на POST даёт 400 VALIDATION_ERROR`() {
        mockMvc.post("/meeting-types") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"a","description":"","durationMinutes":"abc"}"""
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
        }
    }

    @Test
    fun `схему можно применить повторно`() {
        ResourceDatabasePopulator(ClassPathResource("schema.sql")).execute(dataSource)
    }

    @Test
    fun `момент времени сохраняется в timestamptz без искажений`() {
        val type = meetingTypes.save(MeetingTypeRecord(name = "Знакомство", description = "", durationMinutes = 30))
        val start = Instant.parse("2030-01-02T06:00:00Z")
        val saved =
            bookings.save(
                BookingRecord(
                    meetingTypeId = requireNotNull(type.id),
                    guestName = "Аня",
                    guestEmail = "anna@example.com",
                    topic = "Обсуждение",
                    startAt = start,
                    endAt = start.plusSeconds(1800),
                ),
            )

        val loaded = bookings.findById(requireNotNull(saved.id)).orElseThrow()

        assertEquals(start, loaded.startAt)
        assertEquals(start.plusSeconds(1800), loaded.endAt)
    }
}
