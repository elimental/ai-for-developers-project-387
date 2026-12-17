package com.example.calendar.support

import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset

/** Часы, которыми управляет тест. */
class MutableClock(
    private var current: Instant = Instant.parse("2030-01-01T00:00:00Z"),
) : Clock() {
    fun set(instant: Instant) {
        current = instant
    }

    override fun getZone(): ZoneId = ZoneOffset.UTC

    override fun withZone(zone: ZoneId): Clock = fixed(current, zone)

    override fun instant(): Instant = current
}
