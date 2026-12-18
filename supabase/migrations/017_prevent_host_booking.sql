-- Block hosts from booking, moving or ranking slots on their own sheets.
-- Existing reservations can still be cancelled while booking is open.
BEGIN;

CREATE FUNCTION private.prevent_host_booking()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.meetings
        WHERE id = NEW.meeting_id AND host_id = NEW.user_id
    ) THEN
        RAISE EXCEPTION 'Hosts cannot book or rank slots on their own sheet.';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_host_booking
BEFORE INSERT OR UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION private.prevent_host_booking();

CREATE TRIGGER prevent_host_ranking
BEFORE INSERT OR UPDATE ON public.preferences
FOR EACH ROW EXECUTE FUNCTION private.prevent_host_booking();

COMMIT;
