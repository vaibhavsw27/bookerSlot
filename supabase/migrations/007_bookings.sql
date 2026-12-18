-- Store confirmed bookings and prevent duplicate slots, users and groups.
BEGIN;

CREATE TABLE public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    meeting_id UUID NOT NULL,
    slot_number INTEGER NOT NULL,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    group_number INTEGER CHECK (group_number BETWEEN 1 AND 999999),
    booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (meeting_id, slot_number)
        REFERENCES public.slots(meeting_id, slot_number) ON DELETE CASCADE,
    UNIQUE (meeting_id, slot_number),
    UNIQUE (meeting_id, user_id),
    UNIQUE (meeting_id, group_number)
);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bookings TO authenticated;

CREATE POLICY "Hosts and bookers can view relevant bookings"
ON public.bookings FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = bookings.meeting_id
          AND (m.host_id = (SELECT auth.uid())
               OR bookings.user_id = (SELECT auth.uid()))
    )
);

COMMIT;
