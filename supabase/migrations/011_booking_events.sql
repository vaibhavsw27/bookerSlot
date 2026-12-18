-- Log successful bookings, moves and cancellations for the host.
-- Deleting a meeting removes its history. Failed transactions leave no events.
BEGIN;

CREATE TABLE public.booking_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meeting_id UUID NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL,
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    group_number INTEGER,
    event_type TEXT NOT NULL CHECK (event_type IN ('booked', 'moved', 'cancelled')),
    old_slot INTEGER,
    new_slot INTEGER,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX booking_events_meeting_idx
ON public.booking_events (meeting_id, id DESC);

ALTER TABLE public.booking_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.booking_events TO authenticated;

CREATE POLICY "Hosts can read booking history"
ON public.booking_events FOR SELECT TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.meetings m
    WHERE m.id = booking_events.meeting_id
      AND m.host_id = (SELECT auth.uid())
));

CREATE FUNCTION private.log_booking_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    b public.bookings%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        b := OLD;
    ELSE
        b := NEW;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.slot_number = NEW.slot_number THEN
        RETURN NULL;
    END IF;

    INSERT INTO public.booking_events (
        meeting_id, booking_id, user_id, group_number,
        event_type, old_slot, new_slot
    )
    SELECT m.id, b.id, p.id, b.group_number,
        CASE TG_OP WHEN 'INSERT' THEN 'booked'
                   WHEN 'UPDATE' THEN 'moved'
                   ELSE 'cancelled' END,
        OLD.slot_number, NEW.slot_number
    FROM public.meetings m
    LEFT JOIN public.profiles p ON p.id = b.user_id
    WHERE m.id = b.meeting_id;

    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.log_booking_event()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER log_booking_changes
AFTER INSERT OR UPDATE OF slot_number OR DELETE
ON public.bookings
FOR EACH ROW EXECUTE FUNCTION private.log_booking_event();

COMMIT;
