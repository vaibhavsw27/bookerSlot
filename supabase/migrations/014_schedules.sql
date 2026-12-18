-- Build My meetings and slot sheets for the signed-in user.
-- Remember opened links, respect private rosters and hide other users' identities.
BEGIN;

CREATE TABLE private.meeting_memberships (
    meeting_id UUID REFERENCES public.meetings(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    hidden BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (meeting_id, user_id)
);
ALTER TABLE private.meeting_memberships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.meeting_memberships FROM PUBLIC, anon, authenticated;

-- A link-only meeting appears on the dashboard after the user opens its exact ID.
CREATE FUNCTION public.get_schedules(p_meeting UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    viewer UUID := auth.uid();
    result JSONB;
BEGIN
    IF viewer IS NULL OR NOT EXISTS (
        SELECT 1 FROM auth.users u WHERE u.id = viewer AND u.email_confirmed_at IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Sign in with a verified email first.';
    END IF;

    IF p_meeting IS NOT NULL THEN
        INSERT INTO private.meeting_memberships (meeting_id, user_id)
        SELECT m.id, viewer FROM public.meetings m
        WHERE m.id = p_meeting AND m.access_type = 'public'
          AND m.host_id <> viewer
          AND m.status IN ('published','live','paused','completed')
        ON CONFLICT DO NOTHING;
    END IF;

    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id, 'title', m.title, 'course', coalesce(m.course_code,''),
        'venue', coalesce(m.venue,''), 'meet', coalesce(m.meet_link,''),
        'host', h.email, 'admin', m.host_id = viewer,
        'minutes', m.slot_duration, 'visible', m.show_participants,
        'group', m.booking_type = 'group', 'rank', m.allocation_mode = 'ranked',
        'notice', coalesce(m.announcement,''), 'paused', m.status = 'paused',
        'closed', m.status <> 'published',
        'number', (SELECT g.group_number::text FROM public.group_representatives g
                   WHERE g.meeting_id = m.id AND g.user_id = viewer),
        'choices', coalesce((SELECT jsonb_agg(p.slot_number - 1 ORDER BY p.preference_rank)
                    FROM public.preferences p
                    WHERE p.meeting_id = m.id AND p.user_id = viewer),'[]'::jsonb),
        'submitted', (SELECT count(DISTINCT p.user_id) FROM public.preferences p
                      WHERE p.meeting_id = m.id),
        'slots', (
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'time', s.start_time, 'gap', s.break_after_minutes,
                'owner', CASE
                    WHEN b.user_id IS NULL THEN NULL
                    WHEN b.user_id = viewer THEN 'You'
                    WHEN m.host_id <> viewer AND NOT m.show_participants THEN 'Private'
                    WHEN b.group_number IS NOT NULL THEN 'Group ' || b.group_number
                    ELSE participant.email END,
                'status', CASE latest.event_type
                    WHEN 'started' THEN 'Live'
                    WHEN 'completed' THEN 'Done'
                    WHEN 'absent' THEN 'Skipped' END
            )) ORDER BY s.slot_number)
            FROM public.slots s
            LEFT JOIN public.bookings b
                ON b.meeting_id = s.meeting_id AND b.slot_number = s.slot_number
            LEFT JOIN public.profiles participant ON participant.id = b.user_id
            LEFT JOIN LATERAL (
                SELECT e.event_type FROM public.queue_events e
                WHERE e.meeting_id = s.meeting_id AND e.slot_number = s.slot_number
                ORDER BY e.id DESC LIMIT 1
            ) latest ON TRUE
            WHERE s.meeting_id = m.id
        )
    ) ORDER BY m.start_time, m.id), '[]'::jsonb)
    INTO result
    FROM public.meetings m
    JOIN public.profiles h ON h.id = m.host_id
    LEFT JOIN private.meeting_memberships member
        ON member.meeting_id = m.id AND member.user_id = viewer
    WHERE EXISTS (SELECT 1 FROM public.slots s WHERE s.meeting_id = m.id)
      AND (m.host_id = viewer OR (
        m.status IN ('published','live','paused','completed')
        AND ((m.access_type = 'invite_only' AND private.is_meeting_invited(m.id))
          OR (m.access_type = 'public' AND (member.user_id IS NOT NULL OR m.id = p_meeting)))
        AND (member.hidden IS NOT TRUE OR m.id = p_meeting
          OR (m.status = 'published' AND (
            EXISTS (SELECT 1 FROM public.bookings b WHERE b.meeting_id = m.id AND b.user_id = viewer)
            OR EXISTS (SELECT 1 FROM public.preferences p WHERE p.meeting_id = m.id AND p.user_id = viewer)
          )))
      ));
    RETURN result;
END;
$$;

-- Leaving releases an open booking. Once the queue starts, only hide the sheet.
CREATE FUNCTION public.leave_meeting(p_meeting UUID, p_closed BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    viewer UUID := auth.uid();
    current_state TEXT;
BEGIN
    SELECT m.status INTO current_state FROM public.meetings m
    WHERE m.id = p_meeting AND m.host_id <> viewer
      AND m.status IN ('published','live','paused','completed')
      AND ((m.access_type = 'invite_only' AND private.is_meeting_invited(m.id))
        OR (m.access_type = 'public' AND EXISTS (
            SELECT 1 FROM private.meeting_memberships x
            WHERE x.meeting_id = m.id AND x.user_id = viewer
        )))
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Meeting unavailable.'; END IF;
    IF p_closed IS DISTINCT FROM (current_state <> 'published') THEN
        RAISE EXCEPTION 'Queue changed. Refresh and try again.';
    END IF;
    IF NOT p_closed THEN
        DELETE FROM public.bookings WHERE meeting_id = p_meeting AND user_id = viewer;
        DELETE FROM public.preferences WHERE meeting_id = p_meeting AND user_id = viewer;
        DELETE FROM public.group_representatives WHERE meeting_id = p_meeting AND user_id = viewer;
    END IF;
    INSERT INTO private.meeting_memberships (meeting_id,user_id,hidden)
    VALUES (p_meeting,viewer,TRUE)
    ON CONFLICT (meeting_id,user_id) DO UPDATE SET hidden = TRUE;
END;
$$;

CREATE INDEX queue_events_slot_idx ON public.queue_events (meeting_id, slot_number, id DESC);

REVOKE ALL ON FUNCTION public.get_schedules(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_meeting(UUID,BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_schedules(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_meeting(UUID,BOOLEAN) TO authenticated;

COMMIT;
