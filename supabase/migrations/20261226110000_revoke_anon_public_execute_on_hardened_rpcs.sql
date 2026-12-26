-- Revoke both PUBLIC and anon EXECUTE grants (default privileges on core schema grant to anon)
REVOKE ALL ON FUNCTION core.book_schedule_slot(UUID, UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.book_schedule_slot(UUID, UUID, UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION core.book_schedule_slot(UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.book_schedule_slot(UUID, UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION core.deduct_pass_atomic(UUID, UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.deduct_pass_atomic(UUID, UUID, INT) TO authenticated;

REVOKE ALL ON FUNCTION core.deduct_pass_atomic(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.deduct_pass_atomic(UUID) TO authenticated;

REVOKE ALL ON FUNCTION core.deduct_inventory_stock_atomic(UUID, UUID, NUMERIC, UUID, TEXT, UUID, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.deduct_inventory_stock_atomic(UUID, UUID, NUMERIC, UUID, TEXT, UUID, TEXT, UUID) TO authenticated;

REVOKE ALL ON FUNCTION core.fn_book_event_plan_with_turnaround_atomic(UUID, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.fn_book_event_plan_with_turnaround_atomic(UUID, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;
