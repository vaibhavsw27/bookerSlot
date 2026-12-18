-- Store up to three ranked choices per participant without reserving slots.
BEGIN;

CREATE TABLE public.preferences (
    meeting_id UUID NOT NULL,
    user_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    group_number INTEGER,
    preference_rank SMALLINT NOT NULL CHECK (preference_rank BETWEEN 1 AND 3),
    slot_number INTEGER NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (meeting_id, user_id, preference_rank),
    UNIQUE (meeting_id, user_id, slot_number),

    FOREIGN KEY (meeting_id, slot_number)
        REFERENCES public.slots(meeting_id, slot_number) ON DELETE CASCADE,

    FOREIGN KEY (meeting_id, group_number, user_id)
        REFERENCES public.group_representatives(meeting_id, group_number, user_id)
        ON DELETE CASCADE
);

ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.preferences TO authenticated;

CREATE POLICY "Hosts and participants can view relevant preferences"
ON public.preferences FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = preferences.meeting_id
          AND (m.host_id = (SELECT auth.uid())
               OR preferences.user_id = (SELECT auth.uid()))
    )
);

COMMIT;
