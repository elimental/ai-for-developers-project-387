package com.example.calendar

import com.example.calendar.support.IntegrationTest
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import tools.jackson.databind.json.JsonMapper
import java.time.Instant

class SlotsTest : IntegrationTest() {
    private val mapper = JsonMapper()

    /** Понедельник 2030-01-07, 15:00 МСК. Окно записи: 8–21 января, будни: 10 дней. */
    @BeforeEach
    fun setClock() {
        clock.set(Instant.parse("2030-01-07T12:00:00Z"))
    }

    private fun slotStarts(meetingTypeId: Long): List<String> {
        val body =
            mockMvc.get("/meeting-types/$meetingTypeId/slots").andExpect { status { isOk() } }
                .andReturn().response.contentAsString
        val nodes = mapper.readTree(body)
        return (0 until nodes.size()).map { nodes[it]["startTime"].asString() }
    }

    @Test
    fun `для 30-минутного типа 18 слотов в день, 180 за окно`() {
        val id = insertMeetingType(30)

        val starts = slotStarts(id)

        assertEquals(180, starts.size)
        assertEquals("2030-01-08T06:00:00Z", starts.first())
        assertEquals(18, starts.count { it.startsWith("2030-01-08") })
        assertTrue(starts.contains("2030-01-08T14:30:00Z"))
        assertFalse(starts.contains("2030-01-08T15:00:00Z"))
    }

    @Test
    fun `для 60-минутного типа 17 слотов в день, последний стартует в 17-00 МСК`() {
        val id = insertMeetingType(60)

        val starts = slotStarts(id)

        assertEquals(170, starts.size)
        assertTrue(starts.contains("2030-01-08T14:00:00Z"))
        assertFalse(starts.contains("2030-01-08T14:30:00Z"))
    }

    @Test
    fun `для 240-минутного типа 11 слотов в день, последний стартует в 14-00 МСК`() {
        val id = insertMeetingType(240)

        val starts = slotStarts(id)

        assertEquals(110, starts.size)
        assertTrue(starts.contains("2030-01-08T11:00:00Z"))
        assertFalse(starts.contains("2030-01-08T11:30:00Z"))
    }

    @Test
    fun `окно - завтра по МСК, без сегодняшнего дня и выходных, 10 будних дней из 14 календарных`() {
        val id = insertMeetingType(30)

        val starts = slotStarts(id)
        val days = starts.map { it.substring(0, 10) }.distinct()

        assertEquals(
            listOf(
                "2030-01-08", "2030-01-09", "2030-01-10", "2030-01-11",
                "2030-01-14", "2030-01-15", "2030-01-16", "2030-01-17", "2030-01-18",
                "2030-01-21",
            ),
            days,
        )
    }

    @Test
    fun `граница суток МСК - в 00-30 МСК сегодня уже следующий день, окно сдвигается`() {
        clock.set(Instant.parse("2030-01-07T21:30:00Z"))
        val id = insertMeetingType(30)

        val starts = slotStarts(id)

        assertEquals("2030-01-09T06:00:00Z", starts.first())
        assertFalse(starts.any { it.startsWith("2030-01-08") })
        assertTrue(starts.any { it.startsWith("2030-01-22") })
    }

    @Test
    fun `в пятницу окно начинается с понедельника`() {
        clock.set(Instant.parse("2030-01-11T09:00:00Z"))
        val id = insertMeetingType(30)

        val starts = slotStarts(id)

        assertEquals("2030-01-14T06:00:00Z", starts.first())
    }

    @Test
    fun `бронь 10-00-11-00 убирает пересекающиеся слоты, соседние остаются`() {
        val id = insertMeetingType(30)
        insertBooking(id, Instant.parse("2030-01-08T07:00:00Z"), Instant.parse("2030-01-08T08:00:00Z"))

        val starts = slotStarts(id)

        assertTrue(starts.contains("2030-01-08T06:30:00Z"))
        assertFalse(starts.contains("2030-01-08T07:00:00Z"))
        assertFalse(starts.contains("2030-01-08T07:30:00Z"))
        assertTrue(starts.contains("2030-01-08T08:00:00Z"))
        assertEquals(178, starts.size)
    }

    @Test
    fun `слот, выходящий на занятое время длительностью, тоже исчезает`() {
        val short = insertMeetingType(30)
        val long = insertMeetingType(60)
        insertBooking(short, Instant.parse("2030-01-08T07:00:00Z"), Instant.parse("2030-01-08T07:30:00Z"))

        val starts = slotStarts(long)

        assertTrue(starts.contains("2030-01-08T06:00:00Z"))
        assertFalse(starts.contains("2030-01-08T06:30:00Z"))
        assertFalse(starts.contains("2030-01-08T07:00:00Z"))
        assertTrue(starts.contains("2030-01-08T07:30:00Z"))
    }

    @Test
    fun `бронь другого типа тоже блокирует слот`() {
        val a = insertMeetingType(30)
        val b = insertMeetingType(60)
        insertBooking(b, Instant.parse("2030-01-08T07:00:00Z"), Instant.parse("2030-01-08T08:00:00Z"))

        val starts = slotStarts(a)

        assertFalse(starts.contains("2030-01-08T07:00:00Z"))
        assertFalse(starts.contains("2030-01-08T07:30:00Z"))
    }

    @Test
    fun `слоты идут по возрастанию, время в UTC и есть endTime`() {
        val id = insertMeetingType(30)

        val body =
            mockMvc.get("/meeting-types/$id/slots").andReturn().response.contentAsString
        val nodes = mapper.readTree(body)
        val starts = (0 until nodes.size()).map { nodes[it]["startTime"].asString() }

        assertEquals(starts.sorted(), starts)
        assertTrue(starts.all { it.endsWith("Z") })
        assertEquals("2030-01-08T06:30:00Z", nodes[0]["endTime"].asString())
    }

    @Test
    fun `неизвестный тип даёт 404 NOT_FOUND`() {
        mockMvc.get("/meeting-types/999/slots").andExpect {
            status { isNotFound() }
            jsonPath("$.code") { value("NOT_FOUND") }
        }
    }
}
