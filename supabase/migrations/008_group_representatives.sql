-- Keep one representative per group, even after a booking is cancelled.
BEGIN;

CREATE TABLE public.group_representatives (
    meeting_id UUID NOT NULL
        REFERENCES public.meetings(id) ON DELETE CASCADE,
    group_number INTEGER NOT NULL CHECK (group_number BETWEEN 1 AND 999999),
    user_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (meeting_id, group_number),
    UNIQUE (meeting_id, user_id),
    UNIQUE (meeting_id, group_number, user_id)
);

ALTER TABLE public.group_representatives ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.group_representatives FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.group_representatives TO authenticated;

CREATE POLICY "Hosts and representatives can view relevant groups"
ON public.group_representatives FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = group_representatives.meeting_id
          AND (m.host_id = (SELECT auth.uid())
               OR group_representatives.user_id = (SELECT auth.uid()))
    )
);

-- Preserve any group bookings made before this migration.
INSERT INTO public.group_representatives (meeting_id, group_number, user_id)
SELECT meeting_id, group_number, user_id
FROM public.bookings WHERE group_number IS NOT NULL;

-- Individual bookings have a NULL group number and skip this check.
ALTER TABLE public.bookings
ADD CONSTRAINT bookings_group_representative_fk
FOREIGN KEY (meeting_id, group_number, user_id)
REFERENCES public.group_representatives (meeting_id, group_number, user_id);

COMMIT;
