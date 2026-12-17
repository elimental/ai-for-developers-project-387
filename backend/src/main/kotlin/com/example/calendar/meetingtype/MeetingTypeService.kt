package com.example.calendar.meetingtype

import com.example.calendar.CalendarRules
import com.example.calendar.error.NotFoundException
import com.example.calendar.error.ValidationException
import com.example.calendar.model.CreateMeetingTypeRequest
import com.example.calendar.model.FieldError
import org.springframework.stereotype.Service

@Service
class MeetingTypeService(
    private val repository: MeetingTypeRepository,
) {
    fun list(): List<MeetingTypeRecord> = repository.findAll()

    fun get(id: Long): MeetingTypeRecord =
        repository.findById(id).orElseThrow { NotFoundException("Тип встречи не найден") }

    fun create(request: CreateMeetingTypeRequest): MeetingTypeRecord {
        val name = request.name.trim()
        val description = request.description.trim()
        val stepMinutes = CalendarRules.SLOT_STEP.toMinutes().toInt()
        val errors = mutableListOf<FieldError>()
        if (name.isEmpty()) errors += FieldError("name", "Название не может быть пустым")
        if (request.durationMinutes % stepMinutes != 0) {
            errors += FieldError("durationMinutes", "Длительность должна быть кратна $stepMinutes минутам")
        }
        if (errors.isNotEmpty()) throw ValidationException("Некорректные данные запроса", errors)
        return repository.save(
            MeetingTypeRecord(name = name, description = description, durationMinutes = request.durationMinutes),
        )
    }
}
