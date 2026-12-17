package com.example.calendar.error

import com.example.calendar.model.ErrorCode
import com.example.calendar.model.ErrorResponse
import com.example.calendar.model.FieldError
import jakarta.validation.ConstraintViolationException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.MissingServletRequestParameterException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.HandlerMethodValidationException
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException

/** Бросается, когда запрошенный ресурс не найден (404). */
class NotFoundException(message: String) : RuntimeException(message)

/** Бросается, когда Слот уже занят (409). */
class SlotTakenException(message: String) : RuntimeException(message)

/** Бросается при нарушении бизнес-правил валидации (400) с привязкой к полям. */
class ValidationException(
    message: String,
    val fieldErrors: List<FieldError> = emptyList(),
) : RuntimeException(message)

@RestControllerAdvice
class ApiExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException::class)
    fun bodyNotValid(e: MethodArgumentNotValidException): ResponseEntity<ErrorResponse> {
        val fieldErrors =
            e.bindingResult.fieldErrors.map { FieldError(it.field, messageFor(it.code)) }
        return validation(VALIDATION_MESSAGE, fieldErrors)
    }

    @ExceptionHandler(HandlerMethodValidationException::class, ConstraintViolationException::class)
    fun parametersNotValid(): ResponseEntity<ErrorResponse> = validation(VALIDATION_MESSAGE)

    @ExceptionHandler(HttpMessageNotReadableException::class)
    fun unreadable(): ResponseEntity<ErrorResponse> = validation("Некорректное тело запроса")

    @ExceptionHandler(MethodArgumentTypeMismatchException::class, MissingServletRequestParameterException::class)
    fun badParameter(): ResponseEntity<ErrorResponse> = validation("Некорректный параметр запроса")

    @ExceptionHandler(ValidationException::class)
    fun domainValidation(e: ValidationException): ResponseEntity<ErrorResponse> =
        validation(e.message ?: VALIDATION_MESSAGE, e.fieldErrors)

    @ExceptionHandler(NotFoundException::class)
    fun notFound(e: NotFoundException): ResponseEntity<ErrorResponse> =
        ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(ErrorResponse(code = ErrorCode.NOT_FOUND, message = e.message ?: "Не найдено"))

    @ExceptionHandler(SlotTakenException::class)
    fun slotTaken(e: SlotTakenException): ResponseEntity<ErrorResponse> =
        ResponseEntity.status(HttpStatus.CONFLICT)
            .body(ErrorResponse(code = ErrorCode.SLOT_TAKEN, message = e.message ?: "Это время уже занято"))

    private fun validation(
        message: String,
        fieldErrors: List<FieldError> = emptyList(),
    ): ResponseEntity<ErrorResponse> =
        ResponseEntity.status(HttpStatus.BAD_REQUEST)
            .body(
                ErrorResponse(
                    code = ErrorCode.VALIDATION_ERROR,
                    message = message,
                    fieldErrors = fieldErrors.ifEmpty { null },
                ),
            )

    private fun messageFor(code: String?): String =
        when (code) {
            "NotNull" -> "Обязательное поле"
            "Size" -> "Недопустимая длина"
            "Min", "Max" -> "Значение вне допустимых пределов"
            "Pattern" -> "Неверный формат"
            else -> "Некорректное значение"
        }

    private companion object {
        const val VALIDATION_MESSAGE = "Некорректные данные запроса"
    }
}
