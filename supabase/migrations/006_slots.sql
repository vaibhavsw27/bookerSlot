-- Store numbered time slots and breaks. Only people who can view the meeting can read its slots.
BEGIN;

CREATE TABLE public.slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    meeting_id UUID NOT NULL
        REFERENCES public.meetings(id) ON DELETE CASCADE,
    slot_number INTEGER NOT NULL CHECK (slot_number BETWEEN 1 AND 300),
    start_time TIMESTAMPTZ NOT NULL,
    break_after_minutes INTEGER NOT NULL DEFAULT 0
        CHECK (break_after_minutes BETWEEN 0 AND 1440),
    UNIQUE (meeting_id, slot_number),
    UNIQUE (meeting_id, start_time)
);

ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.slots FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.slots TO authenticated;

CREATE POLICY "View slots of accessible meetings"
ON public.slots FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = slots.meeting_id
    )
);

COMMIT;
