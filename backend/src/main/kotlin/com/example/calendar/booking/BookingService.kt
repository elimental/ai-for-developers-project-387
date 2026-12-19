package com.example.calendar.booking

import com.example.calendar.error.NotFoundException
import com.example.calendar.error.SlotTakenException
import com.example.calendar.error.ValidationException
import com.example.calendar.meetingtype.MeetingTypeRecord
import com.example.calendar.meetingtype.MeetingTypeService
import com.example.calendar.model.CreateBookingRequest
import com.example.calendar.model.FieldError
import com.example.calendar.slot.SlotService
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.stereotype.Service
import java.sql.SQLException
import java.time.Duration

/** Результат создания Бронирования вместе с типом встречи, по которому оно сделано. */
data class BookingWithType(
    val booking: BookingRecord,
    val meetingType: MeetingTypeRecord,
)

@Service
class BookingService(
    private val bookings: BookingRepository,
    private val meetingTypes: MeetingTypeService,
    private val slots: SlotService,
) {
    fun create(request: CreateBookingRequest): BookingWithType {
        val guestName = request.guestName.trim()
        if (guestName.isEmpty()) {
            throw ValidationException(
                "Некорректные данные запроса",
                listOf(FieldError("guestName", "Имя не может быть пустым")),
            )
        }
        val topic = request.topic.trim()
        if (topic.isEmpty() || topic.codePointCount(0, topic.length) > MAX_TOPIC_LENGTH) {
            throw ValidationException(
                "Некорректные данные запроса",
                listOf(FieldError("topic", "Тема должна содержать от 1 до $MAX_TOPIC_LENGTH символов")),
            )
        }
        val meetingType = meetingTypes.get(request.meetingTypeId)
        val start = request.startTime.toInstant()
        if (!slots.isValidStart(start, meetingType.durationMinutes)) {
            throw ValidationException(
                "Некорректное время бронирования",
                listOf(FieldError("startTime", "Время вне окна записи, не на сетке слотов или вне рабочего времени")),
            )
        }
        val record =
            BookingRecord(
                meetingTypeId = requireNotNull(meetingType.id),
                guestName = guestName,
                guestEmail = request.guestEmail,
                topic = topic,
                startAt = start,
                endAt = start.plus(Duration.ofMinutes(meetingType.durationMinutes.toLong())),
            )
        return BookingWithType(insert(record), meetingType)
    }

    /**
     * Проверка пересечений и вставка выполняются под общей блокировкой процесса: это нужно БД без
     * EXCLUDE-ограничения (H2 в профиле standalone, ADR 0002). В PostgreSQL окончательным арбитром
     * остаётся ограничение (ADR 0001).
     */
    private fun insert(record: BookingRecord): BookingRecord =
        try {
            synchronized(insertLock) {
                if (bookings.findOverlapping(record.startAt, record.endAt).isNotEmpty()) {
                    throw SlotTakenException("Это время только что заняли")
                }
                bookings.save(record)
            }
        } catch (e: DataIntegrityViolationException) {
            if (e.isExclusionViolation()) throw SlotTakenException("Это время только что заняли")
            throw e
        }

    private fun Throwable.isExclusionViolation(): Boolean =
        generateSequence(this) { it.cause }
            .filterIsInstance<SQLException>()
            .any { it.sqlState == EXCLUSION_VIOLATION }

    private val insertLock = Any()

    private companion object {
        /** Максимальная длина темы встречи в символах. */
        const val MAX_TOPIC_LENGTH = 50

        /** SQLSTATE exclusion_violation (ADR 0001). */
        const val EXCLUSION_VIOLATION = "23P01"
    }
}
