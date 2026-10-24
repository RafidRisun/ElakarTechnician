-- Legacy accounts retain null for information that has never been collected.
ALTER TABLE providers
 ADD COLUMN present_address text CHECK(present_address IS NULL OR length(present_address) BETWEEN 2 AND 500),
 ADD COLUMN permanent_address text CHECK(permanent_address IS NULL OR length(permanent_address) BETWEEN 2 AND 500),
 ADD COLUMN workshop_address text CHECK(workshop_address IS NULL OR length(workshop_address) BETWEEN 2 AND 500),
 ADD COLUMN gender text CHECK(gender IS NULL OR gender IN ('male','female','other')),
 ADD COLUMN date_of_birth date;
