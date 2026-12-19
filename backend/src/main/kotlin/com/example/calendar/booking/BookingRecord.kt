package com.example.calendar.booking

import org.springframework.data.annotation.Id
import org.springframework.data.jdbc.repository.query.Query
import org.springframework.data.relational.core.mapping.Table
import org.springframework.data.repository.ListCrudRepository
import java.time.Instant

@Table("booking")
data class BookingRecord(
    @Id val id: Long? = null,
    val meetingTypeId: Long,
    val guestName: String,
    val guestEmail: String,
    val topic: String,
    val startAt: Instant,
    val endAt: Instant,
)

interface BookingRepository : ListCrudRepository<BookingRecord, Long> {
    /** Бронирования, пересекающиеся с интервалом [from, to). */
    @Query("SELECT * FROM booking WHERE start_at < :to AND end_at > :from ORDER BY start_at")
    fun findOverlapping(
        from: Instant,
        to: Instant,
    ): List<BookingRecord>
}
