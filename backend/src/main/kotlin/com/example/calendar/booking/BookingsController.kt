package com.example.calendar.booking

import com.example.calendar.api.BookingsApi
import com.example.calendar.model.Booking
import com.example.calendar.model.CreateBookingRequest
import com.example.calendar.toApiTime
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import java.time.Clock

@RestController
class BookingsController(
    private val service: BookingService,
    private val queries: BookingQueries,
    private val clock: Clock,
) : BookingsApi {
    override fun bookingsList(includePast: Boolean?): ResponseEntity<List<Booking>> =
        ResponseEntity.ok(queries.list(clock.instant(), includePast ?: false).map { it.toApi() })

    override fun bookingsCreate(createBookingRequest: CreateBookingRequest): ResponseEntity<Booking> =
        ResponseEntity.status(HttpStatus.CREATED).body(service.create(createBookingRequest).toApi())
}

internal fun BookingWithType.toApi() =
    Booking(
        id = requireNotNull(booking.id),
        meetingTypeId = booking.meetingTypeId,
        meetingTypeName = meetingType.name,
        guestName = booking.guestName,
        guestEmail = booking.guestEmail,
        topic = booking.topic,
        startTime = booking.startAt.toApiTime(),
        endTime = booking.endAt.toApiTime(),
    )

internal fun BookingListItem.toApi() =
    Booking(
        id = id,
        meetingTypeId = meetingTypeId,
        meetingTypeName = meetingTypeName,
        guestName = guestName,
        guestEmail = guestEmail,
        topic = topic,
        startTime = startAt.toApiTime(),
        endTime = endAt.toApiTime(),
    )
