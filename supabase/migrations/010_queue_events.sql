-- Record slot status changes and whole-queue pauses or resumes.
-- Only the meeting host can read the full event history.
BEGIN;

CREATE TABLE public.queue_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meeting_id UUID NOT NULL
        REFERENCES public.meetings(id) ON DELETE CASCADE,
    slot_number INTEGER,
    event_type TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),

    FOREIGN KEY (meeting_id, slot_number)
        REFERENCES public.slots(meeting_id, slot_number)
        ON DELETE CASCADE,

    CHECK (
        (slot_number IS NOT NULL AND event_type IN
            ('started', 'completed', 'absent', 'reopened'))
        OR
        (slot_number IS NULL AND event_type IN ('paused', 'resumed'))
    )
);

CREATE INDEX queue_events_meeting_idx
ON public.queue_events (meeting_id, id DESC);

ALTER TABLE public.queue_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.queue_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.queue_events TO authenticated;

CREATE POLICY "Hosts can read their queue history"
ON public.queue_events FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = queue_events.meeting_id
          AND m.host_id = (SELECT auth.uid())
    )
);

COMMIT;
