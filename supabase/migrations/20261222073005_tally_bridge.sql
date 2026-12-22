-- Dedicated Tally receiver migration for Supabase. No tenant input is exposed.
-- The installer seeds one internally scoped company after applying this file.
-- Reporting tables need separate, explicitly reviewed access before exposure.
--
-- Wire reference: receiver-api-contract.md in Demo Saturday.
-- One company_id identifies one authorized Tally dataset inside a tenant.
-- The trusted receiver resolves both IDs from authentication/configuration,
-- validates the company's wire identity and allowed stream, and only then
-- writes scoped rows. Never authorize using company name/GUID from JSON alone.
-- A company may have a distinct dataset after a source replacement or restore.
-- Base tables are for a trusted backend, not direct browser access. Views
-- include scope columns but are not tenant security by themselves: enforce
-- tenant access in the backend or deploy scoped grants/RLS before exposing them.

CREATE SCHEMA tally_bridge;
REVOKE ALL ON SCHEMA tally_bridge FROM PUBLIC;
SET LOCAL search_path = tally_bridge, pg_catalog;

-- Retain exact source decimal values without float or forced rounding.
-- This domain permits negative numbers (detail can carry Tally's raw signs).
CREATE DOMAIN exact_decimal AS numeric
    CHECK (VALUE > '-Infinity'::numeric AND VALUE < 'Infinity'::numeric);

CREATE TABLE source_company (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    tally_company_name text NOT NULL CHECK (btrim(tally_company_name) <> ''),
    tally_company_guid text CHECK (btrim(tally_company_guid) <> ''),
    currency_code text NOT NULL DEFAULT 'INR' CHECK (currency_code ~ '^[A-Z]{3}$'),
    PRIMARY KEY (tenant_id, company_id),
    UNIQUE (tenant_id, company_id, tally_company_guid)
);

-- Optional master data. Use stable opaque Tally GUIDs, not names or row numbers.
-- Do not invent master IDs or infer links from a name match. Preserve raw
-- names on invoices and outstandings even when a verified master is linked.
CREATE TABLE party_master (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    source_party_id text NOT NULL CHECK (btrim(source_party_id) <> ''),
    ledger_name text NOT NULL CHECK (btrim(ledger_name) <> ''),
    ledger_group text,
    gstin text,
    PRIMARY KEY (tenant_id, company_id, source_party_id),
    FOREIGN KEY (tenant_id, company_id)
        REFERENCES source_company (tenant_id, company_id)
);

CREATE TABLE stock_item_master (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    source_item_id text NOT NULL CHECK (btrim(source_item_id) <> ''),
    item_name text NOT NULL CHECK (btrim(item_name) <> ''),
    stock_group text,
    base_uom text,
    hsn_code text,
    PRIMARY KEY (tenant_id, company_id, source_item_id),
    FOREIGN KEY (tenant_id, company_id)
        REFERENCES source_company (tenant_id, company_id)
);

-- Both voucher streams share the same wire format, not the same identity:
-- (tenant, dataset, entity, guid) identifies a full voucher snapshot. Invoice
-- numbers can repeat. Supplier invoice reference is not Tally's voucher number.
-- Each accepted voucher replaces its previous header + item lines atomically,
-- subject to the receiver's replay/freshness policy. Never treat absent rows as
-- deleted vouchers. Preserve signs in raw ledger/tax/inventory detail:
-- total_amount is a nonnegative party amount magnitude (sometimes 0); tax
-- summary magnitudes are not extra postings to add to signed ledger amounts.
CREATE TABLE invoice (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    entity text NOT NULL CHECK (entity IN ('sales_invoice', 'purchase_invoice')),
    voucher_guid text NOT NULL CHECK (btrim(voucher_guid) <> ''),
    voucher_number text NOT NULL,
    voucher_type text NOT NULL,
    voucher_date date,
    effective_date date,
    voucher_reference text NOT NULL DEFAULT '',
    party_name text NOT NULL,
    source_party_id text,
    gross_amount exact_decimal NOT NULL CHECK (gross_amount >= 0),
    tally_alter_id bigint CHECK (tally_alter_id > 0),
    tally_master_id bigint NOT NULL DEFAULT 0,
    is_invoice boolean NOT NULL,
    is_cancelled boolean NOT NULL,
    is_optional boolean NOT NULL,
    is_deleted boolean NOT NULL,
    raw_record jsonb NOT NULL CHECK (jsonb_typeof(raw_record) = 'object'),
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, company_id, entity, voucher_guid),
    FOREIGN KEY (tenant_id, company_id)
        REFERENCES source_company (tenant_id, company_id),
    FOREIGN KEY (tenant_id, company_id, source_party_id)
        REFERENCES party_master (tenant_id, company_id, source_party_id)
);

CREATE TABLE invoice_item_line (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    entity text NOT NULL,
    voucher_guid text NOT NULL,
    line_no integer NOT NULL CHECK (line_no >= 1),
    item_name text NOT NULL,
    source_item_id text,
    qty exact_decimal NOT NULL,
    unit text NOT NULL,
    rate exact_decimal NOT NULL,
    discount exact_decimal NOT NULL,
    signed_amount exact_decimal NOT NULL,
    direction text NOT NULL CHECK (direction IN ('in', 'out', '')),
    godown text NOT NULL DEFAULT '',
    batch text NOT NULL DEFAULT '',
    order_no text NOT NULL DEFAULT '',
    hsn_code text NOT NULL DEFAULT '',
    PRIMARY KEY (tenant_id, company_id, entity, voucher_guid, line_no),
    FOREIGN KEY (tenant_id, company_id, entity, voucher_guid)
        REFERENCES invoice (tenant_id, company_id, entity, voucher_guid),
    FOREIGN KEY (tenant_id, company_id, source_item_id)
        REFERENCES stock_item_master (tenant_id, company_id, source_item_id)
);
-- line_no is the 1-based inventory_entries array position, not a stable Tally
-- line ID. Preserve allocations and ledger entries in invoice.raw_record.

CREATE INDEX invoice_period_idx ON invoice (tenant_id, company_id, entity, voucher_date)
    WHERE voucher_date IS NOT NULL AND NOT is_cancelled AND NOT is_optional AND NOT is_deleted;
CREATE INDEX invoice_party_idx ON invoice (tenant_id, company_id, entity, party_name, voucher_date);

-- Outstandings are independently refreshed full snapshots per side, not invoice
-- transactions. as_on_date is Tally's IST report date. captured_at is the
-- source capture instant, not an invoice date or the receiver's ingestion time.
CREATE TABLE outstanding_snapshot (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    side text NOT NULL CHECK (side IN ('receivable', 'payable')),
    snapshot_id text NOT NULL CHECK (btrim(snapshot_id) <> ''),
    tally_company_guid text NOT NULL CHECK (btrim(tally_company_guid) <> ''),
    as_on_date date NOT NULL,
    captured_at timestamptz NOT NULL,
    captured_at_wire text NOT NULL,
    format_version smallint NOT NULL CHECK (format_version = 1),
    part_count integer NOT NULL CHECK (part_count >= 1),
    validated_at timestamptz,
    PRIMARY KEY (tenant_id, company_id, side, snapshot_id),
    UNIQUE (tenant_id, company_id, side, snapshot_id, part_count),
    UNIQUE (tenant_id, company_id, side, snapshot_id, validated_at),
    FOREIGN KEY (tenant_id, company_id, tally_company_guid)
        REFERENCES source_company (tenant_id, company_id, tally_company_guid)
);

CREATE TABLE outstanding_snapshot_part (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    side text NOT NULL,
    snapshot_id text NOT NULL,
    part_count integer NOT NULL,
    part_index integer NOT NULL CHECK (part_index BETWEEN 1 AND part_count),
    body_sha256 bytea NOT NULL CHECK (octet_length(body_sha256) = 32),
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, company_id, side, snapshot_id, part_index),
    FOREIGN KEY (tenant_id, company_id, side, snapshot_id, part_count)
        REFERENCES outstanding_snapshot (tenant_id, company_id, side, snapshot_id, part_count)
);

CREATE TABLE outstanding_bill (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    side text NOT NULL,
    snapshot_id text NOT NULL,
    part_index integer NOT NULL,
    party_name text NOT NULL CHECK (btrim(party_name) <> ''),
    bill_reference text NOT NULL CHECK (btrim(bill_reference) <> ''),
    bill_date date NOT NULL,
    due_date date,
    pending_amount exact_decimal NOT NULL CHECK (pending_amount > 0),
    source_party_id text,
    PRIMARY KEY (tenant_id, company_id, side, snapshot_id, party_name, bill_reference, bill_date),
    FOREIGN KEY (tenant_id, company_id, side, snapshot_id, part_index)
        REFERENCES outstanding_snapshot_part (tenant_id, company_id, side, snapshot_id, part_index),
    FOREIGN KEY (tenant_id, company_id, source_party_id)
        REFERENCES party_master (tenant_id, company_id, source_party_id)
);

CREATE TABLE current_outstanding_snapshot (
    tenant_id uuid NOT NULL,
    company_id uuid NOT NULL,
    side text NOT NULL,
    snapshot_id text NOT NULL,
    validated_at timestamptz NOT NULL,
    activated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, company_id, side),
    FOREIGN KEY (tenant_id, company_id, side, snapshot_id, validated_at)
        REFERENCES outstanding_snapshot (tenant_id, company_id, side, snapshot_id, validated_at)
);

-- Receiver transaction contract (DDL alone does not publish or grant access):
-- 1. Authenticate and bind company/stream. Validate metadata, ISO dates and
--    positive decimal-text amounts. Reject future-dated bills relative to
--    as_on_date, mixed sides/companies, empty/uncertain source reports, and
--    conflicting snapshot metadata. Never infer On Account allocations.
-- 2. Serialize staging on the snapshot row; store the part and every bill from
--    it together. Hash the exact request body on the trusted receiver. An
--    accepted identical replay is a no-op; conflicting data for a part or
--    duplicate bill identities across parts must fail, not overwrite rows.
-- 3. With every 1-based part present, validate the complete snapshot. Serialize
--    pointer changes even when no current row exists (e.g. lock the
--    source_company row before the snapshot/side, in the same order for every
--    activating writer). Compare captured_at to the existing active snapshot:
--    older cannot replace newer; same time but distinct IDs is a conflict.
--    In one transaction set validated_at and advance only this side's pointer
--    for a new accepted snapshot. Never append to a validated snapshot. Never
--    clear existing data if a part or activation fails. Acknowledge the last
--    new part only after the transaction commits; acknowledge other parts once
--    durably staged. The bridge only needs HTTP success (e.g. 204), not JSON.
-- 4. Keep replay metadata as long as required by the receiver policy. Do not
--    drop/reuse snapshot IDs or tear down a current pointer during cleanup.

CREATE INDEX snapshot_history_idx
    ON outstanding_snapshot (tenant_id, company_id, side, as_on_date, captured_at DESC);

-- Report views. Invalid/missing invoice date text stays in raw_record; store
-- voucher_date as NULL and exclude it from period reports, not "today".
-- Do not exclude verified accounting-mode purchase bills just because they
-- carry is_invoice=false. Reporting scope is the configured bridge streams.
CREATE VIEW report_invoices AS
SELECT tenant_id, company_id, entity, voucher_guid, voucher_number, voucher_type,
       voucher_date, effective_date, voucher_reference, party_name, source_party_id,
       gross_amount
FROM invoice
WHERE voucher_date IS NOT NULL AND NOT is_cancelled AND NOT is_optional AND NOT is_deleted;

-- Product rankings come from inventory lines only. Group comparable quantities
-- by unit; lines contain raw signs and direction. This is invoice activity, not
-- net-of-returns sales, stock on hand, or COGS. Dedicated returns/credit-note
-- documents and inventory balances are not supplied by this connector.
CREATE VIEW report_invoice_items AS
SELECT h.tenant_id, h.company_id, h.entity, h.voucher_guid, h.voucher_date,
       l.line_no, l.item_name, l.source_item_id, l.unit, l.qty, l.direction,
       l.signed_amount
FROM report_invoices AS h
JOIN invoice_item_line AS l USING (tenant_id, company_id, entity, voucher_guid);

-- No row on a bill view alone is not evidence of a zero balance. Read status to
-- distinguish not-yet-synced from a dataset with a verified current snapshot.
CREATE VIEW report_outstanding_status AS
SELECT c.tenant_id, c.company_id, sides.side, c.currency_code,
       p.snapshot_id IS NOT NULL AS has_snapshot,
       p.snapshot_id, s.as_on_date, s.captured_at, p.activated_at
FROM source_company AS c
CROSS JOIN (VALUES ('receivable'), ('payable')) AS sides(side)
LEFT JOIN current_outstanding_snapshot AS p
  ON (p.tenant_id, p.company_id, p.side) = (c.tenant_id, c.company_id, sides.side)
LEFT JOIN outstanding_snapshot AS s
  ON (s.tenant_id, s.company_id, s.side, s.snapshot_id)
     = (p.tenant_id, p.company_id, p.side, p.snapshot_id);

-- Aging uses the stored as-on date and actual bill due date, never CURRENT_DATE
-- or bill_date as a substitute for unknown due dates. The same calculation can
-- be used for any validated historical snapshot without the current pointer.
CREATE VIEW report_current_outstanding_bills AS
SELECT b.tenant_id, b.company_id, b.side, b.snapshot_id, s.as_on_date,
       s.captured_at, c.currency_code, b.party_name, b.source_party_id,
       b.bill_reference, b.bill_date, b.due_date, b.pending_amount,
       CASE WHEN b.due_date IS NOT NULL
            THEN GREATEST(s.as_on_date - b.due_date, 0)
       END AS days_past_due
FROM current_outstanding_snapshot AS p
JOIN outstanding_snapshot AS s USING (tenant_id, company_id, side, snapshot_id)
JOIN outstanding_bill AS b USING (tenant_id, company_id, side, snapshot_id)
JOIN source_company AS c USING (tenant_id, company_id);

CREATE VIEW report_current_receivables AS
SELECT * FROM report_current_outstanding_bills WHERE side = 'receivable';

CREATE VIEW report_current_payables AS
SELECT * FROM report_current_outstanding_bills WHERE side = 'payable';

-- No SECURITY DEFINER function opens up table access to anonymous users.
-- Their owner is the migration owner; keep all object references qualified.
CREATE FUNCTION tally_bridge.try_voucher_date(p_text text)
RETURNS date LANGUAGE plpgsql IMMUTABLE
SET search_path = pg_catalog
AS $function$
BEGIN
    IF p_text IS NULL OR p_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
        RETURN NULL;
    END IF;
    RETURN p_text::date;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
    RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION tally_bridge.try_voucher_date(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.tally_receive_invoice_batch(
    p_tenant_id uuid, p_company_id uuid, p_payload jsonb
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_company tally_bridge.source_company%ROWTYPE;
    v_entity text := p_payload->>'entity';
    v_records jsonb := p_payload->'records';
    v_record jsonb;
    v_previous jsonb;
    v_previous_alter bigint;
    v_alter bigint;
    v_guid text;
BEGIN
    IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
       OR v_entity IS NULL OR v_entity NOT IN ('sales_invoice', 'purchase_invoice')
       OR jsonb_typeof(p_payload->'company') IS DISTINCT FROM 'string'
       OR jsonb_typeof(v_records) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid invoice envelope';
    END IF;
    IF jsonb_array_length(v_records) NOT BETWEEN 1 AND 5000 THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid invoice batch size';
    END IF;
    -- Serialize ingestion within this authorized dataset; lock even the first
    -- import when it has no voucher rows yet. No locks are taken by text supplied
    -- by an unauthenticated caller: only service_role can call this RPC.
    SELECT * INTO v_company FROM tally_bridge.source_company
    WHERE tenant_id=p_tenant_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND OR v_company.tally_company_name IS DISTINCT FROM p_payload->>'company' THEN
        RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Company scope not authorized';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_records) AS item(value)
        GROUP BY item.value->>'guid' HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Repeated voucher identity in batch';
    END IF;
    FOR v_record IN SELECT x.value FROM jsonb_array_elements(v_records) AS x(value)
    LOOP
        v_guid := v_record->>'guid';
        IF jsonb_typeof(v_record) IS DISTINCT FROM 'object'
           OR jsonb_typeof(v_record->'guid') IS DISTINCT FROM 'string'
           OR btrim(v_guid) = '' OR length(v_guid) > 1024
           OR jsonb_typeof(v_record->'inventory_entries') IS DISTINCT FROM 'array'
           OR jsonb_typeof(v_record->'ledger_entries') IS DISTINCT FROM 'array'
           OR jsonb_typeof(v_record->'taxes') IS DISTINCT FROM 'array'
           OR jsonb_typeof(v_record->'voucher_number') IS DISTINCT FROM 'string'
           OR jsonb_typeof(v_record->'voucher_type') IS DISTINCT FROM 'string'
           OR jsonb_typeof(v_record->'party') IS DISTINCT FROM 'string'
           OR jsonb_typeof(v_record->'total_amount') IS DISTINCT FROM 'number'
           OR jsonb_typeof(v_record->'is_invoice') IS DISTINCT FROM 'boolean'
           OR jsonb_typeof(v_record->'is_cancelled') IS DISTINCT FROM 'boolean'
           OR jsonb_typeof(v_record->'is_optional') IS DISTINCT FROM 'boolean'
           OR jsonb_typeof(v_record->'is_deleted') IS DISTINCT FROM 'boolean'
           OR (v_record ? 'alter_id' AND (jsonb_typeof(v_record->'alter_id') IS DISTINCT FROM 'number'
                OR (v_record->>'alter_id') !~ '^[1-9][0-9]*$'))
        THEN
            RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid invoice record';
        END IF;
        v_alter := (v_record->>'alter_id')::bigint;
        SELECT raw_record, tally_alter_id INTO v_previous, v_previous_alter
        FROM tally_bridge.invoice
        WHERE tenant_id=p_tenant_id AND company_id=p_company_id AND entity=v_entity AND voucher_guid=v_guid;
        IF FOUND AND (v_previous = v_record OR (v_alter IS NOT NULL AND v_previous_alter IS NOT NULL AND v_alter < v_previous_alter)) THEN
            CONTINUE;
        END IF;

        INSERT INTO tally_bridge.invoice AS prior (
            tenant_id,company_id,entity,voucher_guid,voucher_number,voucher_type,voucher_date,effective_date,
            voucher_reference,party_name,gross_amount,tally_alter_id,tally_master_id,
            is_invoice,is_cancelled,is_optional,is_deleted,raw_record
        ) VALUES (
            p_tenant_id,p_company_id,v_entity,v_guid,v_record->>'voucher_number',v_record->>'voucher_type',
            tally_bridge.try_voucher_date(v_record->>'date'),
            tally_bridge.try_voucher_date(v_record->>'effective_date'),
            coalesce(v_record->>'reference',''),v_record->>'party',(v_record->>'total_amount')::numeric,
            v_alter,coalesce((v_record->>'master_id')::bigint,0),
            (v_record->>'is_invoice')::boolean,(v_record->>'is_cancelled')::boolean,
            (v_record->>'is_optional')::boolean,(v_record->>'is_deleted')::boolean,v_record
        ) ON CONFLICT (tenant_id,company_id,entity,voucher_guid) DO UPDATE SET
            voucher_number=EXCLUDED.voucher_number,
            voucher_type=EXCLUDED.voucher_type,
            voucher_date=EXCLUDED.voucher_date,
            effective_date=EXCLUDED.effective_date,
            voucher_reference=EXCLUDED.voucher_reference,
            party_name=EXCLUDED.party_name,
            source_party_id=CASE WHEN prior.party_name=EXCLUDED.party_name THEN prior.source_party_id END,
            gross_amount=EXCLUDED.gross_amount,
            -- Retain the last known positive counter when the connector falls
            -- back to date scanning; raw_record retains wire omission.
            tally_alter_id=coalesce(EXCLUDED.tally_alter_id,prior.tally_alter_id),
            tally_master_id=EXCLUDED.tally_master_id,
            is_invoice=EXCLUDED.is_invoice,
            is_cancelled=EXCLUDED.is_cancelled,
            is_optional=EXCLUDED.is_optional,
            is_deleted=EXCLUDED.is_deleted,
            raw_record=EXCLUDED.raw_record,
            received_at=now();

        -- Replace snapshot-owned line rows only, never absence-deleting other
        -- vouchers. No master matching by name/index: replacement lines remain
        -- unlinked unless a separate trusted master mapping process links them.
        DELETE FROM tally_bridge.invoice_item_line
        WHERE tenant_id=p_tenant_id AND company_id=p_company_id AND entity=v_entity AND voucher_guid=v_guid;
        INSERT INTO tally_bridge.invoice_item_line (
            tenant_id,company_id,entity,voucher_guid,line_no,item_name,qty,unit,rate,discount,
            signed_amount,direction,godown,batch,order_no,hsn_code
        )
        SELECT p_tenant_id,p_company_id,v_entity,v_guid,o::integer,i->>'item',
               (i->>'qty')::numeric,i->>'unit',(i->>'rate')::numeric,(i->>'discount')::numeric,
               (i->>'amount')::numeric,i->>'direction',coalesce(i->>'godown',''),coalesce(i->>'batch',''),
               coalesce(i->>'order_no',''),coalesce(i->>'hsn_code','')
        FROM jsonb_array_elements(v_record->'inventory_entries') WITH ORDINALITY AS rows(i,o);
    END LOOP;
END;
$function$;

CREATE FUNCTION public.tally_receive_outstanding_part(
    p_tenant_id uuid, p_company_id uuid, p_payload jsonb, p_body_sha256 text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_company tally_bridge.source_company%ROWTYPE;
    v_existing tally_bridge.outstanding_snapshot%ROWTYPE;
    v_side text := p_payload->>'side';
    v_snapshot text := p_payload->>'snapshot_id';
    v_as_on date;
    v_captured_text text := p_payload->>'captured_at';
    v_captured timestamptz;
    v_count integer;
    v_part integer;
    v_digest bytea;
    v_prior_digest bytea;
    v_records jsonb := p_payload->'records';
    v_validated timestamptz;
    v_active_snapshot text;
    v_active_capture timestamptz;
    n_parts integer;
BEGIN
    IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
       OR p_payload->>'entity' IS DISTINCT FROM 'outstandings'
       OR p_payload->'version' IS DISTINCT FROM '1'::jsonb
       OR jsonb_typeof(p_payload->'company') IS DISTINCT FROM 'string'
       OR jsonb_typeof(p_payload->'company_guid') IS DISTINCT FROM 'string'
       OR v_side IS NULL OR v_side NOT IN ('receivable','payable')
       OR v_snapshot IS NULL OR v_snapshot !~ '^[0-9a-f]{32}$'
       OR p_body_sha256 IS NULL OR p_body_sha256 !~ '^[0-9a-f]{64}$'
       OR v_captured_text IS NULL OR v_captured_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,9})?Z$'
       OR jsonb_typeof(p_payload->'part_count') IS DISTINCT FROM 'number'
       OR (p_payload->>'part_count') !~ '^[1-9][0-9]{0,2}$'
       OR jsonb_typeof(p_payload->'part_index') IS DISTINCT FROM 'number'
       OR (p_payload->>'part_index') !~ '^[1-9][0-9]{0,2}$'
       OR jsonb_typeof(v_records) IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid outstandings envelope';
    END IF;
    v_as_on := tally_bridge.try_voucher_date(p_payload->>'as_on_date');
    v_captured := v_captured_text::timestamptz;
    v_count := (p_payload->>'part_count')::integer;
    v_part := (p_payload->>'part_index')::integer;
    v_digest := decode(p_body_sha256,'hex');
    IF v_as_on IS NULL OR v_count NOT BETWEEN 1 AND 400 OR v_part NOT BETWEEN 1 AND v_count
       OR jsonb_array_length(v_records) NOT BETWEEN 1 AND 250 THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid outstandings part';
    END IF;

    -- This serializes both sides briefly, including activation when no current
    -- pointer exists. They remain independent downstream snapshots. Keep lock
    -- order identical for all writers (company first).
    SELECT * INTO v_company FROM tally_bridge.source_company
    WHERE tenant_id=p_tenant_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND OR v_company.tally_company_guid IS NULL
       OR v_company.tally_company_name IS DISTINCT FROM p_payload->>'company'
       OR v_company.tally_company_guid IS DISTINCT FROM p_payload->>'company_guid' THEN
        RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Company scope not authorized';
    END IF;
    SELECT * INTO v_existing FROM tally_bridge.outstanding_snapshot
    WHERE tenant_id=p_tenant_id AND company_id=p_company_id AND side=v_side AND snapshot_id=v_snapshot;
    IF FOUND THEN
        IF v_existing.part_count <> v_count OR v_existing.captured_at_wire <> v_captured_text
           OR v_existing.as_on_date <> v_as_on OR v_existing.tally_company_guid <> v_company.tally_company_guid
        THEN
            RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Conflicting outstandings snapshot metadata';
        END IF;
        SELECT body_sha256 INTO v_prior_digest FROM tally_bridge.outstanding_snapshot_part
        WHERE tenant_id=p_tenant_id AND company_id=p_company_id AND side=v_side AND snapshot_id=v_snapshot AND part_index=v_part;
        IF FOUND THEN
            IF v_prior_digest <> v_digest THEN
                RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Conflicting outstandings part replay';
            END IF;
            RETURN;  -- Exact immutable part already accepted, even after a later snapshot.
        END IF;
        IF v_existing.validated_at IS NOT NULL THEN
            RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Cannot append to a validated snapshot';
        END IF;
    ELSE
        INSERT INTO tally_bridge.outstanding_snapshot(
            tenant_id,company_id,side,snapshot_id,tally_company_guid,as_on_date,captured_at,captured_at_wire,
            format_version,part_count
        ) VALUES (p_tenant_id,p_company_id,v_side,v_snapshot,v_company.tally_company_guid,v_as_on,v_captured,v_captured_text,1,v_count);
    END IF;

    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_records) AS x(v)
        WHERE jsonb_typeof(v) IS DISTINCT FROM 'object'
           OR jsonb_typeof(v->'party') IS DISTINCT FROM 'string' OR btrim(v->>'party') = '' OR octet_length(v->>'party') > 1024
           OR jsonb_typeof(v->'bill') IS DISTINCT FROM 'string' OR btrim(v->>'bill') = '' OR octet_length(v->>'bill') > 1024
           OR tally_bridge.try_voucher_date(v->>'bill_date') IS NULL
           OR tally_bridge.try_voucher_date(v->>'bill_date') > v_as_on
           OR (v ? 'due_date' AND tally_bridge.try_voucher_date(v->>'due_date') IS NULL)
           OR jsonb_typeof(v->'pending_amount') IS DISTINCT FROM 'string'
           OR (v->>'pending_amount') !~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,3})?$'
    ) THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid outstandings bill';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_records) AS x(v)
        WHERE (v->>'pending_amount')::numeric <= 0
    ) THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Nonpositive outstandings bill';
    END IF;

    INSERT INTO tally_bridge.outstanding_snapshot_part (
        tenant_id,company_id,side,snapshot_id,part_count,part_index,body_sha256
    ) VALUES (p_tenant_id,p_company_id,v_side,v_snapshot,v_count,v_part,v_digest);
    INSERT INTO tally_bridge.outstanding_bill (
        tenant_id,company_id,side,snapshot_id,part_index,party_name,bill_reference,bill_date,due_date,pending_amount
    )
    SELECT p_tenant_id,p_company_id,v_side,v_snapshot,v_part,v->>'party',v->>'bill',
           (v->>'bill_date')::date,(v->>'due_date')::date,(v->>'pending_amount')::numeric
    FROM jsonb_array_elements(v_records) AS x(v);

    SELECT count(*)::integer INTO n_parts FROM tally_bridge.outstanding_snapshot_part
    WHERE tenant_id=p_tenant_id AND company_id=p_company_id AND side=v_side AND snapshot_id=v_snapshot;
    IF n_parts <> v_count THEN
        RETURN; -- 1..part_count unique keys prove that none are missing once counts match.
    END IF;

    SELECT s.snapshot_id,s.captured_at INTO v_active_snapshot,v_active_capture
    FROM tally_bridge.current_outstanding_snapshot AS p JOIN tally_bridge.outstanding_snapshot AS s
      USING (tenant_id,company_id,side,snapshot_id)
    WHERE p.tenant_id=p_tenant_id AND p.company_id=p_company_id AND p.side=v_side;
    IF v_active_capture = v_captured AND v_active_snapshot <> v_snapshot THEN
        RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Ambiguous outstandings capture instant';
    END IF;
    v_validated := now();
    UPDATE tally_bridge.outstanding_snapshot SET validated_at=v_validated
    WHERE tenant_id=p_tenant_id AND company_id=p_company_id AND side=v_side AND snapshot_id=v_snapshot;
    IF v_active_capture IS NULL OR v_active_capture < v_captured THEN
        INSERT INTO tally_bridge.current_outstanding_snapshot(tenant_id,company_id,side,snapshot_id,validated_at)
        VALUES(p_tenant_id,p_company_id,v_side,v_snapshot,v_validated)
        ON CONFLICT(tenant_id,company_id,side) DO UPDATE
        SET snapshot_id=EXCLUDED.snapshot_id,validated_at=EXCLUDED.validated_at,activated_at=now();
    END IF;
    -- Older complete snapshots may be acknowledged as durable without
    -- making them current; this lets a restarted bridge drain its old queue.
END;
$function$;

REVOKE ALL ON FUNCTION public.tally_receive_invoice_batch(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tally_receive_outstanding_part(uuid, uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tally_receive_invoice_batch(uuid, uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.tally_receive_outstanding_part(uuid, uuid, jsonb, text) TO service_role;


-- Optional masters are upserts only. No deleting a missing master, foreign
-- name-based lookup, invoice relinking, or payment/stock balance mutation.
-- Compare the UTC source capture time at nanosecond precision, not at
-- PostgreSQL timestamptz's microsecond resolution. Batches are independent;
-- earlier accepted batches remain applied if a later batch fails.
ALTER TABLE tally_bridge.party_master ADD COLUMN source_capture_epoch numeric(30,9);
ALTER TABLE tally_bridge.stock_item_master ADD COLUMN source_capture_epoch numeric(30,9);

CREATE FUNCTION public.tally_receive_master_batch(
    p_tenant_id uuid, p_company_id uuid, p_payload jsonb
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_company tally_bridge.source_company%ROWTYPE;
    v_kind text := p_payload->>'kind';
    v_capture_text text := p_payload->>'captured_at';
    v_capture_epoch numeric(30,9);
    v_records jsonb := p_payload->'records';
    v_row jsonb;
    v_key text;
    v_field text;
BEGIN
    IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
       OR p_payload->>'entity' IS DISTINCT FROM 'masters'
       OR p_payload->'version' IS DISTINCT FROM '1'::jsonb
       OR jsonb_typeof(p_payload->'company') IS DISTINCT FROM 'string'
       OR jsonb_typeof(p_payload->'company_guid') IS DISTINCT FROM 'string'
       OR octet_length(p_payload->>'company') NOT BETWEEN 1 AND 512
       OR octet_length(p_payload->>'company_guid') NOT BETWEEN 1 AND 256
       OR v_kind IS NULL OR v_kind NOT IN ('stock_item','party_ledger')
       OR jsonb_typeof(p_payload->'captured_at') IS DISTINCT FROM 'string'
       OR v_capture_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,9})?Z$'
       OR tally_bridge.try_voucher_date(left(v_capture_text,10)) IS NULL
       OR jsonb_typeof(v_records) IS DISTINCT FROM 'array'
       OR p_payload - ARRAY['entity','version','company','company_guid','kind','captured_at','records'] <> '{}'::jsonb
    THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid masters envelope';
    END IF;
    IF jsonb_array_length(v_records) NOT BETWEEN 1 AND 250 THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid masters batch size';
    END IF;

    -- Read, authenticate, and serialize mutations of this company in the
    -- same transaction. Every accepted upload uses the verified company GUID.
    SELECT * INTO v_company FROM tally_bridge.source_company
    WHERE tenant_id=p_tenant_id AND company_id=p_company_id FOR UPDATE;
    IF NOT FOUND OR v_company.tally_company_guid IS NULL
       OR v_company.tally_company_name IS DISTINCT FROM p_payload->>'company'
       OR v_company.tally_company_guid IS DISTINCT FROM p_payload->>'company_guid'
    THEN
        RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Masters company identity mismatch';
    END IF;

    FOR v_row IN SELECT value FROM jsonb_array_elements(v_records) AS x(value) LOOP
        IF jsonb_typeof(v_row) IS DISTINCT FROM 'object'
           OR jsonb_typeof(v_row->'guid') IS DISTINCT FROM 'string'
           OR jsonb_typeof(v_row->'name') IS DISTINCT FROM 'string'
           OR octet_length(v_row->>'guid') NOT BETWEEN 1 AND 256
           OR octet_length(v_row->>'name') NOT BETWEEN 1 AND 512
           OR v_row->>'guid' ~ '[[:cntrl:]]|^[[:space:]]|[[:space:]]$'
           OR v_row->>'name' !~ '[^[:space:]]'
        THEN
            RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid masters row identity';
        END IF;
        IF (v_kind='stock_item' AND v_row - ARRAY['guid','name','group','base_uom','hsn_code'] <> '{}'::jsonb)
           OR (v_kind='party_ledger' AND v_row - ARRAY['guid','name','group','gstin'] <> '{}'::jsonb)
        THEN
            RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid fields for masters kind';
        END IF;
        FOREACH v_key IN ARRAY ARRAY['group','base_uom','hsn_code','gstin'] LOOP
            IF v_row ? v_key THEN
                v_field := v_row->>v_key;
                IF jsonb_typeof(v_row->v_key) IS DISTINCT FROM 'string'
                   OR octet_length(v_field) > (CASE WHEN v_key='group' THEN 512 ELSE 64 END)
                THEN
                    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid masters label';
                END IF;
            END IF;
        END LOOP;
    END LOOP;
    IF (SELECT count(DISTINCT item->>'guid') FROM jsonb_array_elements(v_records) AS x(item))
       <> jsonb_array_length(v_records) THEN
        RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Duplicate masters GUID';
    END IF;

    v_capture_epoch := extract(epoch FROM (left(v_capture_text,19)||'Z')::timestamptz)
        + coalesce(('0'||substring(v_capture_text FROM '\.[0-9]{1,9}'))::numeric,0);

    IF v_kind='stock_item' THEN
        IF EXISTS (
            SELECT 1 FROM tally_bridge.stock_item_master AS existing
            JOIN jsonb_array_elements(v_records) AS x(item) ON existing.source_item_id=x.item->>'guid'
            WHERE existing.tenant_id=p_tenant_id AND existing.company_id=p_company_id
              AND existing.source_capture_epoch=v_capture_epoch
              AND ROW(existing.item_name,existing.stock_group,existing.base_uom,existing.hsn_code)
                  IS DISTINCT FROM ROW(x.item->>'name',x.item->>'group',x.item->>'base_uom',x.item->>'hsn_code')
        ) THEN
            RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Conflicting master at the same capture instant';
        END IF;
        INSERT INTO tally_bridge.stock_item_master AS existing
            (tenant_id,company_id,source_item_id,item_name,stock_group,base_uom,hsn_code,source_capture_epoch)
        SELECT p_tenant_id,p_company_id,item->>'guid',item->>'name',item->>'group',
               item->>'base_uom',item->>'hsn_code',v_capture_epoch
        FROM jsonb_array_elements(v_records) AS x(item)
        ON CONFLICT (tenant_id,company_id,source_item_id) DO UPDATE
        SET item_name=EXCLUDED.item_name,stock_group=EXCLUDED.stock_group,
            base_uom=EXCLUDED.base_uom,hsn_code=EXCLUDED.hsn_code,source_capture_epoch=EXCLUDED.source_capture_epoch
        WHERE existing.source_capture_epoch IS NULL OR existing.source_capture_epoch < EXCLUDED.source_capture_epoch;
    ELSE
        IF EXISTS (
            SELECT 1 FROM tally_bridge.party_master AS existing
            JOIN jsonb_array_elements(v_records) AS x(item) ON existing.source_party_id=x.item->>'guid'
            WHERE existing.tenant_id=p_tenant_id AND existing.company_id=p_company_id
              AND existing.source_capture_epoch=v_capture_epoch
              AND ROW(existing.ledger_name,existing.ledger_group,existing.gstin)
                  IS DISTINCT FROM ROW(x.item->>'name',x.item->>'group',x.item->>'gstin')
        ) THEN
            RAISE EXCEPTION USING ERRCODE='23505', MESSAGE='Conflicting master at the same capture instant';
        END IF;
        INSERT INTO tally_bridge.party_master AS existing
            (tenant_id,company_id,source_party_id,ledger_name,ledger_group,gstin,source_capture_epoch)
        SELECT p_tenant_id,p_company_id,item->>'guid',item->>'name',item->>'group',item->>'gstin',v_capture_epoch
        FROM jsonb_array_elements(v_records) AS x(item)
        ON CONFLICT (tenant_id,company_id,source_party_id) DO UPDATE
        SET ledger_name=EXCLUDED.ledger_name,ledger_group=EXCLUDED.ledger_group,
            gstin=EXCLUDED.gstin,source_capture_epoch=EXCLUDED.source_capture_epoch
        WHERE existing.source_capture_epoch IS NULL OR existing.source_capture_epoch < EXCLUDED.source_capture_epoch;
    END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.tally_receive_master_batch(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tally_receive_master_batch(uuid, uuid, jsonb) TO service_role;