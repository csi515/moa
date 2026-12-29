-- =============================================================================
-- 20261229000000_drop_consumer_portal_objects.sql 사후 검증 (트랜잭션 내 검증 후 ROLLBACK)
-- 실행: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/consumer_portal_drop_verify.sql
-- =============================================================================
\set ON_ERROR_STOP 1
BEGIN;

DO $$
DECLARE
  v_tbl TEXT;
  v_fn TEXT;
BEGIN
  -- 1. 삭제된 소비자 포털 테이블 8종 부재 검증
  FOREACH v_tbl IN ARRAY ARRAY[
    'core.academy_data_sharing_consents',
    'core.guardian_enrollment_requests',
    'core.guardian_link_attempts',
    'core.guardian_link_tokens',
    'core.parent_invitations',
    'core.org_parent_profiles',
    'core.parent_student_guardians',
    'core.parents'
  ] LOOP
    IF to_regclass(v_tbl) IS NOT NULL THEN
      RAISE EXCEPTION 'FAIL 1: dropped table % still exists', v_tbl;
    END IF;
  END LOOP;

  -- 2. 삭제된 주요 소비자 포털 RPC/헬퍼 함수 부재 검증
  FOREACH v_fn IN ARRAY ARRAY[
    'core.parent_owns_student(uuid,uuid)',
    'core.parent_owns_customer(uuid,uuid)',
    'core.is_org_parent(uuid)',
    'core.get_my_parent_id()',
    'core.get_my_parent_customer_id(uuid)',
    'core.get_my_parent_portal_tree()',
    'core.invite_parent_member(uuid,uuid,text)',
    'core.redeem_guardian_link_token(text)',
    'core.redeem_guardian_link_token(text,jsonb)',
    'core.request_guardian_enrollment(uuid,uuid,jsonb,text)',
    'core.submit_customer_join_request(uuid,text,text,text,text,text,jsonb)',
    'core.claim_store_token_v2(text)',
    'core.consume_customer_qr(text,uuid)'
  ] LOOP
    IF to_regprocedure(v_fn) IS NOT NULL THEN
      RAISE EXCEPTION 'FAIL 2: dropped function % still exists', v_fn;
    END IF;
  END LOOP;

  -- 3. 의도적 유지 테이블 존재 검증 (공개 상담 및 직원 보호자 명부)
  FOREACH v_tbl IN ARRAY ARRAY[
    'core.customer_join_requests',
    'core.parent_student_links',
    'core.customers',
    'core.students',
    'core.student_enrollments'
  ] LOOP
    IF to_regclass(v_tbl) IS NULL THEN
      RAISE EXCEPTION 'FAIL 3: retained table % is missing', v_tbl;
    END IF;
  END LOOP;

  -- 4. 유지 함수 존재 검증
  FOREACH v_fn IN ARRAY ARRAY[
    'core.submit_public_consultation(uuid,text,text,text,text)',
    'core.approve_customer_join_request(uuid,text)',
    'core.reject_customer_join_request(uuid,text)',
    'core.replace_org_parent_student_links(uuid,jsonb)',
    'core.check_rate_limit(uuid,text)',
    'core.delete_my_account()',
    'core.get_push_tokens_for_customer(uuid,uuid)',
    'core.update_customer_phone_atomic(text)',
    'core.request_payment_cash_receipt(uuid)',
    'core.join_waitlist(uuid,text,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
    'core.cancel_waitlist(uuid,uuid)',
    'piano.request_song_completion(uuid,uuid,text,text,text)'
  ] LOOP
    IF to_regprocedure(v_fn) IS NULL THEN
      RAISE EXCEPTION 'FAIL 4: retained function % is missing', v_fn;
    END IF;
  END LOOP;

  -- 5. 유지 테이블의 트리거가 정리되었는지 검증
  IF EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'core'
      AND t.tgname IN ('trg_sync_parent_link_to_guardian', 'trg_sync_customer_to_global')
  ) THEN
    RAISE EXCEPTION 'FAIL 5: legacy consumer sync triggers still exist';
  END IF;

  RAISE NOTICE 'PASS: consumer portal drop & retained structures verified';
END $$;

ROLLBACK;
