-- End a session without deleting its bookings, preferences or attendance.
-- Hosts see the full record. Students see only their own historical slot details.
BEGIN;

CREATE FUNCTION public.end_session(p_meeting UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM 1 FROM public.meetings
    WHERE id = p_meeting AND host_id = auth.uid()
      AND status IN ('published','live','paused')
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Session already ended or host access required.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM (
            SELECT DISTINCT ON (slot_number) event_type
            FROM public.queue_events
            WHERE meeting_id = p_meeting AND slot_number IS NOT NULL
            ORDER BY slot_number, id DESC
        ) AS latest WHERE event_type = 'started'
    ) THEN
        RAISE EXCEPTION 'Mark the current slot done or absent before ending the session.';
    END IF;
    UPDATE public.meetings SET status = 'completed', updated_at = now()
    WHERE id = p_meeting;
END;
$$;

REVOKE ALL ON FUNCTION public.end_session(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.end_session(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_schedules(p_meeting UUID DEFAULT NULL)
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
        'ended', m.status = 'completed', 'closed', m.status <> 'published',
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
                    WHEN m.status = 'completed' AND m.host_id <> viewer THEN NULL
                    WHEN m.host_id <> viewer AND NOT m.show_participants THEN 'Private'
                    WHEN b.group_number IS NOT NULL THEN 'Group ' || b.group_number
                    ELSE participant.email END,
                'status', CASE WHEN m.status = 'completed' AND m.host_id <> viewer AND b.user_id IS DISTINCT FROM viewer THEN NULL ELSE CASE latest.event_type
                    WHEN 'started' THEN 'Live'
                    WHEN 'completed' THEN 'Done'
                    WHEN 'absent' THEN 'Skipped' END END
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

COMMIT;
