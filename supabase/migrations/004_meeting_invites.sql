-- Store one invitation per email per meeting and let only the host manage the roster.
BEGIN;

CREATE TABLE public.meeting_invites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    meeting_id UUID NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (email = lower(trim(email))),
    CHECK (email LIKE '%_@_%._%'),
    UNIQUE (meeting_id, email)
);

ALTER TABLE public.meeting_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hosts can manage meeting invitations"
ON public.meeting_invites FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = meeting_id AND m.host_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.meetings m
        WHERE m.id = meeting_id AND m.host_id = (SELECT auth.uid())
    )
);

CREATE INDEX meeting_invites_email_idx ON public.meeting_invites(email);

COMMIT;
