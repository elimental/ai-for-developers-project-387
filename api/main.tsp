import "@typespec/http";
import "@typespec/openapi3";

using TypeSpec.Http;

@service(#{ title: "Calendar API" })
@server("http://localhost:8080", "Local server")
namespace CalendarApi;

model MeetingType {
  id: int64;

  @minLength(1)
  @maxLength(100)
  name: string;

  @maxLength(500)
  description: string;

  @minValue(30)
  @maxValue(240)
  durationMinutes: int32;
}

model CreateMeetingTypeRequest {
  @minLength(1)
  @maxLength(100)
  name: string;

  @maxLength(500)
  description: string;

  @minValue(30)
  @maxValue(240)
  durationMinutes: int32;
}

model Booking {
  id: int64;
  meetingTypeId: int64;
  meetingTypeName: string;

  @minLength(1)
  @maxLength(100)
  guestName: string;

  @maxLength(254)
  guestEmail: string;

  @minLength(1)
  @maxLength(50)
  topic: string;

  startTime: utcDateTime;
  endTime: utcDateTime;
}

model CreateBookingRequest {
  meetingTypeId: int64;

  @minLength(1)
  @maxLength(100)
  guestName: string;

  @minLength(3)
  @maxLength(254)
  @pattern("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")
  guestEmail: string;

  @doc("Тема встречи. После обрезки пробелов по краям: 1–50 символов (длину проверяет сервер, поэтому maxLength здесь не задан).")
  @minLength(1)
  topic: string;

  startTime: utcDateTime;
}

model AvailableSlot {
  startTime: utcDateTime;
  endTime: utcDateTime;
}

enum ErrorCode {
  VALIDATION_ERROR,
  NOT_FOUND,
  SLOT_TAKEN,
}

model FieldError {
  field: string;
  message: string;
}

model ErrorResponse {
  code: ErrorCode;
  message: string;
  fieldErrors?: FieldError[];
}

model CreatedResponse<T> {
  @statusCode statusCode: 201;
  @body body: T;
}

model BadRequestResponse {
  @statusCode statusCode: 400;
  @body body: ErrorResponse;
}

model NotFoundResponse {
  @statusCode statusCode: 404;
  @body body: ErrorResponse;
}

model ConflictResponse {
  @statusCode statusCode: 409;
  @body body: ErrorResponse;
}

@route("/meeting-types")
interface MeetingTypes {
  @get list(): MeetingType[];
  @post create(@body body: CreateMeetingTypeRequest):
    | CreatedResponse<MeetingType>
    | BadRequestResponse;
  @get read(@path id: int64): MeetingType | NotFoundResponse;
}

@route("/meeting-types/{meetingTypeId}/slots")
interface Slots {
  @get list(@path meetingTypeId: int64): AvailableSlot[] | NotFoundResponse;
}

@route("/bookings")
interface Bookings {
  @get list(@query includePast?: boolean): Booking[];
  @post create(@body body: CreateBookingRequest):
    | CreatedResponse<Booking>
    | BadRequestResponse
    | NotFoundResponse
    | ConflictResponse;
}
