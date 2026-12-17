CREATE TABLE IF NOT EXISTS course_intake (
  request_key TEXT PRIMARY KEY NOT NULL,
  reference TEXT UNIQUE NOT NULL,
  token_digest TEXT UNIQUE NOT NULL,
  fingerprint TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  course_json TEXT NOT NULL CHECK (json_valid(course_json))
) STRICT;

CREATE INDEX IF NOT EXISTS course_intake_phone_time
  ON course_intake (contact_phone, received_at);

CREATE TABLE IF NOT EXISTS course_followup (
  id TEXT PRIMARY KEY NOT NULL,
  request_key TEXT NOT NULL REFERENCES course_intake(request_key),
  kind TEXT NOT NULL CHECK (kind IN ('CANCELLATION', 'DISPUTE')),
  message TEXT NOT NULL,
  received_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS course_followup_request_time
  ON course_followup (request_key, received_at);

CREATE TABLE IF NOT EXISTS contact_intake (
  id TEXT PRIMARY KEY NOT NULL,
  received_at INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL
) STRICT;

CREATE VIEW IF NOT EXISTS demandes_a_traiter AS
SELECT reference,
       datetime(received_at / 1000, 'unixepoch') AS recue_a_abidjan,
       json_extract(course_json, '$.parentName') AS client,
       contact_phone AS telephone,
       json_extract(course_json, '$.journey') AS parcours,
       json_extract(course_json, '$.subjectName') AS matiere,
       json_extract(course_json, '$.className') AS classe,
       json_extract(course_json, '$.totalPrice') AS montant_fcfa,
       json_extract(course_json, '$.sessions') AS seances,
       json_extract(course_json, '$.courseFormat') AS format,
       json_extract(course_json, '$.commune') AS commune,
       json_extract(course_json, '$.quartier') AS quartier,
       json_extract(course_json, '$.addressHint') AS adresse,
       json_extract(course_json, '$.objective') AS objectif,
       json_extract(course_json, '$.cadence') AS echeancier,
       (SELECT kind || ' · ' || message FROM course_followup
         WHERE course_followup.request_key = course_intake.request_key
         ORDER BY received_at DESC LIMIT 1) AS dernier_message
  FROM course_intake ORDER BY received_at DESC;
