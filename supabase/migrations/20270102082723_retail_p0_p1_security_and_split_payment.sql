-- P0-1: core.sales RLS command-specific split (remove over-permissive ALL policy)
DROP POLICY IF EXISTS sales_dynamic_finance_rbac_write ON core.sales;
DROP POLICY IF EXISTS sales_dynamic_finance_rbac_insert ON core.sales;
DROP POLICY IF EXISTS sales_dynamic_finance_rbac_update ON core.sales;
DROP POLICY IF EXISTS sales_dynamic_finance_rbac_delete ON core.sales;

CREATE POLICY sales_dynamic_finance_rbac_insert
  ON core.sales
  FOR INSERT
  TO authenticated
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'sales.create'::text)
  );

CREATE POLICY sales_dynamic_finance_rbac_update
  ON core.sales
  FOR UPDATE
  TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'sales.create'::text)
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'sales.create'::text)
  );

CREATE POLICY sales_dynamic_finance_rbac_delete
  ON core.sales
  FOR DELETE
  TO authenticated
  USING (core.is_org_owner_or_admin(organization_id));

-- P0-2: core.stock_lots RLS hardening (staff SELECT, admin write)
DROP POLICY IF EXISTS stock_lots_org_isolation ON core.stock_lots;
DROP POLICY IF EXISTS core_stock_lots_select ON core.stock_lots;
DROP POLICY IF EXISTS core_stock_lots_admin ON core.stock_lots;

CREATE POLICY core_stock_lots_select
  ON core.stock_lots
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id));

CREATE POLICY core_stock_lots_admin
  ON core.stock_lots
  FOR ALL
  TO authenticated
  USING (core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_admin(organization_id));

-- P0-3: revoke direct EXECUTE on internal wallet helper
REVOKE ALL ON FUNCTION core._credit_wallet_ensure(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- P1-2: tighten 8 SELECT policies from is_org_member -> is_org_staff_actor
DROP POLICY IF EXISTS credit_wallets_select ON core.credit_wallets;
CREATE POLICY credit_wallets_select
  ON core.credit_wallets
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS credit_transactions_select ON core.credit_transactions;
CREATE POLICY credit_transactions_select
  ON core.credit_transactions
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS core_point_accounts_select ON core.point_accounts;
CREATE POLICY core_point_accounts_select
  ON core.point_accounts
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS core_point_transactions_select ON core.point_transactions;
CREATE POLICY core_point_transactions_select
  ON core.point_transactions
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS core_products_select ON core.products;
CREATE POLICY core_products_select
  ON core.products
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS core_product_categories_select ON core.product_categories;
CREATE POLICY core_product_categories_select
  ON core.product_categories
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS core_product_variants_select ON core.product_variants;
CREATE POLICY core_product_variants_select
  ON core.product_variants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM core.products p
      WHERE p.id = product_variants.product_id
        AND (core.is_org_staff_actor(p.organization_id) OR core.is_org_admin(p.organization_id))
    )
  );

DROP POLICY IF EXISTS stock_locations_member_select ON core.stock_locations;
CREATE POLICY stock_locations_member_select
  ON core.stock_locations
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

-- P1-1: harden core.apply_stock_movement_lot_atomic
CREATE OR REPLACE FUNCTION core.apply_stock_movement_lot_atomic(
  p_organization_id uuid,
  p_product_id uuid,
  p_variant_id uuid,
  p_movement_type core.stock_movement_type,
  p_quantity numeric,
  p_lot_number text DEFAULT NULL::text,
  p_expiry_date date DEFAULT NULL::date,
  p_location_name text DEFAULT NULL::text,
  p_reference_type text DEFAULT NULL::text,
  p_reference_id uuid DEFAULT NULL::uuid,
  p_reason text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'core', 'public'
AS $function$
DECLARE
  v_mov_id uuid;
  v_product_org uuid;
  v_variant_product uuid;
  v_existing_qty numeric;
  v_after_qty numeric;
  v_lot_trimmed text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', '인증이 필요합니다.');
  END IF;

  IF NOT core.is_org_admin(p_organization_id) THEN
    RETURN jsonb_build_object('success', false, 'error', '권한이 없습니다.');
  END IF;

  IF p_quantity IS NULL OR p_quantity = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', '수량은 0이 아니어야 합니다.');
  END IF;

  SELECT p.organization_id INTO v_product_org
  FROM core.products p
  WHERE p.id = p_product_id;

  IF v_product_org IS NULL OR v_product_org <> p_organization_id THEN
    RETURN jsonb_build_object('success', false, 'error', '유효하지 않은 상품입니다.');
  END IF;

  IF p_variant_id IS NOT NULL THEN
    SELECT v.product_id INTO v_variant_product
    FROM core.product_variants v
    WHERE v.id = p_variant_id;
    IF v_variant_product IS NULL OR v_variant_product <> p_product_id THEN
      RETURN jsonb_build_object('success', false, 'error', '유효하지 않은 상품 옵션입니다.');
    END IF;
  END IF;

  v_lot_trimmed := NULLIF(btrim(COALESCE(p_lot_number, '')), '');

  IF v_lot_trimmed IS NOT NULL THEN
    SELECT l.quantity INTO v_existing_qty
    FROM core.stock_lots l
    WHERE l.organization_id = p_organization_id
      AND l.product_id = p_product_id
      AND l.lot_number = v_lot_trimmed
    FOR UPDATE;

    IF NOT FOUND THEN
      IF p_quantity < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', '출고할 로트 재고가 부족합니다.');
      END IF;
      v_after_qty := p_quantity;
    ELSE
      v_after_qty := v_existing_qty + p_quantity;
      IF v_after_qty < 0 THEN
        RETURN jsonb_build_object('success', false, 'error', '로트 재고가 부족합니다.');
      END IF;
    END IF;
  END IF;

  INSERT INTO core.stock_movements (
    organization_id,
    product_id,
    variant_id,
    movement_type,
    quantity,
    lot_number,
    expiry_date,
    reference_type,
    reference_id,
    reason
  ) VALUES (
    p_organization_id,
    p_product_id,
    p_variant_id,
    p_movement_type,
    p_quantity,
    v_lot_trimmed,
    p_expiry_date,
    p_reference_type,
    p_reference_id,
    p_reason
  ) RETURNING id INTO v_mov_id;

  IF v_lot_trimmed IS NOT NULL THEN
    INSERT INTO core.stock_lots (
      organization_id,
      product_id,
      variant_id,
      lot_number,
      expiry_date,
      quantity,
      location_name
    ) VALUES (
      p_organization_id,
      p_product_id,
      p_variant_id,
      v_lot_trimmed,
      p_expiry_date,
      v_after_qty,
      p_location_name
    )
    ON CONFLICT (organization_id, product_id, lot_number)
    DO UPDATE SET
      quantity = v_after_qty,
      expiry_date = COALESCE(EXCLUDED.expiry_date, core.stock_lots.expiry_date),
      location_name = COALESCE(EXCLUDED.location_name, core.stock_lots.location_name),
      updated_at = now();
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'movement_id', v_mov_id,
    'lot_number', v_lot_trimmed,
    'quantity', p_quantity,
    'quantity_after', v_after_qty
  );
END;
$function$;

REVOKE ALL ON FUNCTION core.apply_stock_movement_lot_atomic(
  uuid, uuid, uuid, core.stock_movement_type, numeric, text, date, text, text, uuid, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.apply_stock_movement_lot_atomic(
  uuid, uuid, uuid, core.stock_movement_type, numeric, text, date, text, text, uuid, text
) TO authenticated;

-- P1-4: persist split payment breakdown on core.sales and core.create_sale
ALTER TABLE core.sales
  ADD COLUMN IF NOT EXISTS payment_breakdown jsonb DEFAULT NULL;

DROP FUNCTION IF EXISTS core.create_sale(uuid, uuid, core.payment_method, numeric, jsonb);

CREATE OR REPLACE FUNCTION core.create_sale(
  p_organization_id uuid,
  p_customer_id uuid DEFAULT NULL::uuid,
  p_payment_method core.payment_method DEFAULT 'cash'::core.payment_method,
  p_points_used numeric DEFAULT 0,
  p_items jsonb DEFAULT '[]'::jsonb,
  p_payment_breakdown jsonb DEFAULT NULL::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'core', 'public'
AS $function$
DECLARE
  v_sale core.sales%ROWTYPE;
  v_items_out JSONB;
  v_lines JSONB := '[]'::jsonb;
  v_item JSONB;
  v_idx INT;
  v_n INT;
  v_product_id UUID;
  v_variant_id UUID;
  v_snapshot TEXT;
  v_qty NUMERIC(14, 3);
  v_unit NUMERIC(14, 2);
  v_discount NUMERIC(14, 2);
  v_line_amount NUMERIC(14, 2);
  v_total NUMERIC(14, 2) := 0;
  v_points NUMERIC(14, 2);
  v_product_org UUID;
  v_variant_product UUID;
  v_agg RECORD;
  v_inv RECORD;
  v_available NUMERIC(14, 3);
  v_redeem JSONB;
  v_points_enabled BOOLEAN;
  v_central UUID;
  v_breakdown JSONB := NULL;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION '판매할 상품을 담아 주세요.';
  END IF;

  v_n := jsonb_array_length(p_items);
  IF v_n IS NULL OR v_n < 1 THEN
    RAISE EXCEPTION '판매할 상품을 담아 주세요.';
  END IF;

  IF p_payment_breakdown IS NOT NULL THEN
    IF jsonb_typeof(p_payment_breakdown) <> 'object' THEN
      RAISE EXCEPTION '복합 결제 내역 형식이 올바르지 않습니다.';
    END IF;
    v_breakdown := p_payment_breakdown;
  END IF;

  IF p_customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.customers c
    WHERE c.id = p_customer_id AND c.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization';
  END IF;

  v_central := core.ensure_central_stock_location_id(p_organization_id);

  FOR v_idx IN 0 .. (v_n - 1) LOOP
    v_item := p_items -> v_idx;
    IF v_item IS NULL OR jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION '판매 라인이 올바르지 않습니다.';
    END IF;

    BEGIN
      v_product_id := NULLIF(btrim(COALESCE(v_item->>'product_id', '')), '')::UUID;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION '판매 상품이 없습니다.';
    END;

    IF v_product_id IS NULL THEN
      RAISE EXCEPTION '판매 상품이 없습니다.';
    END IF;

    IF v_item->>'variant_id' IS NULL OR btrim(v_item->>'variant_id') = '' OR lower(btrim(v_item->>'variant_id')) = 'null' THEN
      v_variant_id := NULL;
    ELSE
      BEGIN
        v_variant_id := btrim(v_item->>'variant_id')::UUID;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'variant % not found', v_item->>'variant_id';
      END;
    END IF;

    v_snapshot := btrim(COALESCE(v_item->>'product_name_snapshot', ''));
    IF v_snapshot = '' THEN v_snapshot := '상품'; END IF;

    v_qty := COALESCE((v_item->>'quantity')::NUMERIC, 0);
    v_unit := COALESCE((v_item->>'unit_price')::NUMERIC, -1);
    v_discount := GREATEST(0, COALESCE((v_item->>'discount_amount')::NUMERIC, 0));

    IF v_qty IS NULL OR v_qty <= 0 OR v_qty <> trunc(v_qty) THEN
      RAISE EXCEPTION '수량은 1 이상의 정수여야 합니다.';
    END IF;
    IF v_unit IS NULL OR v_unit < 0 THEN
      RAISE EXCEPTION '단가가 올바르지 않습니다.';
    END IF;

    SELECT p.organization_id INTO v_product_org FROM core.products p WHERE p.id = v_product_id;
    IF v_product_org IS NULL THEN RAISE EXCEPTION 'product % not found', v_product_id; END IF;
    IF v_product_org <> p_organization_id THEN RAISE EXCEPTION 'product organization_id mismatch'; END IF;

    IF v_variant_id IS NOT NULL THEN
      SELECT v.product_id INTO v_variant_product FROM core.product_variants v WHERE v.id = v_variant_id;
      IF v_variant_product IS NULL THEN RAISE EXCEPTION 'variant % not found', v_variant_id; END IF;
      IF v_variant_product <> v_product_id THEN RAISE EXCEPTION 'variant does not belong to product'; END IF;
    END IF;

    v_line_amount := GREATEST(0, (v_qty * v_unit) - v_discount);
    v_total := v_total + v_line_amount;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'ord', v_idx, 'product_id', v_product_id, 'variant_id', v_variant_id,
      'product_name_snapshot', v_snapshot, 'quantity', v_qty, 'unit_price', v_unit,
      'discount_amount', v_discount, 'line_amount', v_line_amount
    ));
  END LOOP;

  v_points := GREATEST(0, FLOOR(COALESCE(p_points_used, 0)));
  IF v_points > v_total THEN RAISE EXCEPTION '사용 포인트는 결제금액을 초과할 수 없습니다.'; END IF;
  IF v_points > 0 AND p_customer_id IS NULL THEN RAISE EXCEPTION '포인트를 사용하려면 고객을 선택해 주세요.'; END IF;

  FOR v_agg IN
    SELECT (x->>'product_id')::UUID AS product_id,
      CASE WHEN x->>'variant_id' IS NULL OR x->>'variant_id' = '' THEN NULL ELSE (x->>'variant_id')::UUID END AS variant_id,
      SUM((x->>'quantity')::NUMERIC) AS required,
      MIN(x->>'product_name_snapshot') AS label
    FROM jsonb_array_elements(v_lines) AS x
    GROUP BY 1, 2 ORDER BY 1, 2 NULLS FIRST
  LOOP
    SELECT i.id, i.quantity INTO v_inv FROM core.inventory i
    WHERE i.organization_id = p_organization_id AND i.product_id = v_agg.product_id
      AND i.variant_id IS NOT DISTINCT FROM v_agg.variant_id
      AND i.stock_location_id = v_central
    FOR UPDATE;
    IF NOT FOUND THEN v_available := 0; ELSE v_available := COALESCE(v_inv.quantity, 0); END IF;
    IF v_available < v_agg.required THEN
      RAISE EXCEPTION '재고가 부족합니다: %', format('%s(필요 %s, 재고 %s)', v_agg.label,
        trim(to_char(v_agg.required, 'FM999999999999990.999')),
        trim(to_char(v_available, 'FM999999999999990.999')));
    END IF;
  END LOOP;

  INSERT INTO core.sales (organization_id, customer_id, total_amount, points_used, payment_method, payment_breakdown, status)
  VALUES (p_organization_id, p_customer_id, v_total, v_points, p_payment_method, v_breakdown, 'completed')
  RETURNING * INTO v_sale;

  INSERT INTO core.sale_items (sale_id, product_id, variant_id, product_name_snapshot, quantity, unit_price, discount_amount, line_amount)
  SELECT v_sale.id, (x->>'product_id')::UUID,
    CASE WHEN x->>'variant_id' IS NULL OR x->>'variant_id' = '' THEN NULL ELSE (x->>'variant_id')::UUID END,
    x->>'product_name_snapshot', (x->>'quantity')::NUMERIC, (x->>'unit_price')::NUMERIC,
    (x->>'discount_amount')::NUMERIC, (x->>'line_amount')::NUMERIC
  FROM jsonb_array_elements(v_lines) AS x ORDER BY (x->>'ord')::INT;

  INSERT INTO core.stock_movements (
    organization_id, product_id, variant_id, movement_type, quantity,
    reference_type, reference_id, reason, stock_location_id
  )
  SELECT p_organization_id, (x->>'product_id')::UUID,
    CASE WHEN x->>'variant_id' IS NULL OR x->>'variant_id' = '' THEN NULL ELSE (x->>'variant_id')::UUID END,
    'sale'::core.stock_movement_type, -((x->>'quantity')::NUMERIC), 'sale', v_sale.id, NULL, v_central
  FROM jsonb_array_elements(v_lines) AS x ORDER BY (x->>'ord')::INT;

  UPDATE core.inventory i SET quantity = i.quantity - a.required
  FROM (
    SELECT (x->>'product_id')::UUID AS product_id,
      CASE WHEN x->>'variant_id' IS NULL OR x->>'variant_id' = '' THEN NULL ELSE (x->>'variant_id')::UUID END AS variant_id,
      SUM((x->>'quantity')::NUMERIC) AS required
    FROM jsonb_array_elements(v_lines) AS x GROUP BY 1, 2
  ) a
  WHERE i.organization_id = p_organization_id AND i.product_id = a.product_id
    AND i.variant_id IS NOT DISTINCT FROM a.variant_id
    AND i.stock_location_id = v_central;

  IF EXISTS (
    SELECT 1 FROM core.inventory i
    WHERE i.organization_id = p_organization_id AND i.quantity < 0
      AND i.stock_location_id = v_central
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_lines) AS x
        WHERE (x->>'product_id')::UUID = i.product_id
          AND (CASE WHEN x->>'variant_id' IS NULL OR x->>'variant_id' = '' THEN NULL ELSE (x->>'variant_id')::UUID END)
            IS NOT DISTINCT FROM i.variant_id
      )
  ) THEN
    RAISE EXCEPTION '재고가 부족합니다';
  END IF;

  IF v_points > 0 THEN
    SELECT COALESCE((o.settings->'features'->'points'->>'enabled') = 'true', false)
      INTO v_points_enabled FROM core.organizations o WHERE o.id = p_organization_id;
    IF NOT COALESCE(v_points_enabled, false) THEN
      RAISE EXCEPTION '포인트 사용이 비활성화되어 있습니다.';
    END IF;
    v_redeem := core.apply_point_redeem_for_sale(
      p_organization_id, p_customer_id, v_sale.id, v_points, v_total
    );
    IF COALESCE((v_redeem->>'skipped')::boolean, false) THEN
      RAISE EXCEPTION '포인트 사용 처리에 실패했습니다 (%).', COALESCE(v_redeem->>'reason', 'unknown');
    END IF;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', si.id, 'sale_id', si.sale_id, 'product_id', si.product_id, 'variant_id', si.variant_id,
    'product_name_snapshot', si.product_name_snapshot, 'quantity', si.quantity,
    'unit_price', si.unit_price, 'discount_amount', si.discount_amount, 'line_amount', si.line_amount
  ) ORDER BY si.id), '[]'::jsonb)
  INTO v_items_out FROM core.sale_items si WHERE si.sale_id = v_sale.id;

  RETURN jsonb_build_object(
    'id', v_sale.id, 'organization_id', v_sale.organization_id, 'customer_id', v_sale.customer_id,
    'total_amount', v_sale.total_amount, 'points_used', v_sale.points_used,
    'payment_method', v_sale.payment_method, 'payment_breakdown', v_sale.payment_breakdown,
    'status', v_sale.status, 'created_at', v_sale.created_at, 'items', v_items_out
  );
END;
$function$;

REVOKE ALL ON FUNCTION core.create_sale(
  uuid, uuid, core.payment_method, numeric, jsonb, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.create_sale(
  uuid, uuid, core.payment_method, numeric, jsonb, jsonb
) TO authenticated;
