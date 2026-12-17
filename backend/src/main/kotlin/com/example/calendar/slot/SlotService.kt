package com.example.calendar.slot

import com.example.calendar.CalendarRules
import com.example.calendar.booking.BookingRepository
import org.springframework.stereotype.Service
import java.time.Clock
import java.time.DayOfWeek
import java.time.Duration
import java.time.Instant

/** Интервал [start, end) на оси времени. */
data class TimeSlot(
    val start: Instant,
    val end: Instant,
)

/**
 * Правила Окна записи и Слотов (см. GLOSSARY.md): единый источник и для выдачи слотов,
 * и для проверки времени при создании Бронирования.
 */
@Service
class SlotService(
    private val clock: Clock,
    private val bookings: BookingRepository,
) {
    /** Свободные слоты окна записи для типа встречи заданной длительности, по возрастанию. */
    fun freeSlots(durationMinutes: Int): List<TimeSlot> {
        val candidates = candidateSlots(durationMinutes)
        if (candidates.isEmpty()) return emptyList()
        val busy = bookings.findOverlapping(candidates.first().start, candidates.last().end)
        return candidates.filter { slot -> busy.none { it.startAt < slot.end && it.endAt > slot.start } }
    }

    /** Подходит ли [start] под правила окна, сетки, будней и рабочего времени (занятость не учитывается). */
    fun isValidStart(
        start: Instant,
        durationMinutes: Int,
    ): Boolean = candidateSlots(durationMinutes).any { it.start == start }

    /** Все допустимые по правилам слоты окна записи, без учёта занятости. */
    private fun candidateSlots(durationMinutes: Int): List<TimeSlot> {
        val zone = CalendarRules.ZONE
        val duration = Duration.ofMinutes(durationMinutes.toLong())
        val today = clock.instant().atZone(zone).toLocalDate()
        return (1..CalendarRules.BOOKING_WINDOW_DAYS)
            .map { today.plusDays(it) }
            .filter { it.dayOfWeek != DayOfWeek.SATURDAY && it.dayOfWeek != DayOfWeek.SUNDAY }
            .flatMap { day ->
                val workEnd = day.atTime(CalendarRules.WORK_END)
                generateSequence(day.atTime(CalendarRules.WORK_START)) { it.plus(CalendarRules.SLOT_STEP) }
                    .takeWhile { !it.plus(duration).isAfter(workEnd) }
                    .map { TimeSlot(it.atZone(zone).toInstant(), it.plus(duration).atZone(zone).toInstant()) }
                    .toList()
            }
    }
}
