package com.example.calendar

import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset

/** Момент времени в формате API: UTC. */
fun Instant.toApiTime(): OffsetDateTime = OffsetDateTime.ofInstant(this, ZoneOffset.UTC)
