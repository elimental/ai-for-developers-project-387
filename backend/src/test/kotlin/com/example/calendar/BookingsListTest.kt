package com.example.calendar

import com.example.calendar.support.IntegrationTest
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import java.time.Instant

class BookingsListTest : IntegrationTest() {
    /** Сейчас 2030-01-08 10:30 МСК. */
    @BeforeEach
    fun setClock() {
        clock.set(Instant.parse("2030-01-08T07:30:00Z"))
    }

    private fun at(time: String) = Instant.parse("2030-01-08T${time}:00Z")

    @Test
    fun `пустая БД - пустой массив`() {
        mockMvc.get("/bookings").andExpect {
            status { isOk() }
            content { json("[]") }
        }
    }

    @Test
    fun `брони разных типов идут по порядку начала с названием типа, именем и email гостя`() {
        val consult = insertMeetingType(60, name = "Консультация")
        val intro = insertMeetingType(30, name = "Знакомство")
        insertBooking(intro, at("12:00"), at("12:30"), guestName = "Борис", guestEmail = "boris@example.com")
        insertBooking(consult, at("09:00"), at("10:00"), guestName = "Анна", guestEmail = "anna@example.com", topic = "Бюджет")

        mockMvc.get("/bookings").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].meetingTypeName") { value("Консультация") }
            jsonPath("$[0].meetingTypeId") { value(consult) }
            jsonPath("$[0].guestName") { value("Анна") }
            jsonPath("$[0].guestEmail") { value("anna@example.com") }
            jsonPath("$[0].topic") { value("Бюджет") }
            jsonPath("$[0].startTime") { value("2030-01-08T09:00:00Z") }
            jsonPath("$[0].endTime") { value("2030-01-08T10:00:00Z") }
            jsonPath("$[1].meetingTypeName") { value("Знакомство") }
            jsonPath("$[1].guestName") { value("Борис") }
        }
    }

    @Test
    fun `идущая сейчас встреча остаётся в списке`() {
        val id = insertMeetingType(60)
        insertBooking(id, at("07:00"), at("08:00"), guestName = "Идёт")

        mockMvc.get("/bookings").andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].guestName") { value("Идёт") }
        }
    }

    @Test
    fun `встреча, закончившаяся ровно сейчас, не в списке`() {
        val id = insertMeetingType(60)
        insertBooking(id, at("06:30"), at("07:30"), guestName = "Закончилась")

        mockMvc.get("/bookings").andExpect {
            jsonPath("$.length()") { value(0) }
        }
    }

    @Test
    fun `прошедшие скрыты по умолчанию и появляются при includePast=true`() {
        val id = insertMeetingType(30)
        insertBooking(id, at("06:00"), at("06:30"), guestName = "Прошла")
        insertBooking(id, at("10:00"), at("10:30"), guestName = "Будет")

        mockMvc.get("/bookings").andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].guestName") { value("Будет") }
        }
        mockMvc.get("/bookings") { param("includePast", "false") }.andExpect {
            jsonPath("$.length()") { value(1) }
        }
        mockMvc.get("/bookings") { param("includePast", "true") }.andExpect {
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].guestName") { value("Прошла") }
            jsonPath("$[1].guestName") { value("Будет") }
        }
    }

    @Test
    fun `некорректный includePast даёт 400`() {
        mockMvc.get("/bookings") { param("includePast", "maybe") }.andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
        }
    }
}
