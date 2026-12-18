-- Book, move or cancel the signed-in participant's slot as one transaction.
-- Slot numbers start at 1. A move or cancellation must name the current slot.
-- Locking the meeting serializes changes; it does not promise network arrival order.
BEGIN;

CREATE FUNCTION public.change_booking(
    p_meeting UUID,
    p_action TEXT,
    p_slot INTEGER DEFAULT NULL,
    p_current_slot INTEGER DEFAULT NULL,
    p_group INTEGER DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    uid UUID := auth.uid();
    sheet public.meetings%ROWTYPE;
    previous INTEGER;
    representative_group INTEGER;
BEGIN
    IF uid IS NULL OR NOT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = uid AND u.email_confirmed_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Sign in with a verified email first.';
    END IF;

    IF p_action IS NULL OR p_action NOT IN ('book', 'move', 'cancel') THEN
        RAISE EXCEPTION 'Unknown booking action.';
    END IF;

    SELECT * INTO sheet FROM public.meetings m
    WHERE m.id = p_meeting AND (
        m.host_id = uid OR m.access_type = 'public'
        OR (m.access_type = 'invite_only' AND private.is_meeting_invited(m.id))
    ) FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Meeting unavailable.';
    END IF;
    IF sheet.status <> 'published' OR sheet.allocation_mode <> 'fcfs' THEN
        RAISE EXCEPTION 'Direct booking changes are closed.';
    END IF;

    SELECT b.slot_number INTO previous FROM public.bookings b
    WHERE b.meeting_id = p_meeting AND b.user_id = uid;

    IF p_action = 'book' AND previous IS NOT NULL THEN
        IF previous = p_slot THEN RETURN previous; END IF;
        RAISE EXCEPTION 'You already have a booking. Use move instead.';
    END IF;
    IF p_action IN ('move', 'cancel') AND
       (previous IS NULL OR previous IS DISTINCT FROM p_current_slot) THEN
        RAISE EXCEPTION 'Booking changed. Refresh the schedule.';
    END IF;

    IF p_action = 'cancel' THEN
        DELETE FROM public.bookings
        WHERE meeting_id = p_meeting AND user_id = uid;
        RETURN NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.slots s
        WHERE s.meeting_id = p_meeting AND s.slot_number = p_slot
    ) THEN
        RAISE EXCEPTION 'Invalid slot.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.meeting_id = p_meeting AND b.slot_number = p_slot AND b.user_id <> uid
    ) THEN
        RAISE EXCEPTION 'Slot already booked. Choose a different time.';
    END IF;

    IF sheet.booking_type = 'group' THEN
        SELECT g.group_number INTO representative_group
        FROM public.group_representatives g
        WHERE g.meeting_id = p_meeting AND g.user_id = uid;

        IF representative_group IS NULL THEN
            IF p_group IS NULL OR p_group NOT BETWEEN 1 AND 999999 THEN
                RAISE EXCEPTION 'Enter a valid group number.';
            END IF;
            INSERT INTO public.group_representatives (meeting_id, group_number, user_id)
            VALUES (p_meeting, p_group, uid) ON CONFLICT DO NOTHING;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'Group already represented.';
            END IF;
            representative_group := p_group;
        ELSIF p_group IS NOT NULL AND p_group <> representative_group THEN
            RAISE EXCEPTION 'You already represent another group.';
        END IF;
    ELSIF p_group IS NOT NULL THEN
        RAISE EXCEPTION 'This meeting uses individual slots.';
    END IF;

    IF p_action = 'book' THEN
        INSERT INTO public.bookings (meeting_id, slot_number, user_id, group_number)
        VALUES (p_meeting, p_slot, uid, representative_group);
    ELSIF previous <> p_slot THEN
        UPDATE public.bookings SET slot_number = p_slot, booked_at = clock_timestamp()
        WHERE meeting_id = p_meeting AND user_id = uid;
    END IF;
    RETURN p_slot;
END;
$$;

REVOKE ALL ON FUNCTION public.change_booking(UUID, TEXT, INTEGER, INTEGER, INTEGER)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_booking(UUID, TEXT, INTEGER, INTEGER, INTEGER)
TO authenticated;

COMMIT;
