-- Test the Data API role with synthetic claims. No accounts or rows are created.
BEGIN;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
  account jsonb := jsonb_build_object('role', 'authenticated', 'sub', gen_random_uuid());
  denied jsonb;
BEGIN
  IF has_function_privilege('anon', 'public.suruchi_report(text,jsonb)', 'execute') THEN
    RAISE EXCEPTION 'Anonymous role can execute the reporting function';
  END IF;
  PERFORM set_config('request.jwt.claims', account::text, true);
  IF public.suruchi_report('access') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION 'Signed-in account rejected';
  END IF;
  FOREACH denied IN ARRAY ARRAY[
    '{}'::jsonb, account - 'sub', account || '{"is_anonymous":true}'::jsonb,
    account || '{"role":"anon"}'::jsonb
  ] LOOP
    PERFORM set_config('request.jwt.claims', denied::text, true);
    BEGIN
      PERFORM public.suruchi_report('access');
      RAISE EXCEPTION 'Unexpected reporting access';
    EXCEPTION WHEN insufficient_privilege THEN
      IF SQLERRM <> 'Reporting access denied.' THEN RAISE; END IF;
    END;
  END LOOP;
END
$test$;
ROLLBACK;
