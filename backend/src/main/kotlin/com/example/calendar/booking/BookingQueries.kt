package com.example.calendar.booking

import com.example.calendar.toApiTime
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import java.time.Instant
import java.time.OffsetDateTime

/** Строка списка встреч: бронирование вместе с названием его типа встречи. */
data class BookingListItem(
    val id: Long,
    val meetingTypeId: Long,
    val meetingTypeName: String,
    val guestName: String,
    val guestEmail: String,
    val topic: String,
    val startAt: Instant,
    val endAt: Instant,
)

@Repository
class BookingQueries(
    private val jdbc: JdbcClient,
) {
    /** Встречи по возрастанию начала; без [includePast] — только те, что ещё не закончились на момент [now]. */
    fun list(
        now: Instant,
        includePast: Boolean,
    ): List<BookingListItem> =
        jdbc.sql(
            """
            SELECT b.id, b.meeting_type_id, mt.name AS meeting_type_name, b.guest_name, b.guest_email,
                   b.topic, b.start_at, b.end_at
            FROM booking b
            JOIN meeting_type mt ON mt.id = b.meeting_type_id
            WHERE :includePast OR b.end_at > :now
            ORDER BY b.start_at, b.id
            """.trimIndent(),
        )
            .param("includePast", includePast)
            .param("now", now.toApiTime())
            .query { rs, _ ->
                BookingListItem(
                    id = rs.getLong("id"),
                    meetingTypeId = rs.getLong("meeting_type_id"),
                    meetingTypeName = rs.getString("meeting_type_name"),
                    guestName = rs.getString("guest_name"),
                    guestEmail = rs.getString("guest_email"),
                    topic = rs.getString("topic"),
                    startAt = rs.getObject("start_at", OffsetDateTime::class.java).toInstant(),
                    endAt = rs.getObject("end_at", OffsetDateTime::class.java).toInstant(),
                )
            }
            .list()
}
