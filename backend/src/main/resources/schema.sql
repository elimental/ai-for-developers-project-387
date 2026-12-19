CREATE TABLE IF NOT EXISTS meeting_type (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name             varchar(100) NOT NULL,
    description      varchar(500) NOT NULL,
    duration_minutes integer      NOT NULL
);

CREATE TABLE IF NOT EXISTS booking (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meeting_type_id bigint       NOT NULL REFERENCES meeting_type (id),
    guest_name      varchar(100) NOT NULL,
    guest_email     varchar(254) NOT NULL,
    topic           varchar(50)  NOT NULL,
    start_at        timestamptz  NOT NULL,
    end_at          timestamptz  NOT NULL,
    CONSTRAINT booking_time_order CHECK (end_at > start_at),
    CONSTRAINT booking_no_overlap EXCLUDE USING gist (tstzrange(start_at, end_at) WITH &&)
);
