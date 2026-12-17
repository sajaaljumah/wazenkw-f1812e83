CREATE OR REPLACE FUNCTION public.delete_current_user()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _uid uuid := auth.uid();
  _email text;
  _dob date;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'NOT_SIGNED_IN';
  END IF;
  SELECT email INTO _email FROM auth.users WHERE id = _uid;
  IF public.wazen_is_demo_email(_email) THEN
    RAISE EXCEPTION 'DEMO_LOCKED';
  END IF;
  SELECT date_of_birth INTO _dob FROM public.profiles WHERE id = _uid;
  IF _dob IS NOT NULL AND public.calculate_age(_dob) < 18 AND EXISTS (
    SELECT 1 FROM public.family_relationships
    WHERE child_user_id = _uid AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'MINOR_PROTECTED';
  END IF;
  DELETE FROM auth.users WHERE id = _uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_current_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_current_user() TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_deleted_user_by_email(target_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _count integer;
BEGIN
  IF target_email IS NULL OR public.wazen_is_demo_email(target_email) THEN
    RETURN false;
  END IF;
  DELETE FROM auth.users u
  WHERE lower(u.email) = lower(trim(target_email))
    AND (
      u.raw_user_meta_data->>'account_status' = 'deleted'
      OR u.raw_user_meta_data->>'is_deleted' = 'true'
    );
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_deleted_user_by_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_deleted_user_by_email(text) TO anon, authenticated;