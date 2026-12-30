-- 2단계: 소비자 로그인 제거 후 프론트엔드에서 미사용 중인 레거시 소비자 RPC 외부 실행 권한 회수
-- 테이블/데이터는 삭제하지 않고 EXECUTE 권한만 회수하여 안전하게 노출을 차단합니다.

DO $$
BEGIN
  IF to_regprocedure('public.verify_and_link_remote_customer(uuid, text, text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.verify_and_link_remote_customer(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.update_customer_phone_atomic(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_customer_phone_atomic(text) FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('core.create_parent_invite_link_tokens(uuid, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION core.create_parent_invite_link_tokens(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;
