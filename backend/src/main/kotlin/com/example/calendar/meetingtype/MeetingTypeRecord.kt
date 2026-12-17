package com.example.calendar.meetingtype

import org.springframework.data.annotation.Id
import org.springframework.data.relational.core.mapping.Table
import org.springframework.data.repository.ListCrudRepository

@Table("meeting_type")
data class MeetingTypeRecord(
    @Id val id: Long? = null,
    val name: String,
    val description: String,
    val durationMinutes: Int,
)

interface MeetingTypeRepository : ListCrudRepository<MeetingTypeRecord, Long>
