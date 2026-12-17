package com.example.calendar

import com.example.calendar.support.IntegrationTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post

class MeetingTypesTest : IntegrationTest() {
    private fun create(
        name: String = "Знакомство",
        description: String = "Первая встреча",
        durationMinutes: Int = 30,
    ) = mockMvc.post("/meeting-types") {
        contentType = MediaType.APPLICATION_JSON
        content = """{"name":"$name","description":"$description","durationMinutes":$durationMinutes}"""
    }

    @Test
    fun `создание валидного типа даёт 201, тип виден в списке и по id`() {
        create(name = "Знакомство", description = "Первая встреча", durationMinutes = 60).andExpect {
            status { isCreated() }
            jsonPath("$.id") { value(1) }
            jsonPath("$.name") { value("Знакомство") }
            jsonPath("$.description") { value("Первая встреча") }
            jsonPath("$.durationMinutes") { value(60) }
        }

        mockMvc.get("/meeting-types").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Знакомство") }
        }
        mockMvc.get("/meeting-types/1").andExpect {
            status { isOk() }
            jsonPath("$.durationMinutes") { value(60) }
        }
    }

    @Test
    fun `пробелы по краям обрезаются`() {
        create(name = "  Знакомство  ", description = "  текст  ").andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("Знакомство") }
            jsonPath("$.description") { value("текст") }
        }
    }

    @Test
    fun `пустое описание принимается`() {
        create(description = "").andExpect { status { isCreated() } }
    }

    @Test
    fun `два типа с одинаковым названием создаются без ошибки`() {
        create(name = "Дубль").andExpect { status { isCreated() } }
        create(name = "Дубль").andExpect { status { isCreated() } }
    }

    @Test
    fun `пустое название даёт 400 с ошибкой по полю name`() {
        create(name = "").andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[0].field") { value("name") }
        }
    }

    @Test
    fun `название из одних пробелов даёт 400 с ошибкой по полю name`() {
        create(name = "   ").andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[0].field") { value("name") }
        }
    }

    @Test
    fun `название длиннее 100 символов даёт 400`() {
        create(name = "а".repeat(101)).andExpect {
            status { isBadRequest() }
            jsonPath("$.fieldErrors[0].field") { value("name") }
        }
    }

    @Test
    fun `название ровно из 100 символов принимается`() {
        create(name = "а".repeat(100)).andExpect { status { isCreated() } }
    }

    @Test
    fun `описание длиннее 500 символов даёт 400`() {
        create(description = "б".repeat(501)).andExpect {
            status { isBadRequest() }
            jsonPath("$.fieldErrors[0].field") { value("description") }
        }
    }

    @ParameterizedTest
    @ValueSource(ints = [0, 20, 45, 250, -30])
    fun `недопустимая длительность даёт 400 с ошибкой по полю durationMinutes`(duration: Int) {
        create(durationMinutes = duration).andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("VALIDATION_ERROR") }
            jsonPath("$.fieldErrors[0].field") { value("durationMinutes") }
        }
    }

    @ParameterizedTest
    @ValueSource(ints = [30, 60, 90, 120, 150, 180, 210, 240])
    fun `допустимая длительность принимается`(duration: Int) {
        create(durationMinutes = duration).andExpect { status { isCreated() } }
    }

    @Test
    fun `неизвестный id даёт 404 NOT_FOUND`() {
        mockMvc.get("/meeting-types/999").andExpect {
            status { isNotFound() }
            jsonPath("$.code") { value("NOT_FOUND") }
        }
    }
}
