-- Store each scheduling sheet, its host, meeting link and settings. Hosts manage their own sheets.
BEGIN;

CREATE TABLE public.meetings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    course_code TEXT,
    venue TEXT,
    meet_link TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    slot_duration INTEGER NOT NULL CHECK (slot_duration BETWEEN 1 AND 180),
    total_slots INTEGER NOT NULL CHECK (total_slots BETWEEN 1 AND 300),
    booking_type TEXT NOT NULL DEFAULT 'individual'
        CHECK (booking_type IN ('individual', 'group')),
    allocation_mode TEXT NOT NULL DEFAULT 'fcfs'
        CHECK (allocation_mode IN ('fcfs', 'ranked')),
    access_type TEXT NOT NULL DEFAULT 'invite_only'
        CHECK (access_type IN ('invite_only', 'organization', 'public')),
    allowed_domain TEXT,
    show_participants BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published', 'live', 'paused', 'completed', 'cancelled')),
    announcement TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (length(trim(title)) > 0),
    CHECK (access_type <> 'organization' OR NULLIF(trim(allowed_domain), '') IS NOT NULL)
);

ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hosts can view their meetings"
ON public.meetings FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = host_id);

CREATE POLICY "Hosts can create meetings"
ON public.meetings FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = host_id);

CREATE POLICY "Hosts can update their meetings"
ON public.meetings FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = host_id)
WITH CHECK ((SELECT auth.uid()) = host_id);

CREATE POLICY "Hosts can delete their meetings"
ON public.meetings FOR DELETE TO authenticated
USING ((SELECT auth.uid()) = host_id);

CREATE INDEX meetings_host_id_idx ON public.meetings(host_id);

COMMIT;
