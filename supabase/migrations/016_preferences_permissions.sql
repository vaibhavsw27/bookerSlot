-- Save or replace the signed-in user's ranked choices without booking a slot.
-- Restrict direct table writes and provide an explicit host-only delete action.
-- Installing this migration does not delete meetings or preferences.
BEGIN;

CREATE FUNCTION public.save_preferences(
    p_meeting UUID,
    p_slots INTEGER[],
    p_group INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    viewer UUID := auth.uid();
    sheet public.meetings%ROWTYPE;
    group_id INTEGER;
BEGIN
    IF viewer IS NULL OR NOT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = viewer AND u.email_confirmed_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Sign in with a verified email first.';
    END IF;

    SELECT * INTO sheet FROM public.meetings m
    WHERE m.id = p_meeting AND (
        m.host_id = viewer OR m.access_type = 'public'
        OR (m.access_type = 'invite_only' AND private.is_meeting_invited(m.id))
    ) FOR UPDATE;

    IF NOT FOUND THEN RAISE EXCEPTION 'Meeting unavailable.'; END IF;
    IF sheet.status <> 'published' OR sheet.allocation_mode <> 'ranked' THEN
        RAISE EXCEPTION 'Preferences are not open for this meeting.';
    END IF;

    -- Database slot numbers start at 1. The array order determines the rank.
    IF p_slots IS NULL OR cardinality(p_slots) NOT BETWEEN 1 AND 3
       OR array_ndims(p_slots) <> 1 OR (
           SELECT count(*) FROM public.slots s
           WHERE s.meeting_id = p_meeting AND s.slot_number = ANY(p_slots)
       ) <> cardinality(p_slots) THEN
        RAISE EXCEPTION 'Select one to three different slots from this meeting.';
    END IF;

    IF sheet.booking_type = 'group' THEN
        SELECT g.group_number INTO group_id FROM public.group_representatives g
        WHERE g.meeting_id = p_meeting AND g.user_id = viewer;
        IF group_id IS NULL THEN
            IF p_group IS NULL OR p_group NOT BETWEEN 1 AND 999999 THEN
                RAISE EXCEPTION 'Enter a valid group number.';
            END IF;
            INSERT INTO public.group_representatives (meeting_id, group_number, user_id)
            VALUES (p_meeting, p_group, viewer) ON CONFLICT DO NOTHING;
            IF NOT FOUND THEN RAISE EXCEPTION 'Group already represented.'; END IF;
            group_id := p_group;
        ELSIF p_group IS NOT NULL AND p_group <> group_id THEN
            RAISE EXCEPTION 'You already represent another group.';
        END IF;
    ELSIF p_group IS NOT NULL THEN
        RAISE EXCEPTION 'This meeting uses individual slots.';
    END IF;

    -- Replace only this user's previous list. A failure rolls back the entire update.
    DELETE FROM public.preferences WHERE meeting_id = p_meeting AND user_id = viewer;
    INSERT INTO public.preferences
        (meeting_id, user_id, group_number, preference_rank, slot_number)
    SELECT p_meeting, viewer, group_id, position_no::smallint, slot_no
    FROM unnest(p_slots) WITH ORDINALITY AS choices(slot_no, position_no);

    -- Rejoining a previously hidden meeting restores it to My meetings.
    UPDATE private.meeting_memberships SET hidden = FALSE
    WHERE meeting_id = p_meeting AND user_id = viewer AND hidden;
END;
$$;

-- Called only when the host confirms deletion in the app.
CREATE FUNCTION public.delete_meeting(p_meeting UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    DELETE FROM public.meetings WHERE id = p_meeting AND host_id = auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'Meeting unavailable or host access required.'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_preferences(UUID, INTEGER[], INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_meeting(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_preferences(UUID, INTEGER[], INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_meeting(UUID) TO authenticated;

-- Require the app to use the checked functions for changes. Keep existing RLS reads.
REVOKE ALL ON public.profiles, public.meetings, public.meeting_invites,
    public.slots, public.bookings, public.group_representatives, public.preferences,
    public.queue_events, public.booking_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles, public.meetings, public.meeting_invites,
    public.slots, public.bookings, public.group_representatives, public.preferences,
    public.queue_events, public.booking_events TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

COMMIT;
