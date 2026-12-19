package com.example.calendar

import com.example.calendar.support.IntegrationTest
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.sql.SQLException
import java.time.Instant
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors

class BookingsCreateTest : IntegrationTest() {
    /** Понедельник 2030-01-07, 15:00 МСК. Окно записи: 8–21 января, будни. */
    @BeforeEach
    fun setClock() {
        clock.set(Instant.parse("2030-01-07T12:00:00Z"))
    }

    private fun book(
        meetingTypeId: Long,
        startTime: String,
        guestName: String = "Аня",
        guestEmail: String = "anna@example.com",
        topic: String? = "Обсуждение",
    ): ResultActionsDsl =
        mockMvc.post("/bookings") {
            contentType = MediaType.APPLICATION_JSON
            val topicJson = topic?.let { ""","topic":"$it"""" } ?: ""
            content =
                """{"meetingTypeId":$meetingTypeId,"guestName":"$guestName","guestEmail":"$guestEmail"$topicJson,"startTime":"$startTime"}"""
        }

    private fun bookingCount() = jdbc.queryForObject("SELECT count(*) FROM booking", Int::class.java)

    @Test
    fun `валидная бронь даёт 201, конец считается как начало плюс длительность типа`() {
        val id = insertMeetingType(60, name = "Консультация")

        book(id, "2030-01-08T06:00:00Z").andExpect {
            status { isCreated() }
            jsonPath("$.id") { value(1) }
            jsonPath("$.meetingTypeId") { value(id) }
            jsonPath("$.meetingTypeName") { value("Консультация") }
            jsonPath("$.guestName") { value("Аня") }
            jsonPath("$.guestEmail") { value("anna@example.com") }
            jsonPath("$.topic") { value("Обсуждение") }
            jsonPath("$.startTime") { value("2030-01-08T06:00:00Z") }
            jsonPath("$.endTime") { value("2030-01-08T07:00:00Z") }
        }
    }

    @Test
    fun `созданный слот пропадает из списка свободных слотов`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z").andExpect { status { isCreated() } }

        val slots = mockMvc.get("/meeting-types/$id/slots").andReturn().response.contentAsString
        assertEquals(false, slots.contains("\"2030-01-08T06:00:00Z\""))
        assertEquals(true, slots.contains("\"2030-01-08T06:30:00Z\""))
    }

    @Test
    fun `повторная бронь на то же время даёт 409 SLOT_TAKEN`() {
        val id = insertMeetingType(30)
        book(id, "2030-01-08T06:00:00Z").andExpect { status { isCreated() } }

        book(id, "2030-01-08T06:00:00Z", guestName = "Боря").andExpect {
            status { isConflict() }
            jsonPath("$.code") { value("SLOT_TAKEN") }
            jsonPath("$.fieldErrors") { doesNotExist() }
        }
        assertEquals(1, bookingCount())
    }

    @Test
    fun `смещение +03-00 и тот же момент в Z - одна и та же бронь`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T09:00:00+03:00").andExpect {
            status { isCreated() }
            jsonPath("$.startTime") { value("2030-01-08T06:00:00Z") }
        }
        book(id, "2030-01-08T06:00:00Z").andExpect { status { isConflict() } }
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            "2030-01-07T06:00:00Z", // сегодня по МСК
            "2030-01-22T06:00:00Z", // за пределами окна в 14 дней
            "2030-01-12T06:00:00Z", // суббота
            "2030-01-13T06:00:00Z", // воскресенье
            "2030-01-08T06:15:00Z", // не на шаге 30 минут
            "2030-01-08T05:30:00Z", // 08:30 МСК, до начала рабочего времени
            "2030-01-08T15:00:00Z", // 18:00 МСК, после окончания
        ],
    )
    fun `недопустимое время даёт 400 с ошибкой по полю startTime`(startTime: String) {
        val id = insertMeetingType(30)

        book(id, startTime).andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[0].field") { value("startTime") }
        }
        assertEquals(0, bookingCount())
    }

    @Test
    fun `слот, не помещающийся до 18-00 с учётом длительности, даёт 400`() {
        val id = insertMeetingType(60)

        book(id, "2030-01-08T14:30:00Z").andExpect {
            status { isBadRequest() }
            jsonPath("$.fieldErrors[0].field") { value("startTime") }
        }
        book(id, "2030-01-08T14:00:00Z").andExpect { status { isCreated() } }
    }

    @Test
    fun `некорректные имя и email дают 400 с ошибками по полям`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z", guestName = "", guestEmail = "abc").andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[?(@.field == 'guestName')]") { isNotEmpty() }
            jsonPath("$.fieldErrors[?(@.field == 'guestEmail')]") { isNotEmpty() }
        }
    }

    @Test
    fun `имя из одних пробелов и слишком длинное имя дают 400`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z", guestName = "   ").andExpect {
            status { isBadRequest() }
            jsonPath("$.fieldErrors[0].field") { value("guestName") }
        }
        book(id, "2030-01-08T06:00:00Z", guestName = "я".repeat(101)).andExpect {
            status { isBadRequest() }
            jsonPath("$.fieldErrors[0].field") { value("guestName") }
        }
    }

    @Test
    fun `неизвестный meetingTypeId даёт 404 NOT_FOUND`() {
        book(999, "2030-01-08T06:00:00Z").andExpect {
            status { isNotFound() }
            jsonPath("$.code") { value("NOT_FOUND") }
        }
    }

    @Test
    fun `одновременные запросы на один слот - ровно один 201, остальные 409, одна строка`() {
        val id = insertMeetingType(30)
        val threads = 8
        val pool = Executors.newFixedThreadPool(threads)
        val ready = CountDownLatch(threads)
        val go = CountDownLatch(1)

        val statuses =
            (1..threads).map { n ->
                pool.submit<Int> {
                    ready.countDown()
                    go.await()
                    book(id, "2030-01-08T06:00:00Z", guestName = "Гость $n").andReturn().response.status
                }
            }.also {
                ready.await()
                go.countDown()
            }.map { it.get() }
        pool.shutdown()

        assertEquals(1, statuses.count { it == 201 })
        assertEquals(threads - 1, statuses.count { it == 409 })
        assertEquals(1, bookingCount())
    }

    @Test
    fun `пересекающиеся интервалы разных типов - 409, смежные проходят`() {
        val long = insertMeetingType(60)
        val short = insertMeetingType(30)

        book(long, "2030-01-08T06:00:00Z").andExpect { status { isCreated() } }
        book(short, "2030-01-08T06:30:00Z").andExpect { status { isConflict() } }
        book(short, "2030-01-08T07:00:00Z").andExpect { status { isCreated() } }
        book(short, "2030-01-08T07:30:00Z").andExpect { status { isCreated() } }
        assertEquals(3, bookingCount())
    }

    @Test
    fun `booking_no_overlap - БД отклоняет частичное пересечение разных типов (SQLSTATE 23P01), смежные проходят`() {
        val long = insertMeetingType(60)
        val short = insertMeetingType(30)
        val start = Instant.parse("2030-01-08T06:00:00Z")

        insertBooking(long, start, start.plusSeconds(3600))

        val e =
            assertThrows(DataIntegrityViolationException::class.java) {
                insertBooking(short, start.plusSeconds(1800), start.plusSeconds(3600))
            }
        val sqlState = generateSequence<Throwable>(e) { it.cause }.filterIsInstance<SQLException>().first().sqlState
        assertEquals("23P01", sqlState)

        insertBooking(short, start.plusSeconds(3600), start.plusSeconds(5400))
        assertEquals(2, bookingCount())
    }

    private fun savedTopics() = jdbc.queryForList("SELECT topic FROM booking", String::class.java)

    @Test
    fun `тема ровно из 50 символов принимается`() {
        val id = insertMeetingType(30)
        val topic = "т".repeat(50)

        book(id, "2030-01-08T06:00:00Z", topic = topic).andExpect {
            status { isCreated() }
            jsonPath("$.topic") { value(topic) }
        }
        assertEquals(listOf(topic), savedTopics())
    }

    @Test
    fun `тема из 51 символа даёт 400 и бронь не создаётся`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z", topic = "т".repeat(51)).andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[0].field") { value("topic") }
        }
        assertEquals(0, bookingCount())
    }

    @Test
    fun `пустая тема даёт 400`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z", topic = "").andExpect {
            status { isBadRequest() }
            jsonPath("$.fieldErrors[?(@.field == 'topic')]") { isNotEmpty() }
        }
        assertEquals(0, bookingCount())
    }

    @Test
    fun `тема из одних пробелов даёт 400`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z", topic = "   ").andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[0].field") { value("topic") }
        }
        assertEquals(0, bookingCount())
    }

    @Test
    fun `запрос без темы даёт 400`() {
        val id = insertMeetingType(30)

        book(id, "2030-01-08T06:00:00Z", topic = null).andExpect { status { isBadRequest() } }
        assertEquals(0, bookingCount())
    }

    @Test
    fun `пробелы по краям темы обрезаются и не входят в длину`() {
        val id = insertMeetingType(30)
        val topic = "т".repeat(50)

        book(id, "2030-01-08T06:00:00Z", topic = "  $topic  ").andExpect {
            status { isCreated() }
            jsonPath("$.topic") { value(topic) }
        }
        assertEquals(listOf(topic), savedTopics())
    }
}
