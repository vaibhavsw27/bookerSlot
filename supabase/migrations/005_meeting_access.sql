-- Let verified invitees read published private sheets without exposing other invitees' emails.
BEGIN;

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.is_meeting_invited(target_meeting_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.meeting_invites mi
        JOIN auth.users u ON lower(u.email) = mi.email
        WHERE mi.meeting_id = target_meeting_id
        AND u.id = auth.uid()
        AND u.email_confirmed_at IS NOT NULL
    );
$$;

REVOKE ALL ON FUNCTION private.is_meeting_invited(UUID) FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_meeting_invited(UUID) TO authenticated;

CREATE POLICY "Invited users can view published meetings"
ON public.meetings FOR SELECT TO authenticated
USING (
    status IN ('published', 'live', 'paused', 'completed')
    AND access_type = 'invite_only'
    AND private.is_meeting_invited(id)
);

GRANT SELECT ON public.meetings TO authenticated;

COMMIT;
