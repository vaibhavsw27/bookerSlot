-- Publish a confirmed sheet, its slots, breaks and invitations in one transaction.
-- The host is always the signed-in user. The Meet link is supplied by the host.
BEGIN;

CREATE FUNCTION public.publish_meeting(sheet JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    host UUID := auth.uid();
    mid UUID;
    n INTEGER := (sheet->>'count')::INTEGER;
    mins INTEGER := (sheet->>'minutes')::INTEGER;
    t TIMESTAMPTZ := (sheet->>'start')::TIMESTAMPTZ;
    room TEXT := NULLIF(trim(sheet->>'venue'), '');
    link TEXT := NULLIF(trim(sheet->>'meet'), '');
    guests TEXT[] := ARRAY(
        SELECT DISTINCT lower(trim(email))
        FROM regexp_split_to_table(coalesce(sheet->>'roster',''), '[,[:space:]]+') AS email
        WHERE trim(email) <> ''
    );
    gaps INTEGER[] := array_fill(0, ARRAY[300]);
    b RECORD;
BEGIN
    IF host IS NULL OR sheet->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN
        RAISE EXCEPTION 'Sign in and confirm the sheet first.';
    END IF;

    IF n IS NULL OR n NOT BETWEEN 1 AND 300 OR t IS NULL OR NOT isfinite(t) THEN
        RAISE EXCEPTION 'Invalid slot count or start time.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM unnest(guests) AS email
        WHERE email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    ) THEN
        RAISE EXCEPTION 'Invalid invitation email.';
    END IF;

    IF (room IS NULL AND link IS NULL)
       OR (link IS NOT NULL AND link !~ '^https://meet[.]google[.]com/[^[:space:]]+$') THEN
        RAISE EXCEPTION 'Enter a room or valid Google Meet link.';
    END IF;

    FOR b IN SELECT * FROM jsonb_to_recordset(
        coalesce(sheet->'breaks','[]'::jsonb)
    ) AS x("after" INTEGER, length INTEGER)
    LOOP
        IF b."after" IS NULL OR b."after" NOT BETWEEN 1 AND n - 1
           OR b.length IS NULL OR b.length NOT BETWEEN 1 AND 1440
           OR gaps[b."after"] <> 0 THEN
            RAISE EXCEPTION 'Invalid or duplicate break.';
        END IF;
        gaps[b."after"] := b.length;
    END LOOP;

    INSERT INTO public.meetings (
        host_id, title, course_code, venue, meet_link, start_time,
        slot_duration, total_slots, booking_type, allocation_mode,
        access_type, show_participants, status
    ) VALUES (
        host, trim(sheet->>'title'), sheet->>'course', room, link, t,
        mins, n,
        CASE WHEN sheet->'group' = 'true'::jsonb THEN 'group' ELSE 'individual' END,
        CASE WHEN sheet->'rank' = 'true'::jsonb THEN 'ranked' ELSE 'fcfs' END,
        CASE WHEN cardinality(guests) = 0 THEN 'public' ELSE 'invite_only' END,
        coalesce(sheet->'visible' = 'true'::jsonb, false), 'published'
    ) RETURNING id INTO mid;

    FOR i IN 1..n LOOP
        INSERT INTO public.slots (meeting_id, slot_number, start_time, break_after_minutes)
        VALUES (mid, i, t, gaps[i]);
        t := t + make_interval(mins => mins + gaps[i]);
    END LOOP;

    INSERT INTO public.meeting_invites (meeting_id, email)
    SELECT mid, email FROM unnest(guests) AS email;

    RETURN mid;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_meeting(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_meeting(JSONB) TO authenticated;

COMMIT;
