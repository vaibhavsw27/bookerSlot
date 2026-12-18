-- Let the host pin, edit or clear one announcement and run a meeting queue.
-- Changes and history are recorded together. Installing this script changes no meeting data.
BEGIN;

CREATE FUNCTION public.set_announcement(p_meeting UUID, p_message TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF p_message IS NULL OR length(trim(p_message)) > 500 THEN
        RAISE EXCEPTION 'Use at most 500 characters. Send an empty string to clear the announcement.';
    END IF;

    UPDATE public.meetings
    SET announcement = NULLIF(trim(p_message), ''), updated_at = clock_timestamp()
    WHERE id = p_meeting AND host_id = auth.uid()
      AND status IN ('published','live','paused');

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Meeting unavailable or host access required.';
    END IF;
END;
$$;

-- Use one-based slot numbers. Pause and resume apply to the entire live queue.
CREATE FUNCTION public.manage_queue(
    p_meeting UUID, p_action TEXT, p_slot INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    state TEXT;
    previous TEXT;
BEGIN
    -- Use the same meeting lock as booking changes.
    SELECT m.status INTO state
    FROM public.meetings m
    WHERE m.id = p_meeting AND m.host_id = auth.uid()
      AND m.status IN ('published','live','paused')
      AND m.allocation_mode = 'fcfs'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Queue unavailable or host access required.';
    END IF;

    IF p_action IN ('paused','resumed') THEN
        IF p_slot IS NOT NULL OR
           (p_action = 'paused' AND state <> 'live') OR
           (p_action = 'resumed' AND state <> 'paused') THEN
            RAISE EXCEPTION 'Only a live queue can pause and only a paused queue can resume.';
        END IF;
        state := CASE WHEN p_action = 'paused' THEN 'paused' ELSE 'live' END;
    ELSE
        IF p_action IS NULL OR p_action NOT IN ('started','completed','absent','reopened') THEN
            RAISE EXCEPTION 'Invalid queue action.';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.meeting_id = p_meeting AND b.slot_number = p_slot
        ) THEN
            RAISE EXCEPTION 'Choose a booked slot.';
        END IF;

        SELECT e.event_type INTO previous
        FROM public.queue_events e
        WHERE e.meeting_id = p_meeting AND e.slot_number = p_slot
        ORDER BY e.id DESC LIMIT 1;

        previous := coalesce(previous, 'waiting');

        IF p_action = 'started' THEN
            IF previous NOT IN ('waiting','reopened') OR state = 'paused' THEN
                RAISE EXCEPTION 'Resume the queue and choose a waiting slot.';
            END IF;
            IF EXISTS (
                SELECT 1 FROM (
                    SELECT DISTINCT ON (e.slot_number) e.event_type
                    FROM public.queue_events e
                    WHERE e.meeting_id = p_meeting AND e.slot_number IS NOT NULL
                    ORDER BY e.slot_number, e.id DESC
                ) latest WHERE latest.event_type = 'started'
            ) THEN
                RAISE EXCEPTION 'Finish the current slot before starting another.';
            END IF;
        ELSIF p_action = 'completed' AND previous <> 'started' THEN
            RAISE EXCEPTION 'Only a slot in progress can be completed.';
        ELSIF p_action = 'absent' AND previous NOT IN ('waiting','reopened','started') THEN
            RAISE EXCEPTION 'Reopen this slot first.';
        ELSIF p_action = 'reopened' AND previous NOT IN ('completed','absent') THEN
            RAISE EXCEPTION 'Only completed or absent slots can be reopened.';
        END IF;

        -- The first start or absence closes booking changes for the entire sheet.
        IF state = 'published' THEN state := 'live'; END IF;
    END IF;

    UPDATE public.meetings SET status = state, updated_at = clock_timestamp()
    WHERE id = p_meeting;

    INSERT INTO public.queue_events (meeting_id, slot_number, event_type)
    VALUES (p_meeting, p_slot, p_action);
END;
$$;

REVOKE ALL ON FUNCTION public.set_announcement(UUID,TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.manage_queue(UUID,TEXT,INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_announcement(UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_queue(UUID,TEXT,INTEGER) TO authenticated;

COMMIT;
