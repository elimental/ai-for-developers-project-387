package com.example.calendar.slot

import com.example.calendar.model.AvailableSlot
import com.example.calendar.toApiTime

internal fun TimeSlot.toApi() = AvailableSlot(startTime = start.toApiTime(), endTime = end.toApiTime())
