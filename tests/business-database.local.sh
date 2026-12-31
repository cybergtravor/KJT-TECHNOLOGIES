#!/usr/bin/env bash
# =====================================================================
# Business & Document Centre — database rule tests (LOCAL Postgres only)
# =====================================================================
# Applies to a throw-away local database that already has setup.sql and
# every migration applied (see DEVELOPMENT_GUIDE.md). It creates test
# users and records, checks Row Level Security and business rules, and
# exits non-zero on the first failure. NEVER point it at production.
#
#   PGHOST=/var/run/postgresql PGUSER=postgres PGDATABASE=kjt \
#     bash tests/business-database.local.sh
# =====================================================================
set -euo pipefail
: "${PGDATABASE:?set PGDATABASE to a LOCAL test database}"
case "${PGHOST:-}" in *supabase.co*|*pooler*) echo "Refusing to run against a hosted database"; exit 1;; esac

PSQL=(psql -X -q -A -t -v ON_ERROR_STOP=1)
pass=0
ok() { pass=$((pass+1)); echo "✔ $1"; }
fail() { echo "✘ $1"; exit 1; }

# as <uid|anon> <sql>  — run SQL as an API user inside one transaction.
as() {
  local who="$1"; shift
  local role="authenticated"; local uid="$who"
  if [ "$who" = anon ]; then role="anon"; uid=""; fi
  "${PSQL[@]}" -c "begin; set local role $role; set local request.jwt.uid = '$uid'; $*; commit;" 2>&1 | grep -v '^$' || true
}
expect_error() { local out; out=$(as "$1" "$2"); echo "$out" | grep -q "ERROR" || fail "$3 (expected an error, got: $out)"; ok "$3"; }
expect_value() { local out; out=$(as "$1" "$2" | tail -1); [ "$out" = "$3" ] || fail "$4 (expected '$3', got '$out')"; ok "$4"; }

SA=a0000000-0000-0000-0000-000000000001; FIN=a0000000-0000-0000-0000-000000000002
PM=a0000000-0000-0000-0000-000000000003; STAFF=a0000000-0000-0000-0000-000000000004
ED=a0000000-0000-0000-0000-000000000005; NOROLE=a0000000-0000-0000-0000-000000000006

"${PSQL[@]}" <<SQL
delete from public.payments where document_id in (select id from public.documents where title like 'TEST %' or title='Payment receipt');
delete from public.document_shares where document_id in (select id from public.documents where title like 'TEST %');
update public.documents set related_document_id = null where title like 'TEST %' or title='Payment receipt';
delete from public.documents where title like 'TEST %' or title = 'Payment receipt';
delete from public.tasks where title like 'TEST %';
delete from public.engagements where title like 'TEST %';
delete from public.clients where name like 'TEST %';
delete from public.admin_profiles where id in ('$SA','$FIN','$PM','$STAFF','$ED');
delete from auth.users where id in ('$SA','$FIN','$PM','$STAFF','$ED','$NOROLE');
insert into auth.users(id,email) values ('$SA','sa@kjt.test'),('$FIN','fin@kjt.test'),('$PM','pm@kjt.test'),('$STAFF','staff@kjt.test'),('$ED','ed@kjt.test'),('$NOROLE','random@kjt.test');
insert into public.admin_profiles(id,email,full_name,role) values
 ('$SA','sa@kjt.test','Test Super','superadmin'),('$FIN','fin@kjt.test','Test Finance','finance'),
 ('$PM','pm@kjt.test','Test PM','project_manager'),('$STAFF','staff@kjt.test','Test Staff','staff'),('$ED','ed@kjt.test','Test Editor','editor');
update public.business_profile set tax_enabled=false where id=1;
SQL

# --- Roles -------------------------------------------------------------
expect_error "$ED" "update public.admin_profiles set role='superadmin' where id='$ED'" "editor cannot promote themselves"
expect_value "$ED" "update public.admin_profiles set full_name='Ed Renamed' where id='$ED' returning full_name" "Ed Renamed" "user can change own display name"
expect_error "$FIN" "select public.admin_update_cms_user('$STAFF','admin',true,'x',null)" "finance cannot change roles"
expect_error "$SA" "select public.admin_update_cms_user('$SA','admin',true,'x',null)" "super admin cannot demote themselves"
expect_value "$ED" "select count(*) from public.clients" "0" "content editor cannot see clients"
expect_value "$NOROLE" "select count(*) from public.documents" "0" "signed-up user without a role sees no documents"
expect_value "$ED" "select public.is_admin()::text" "true" "editor keeps website content rights"
expect_value "$FIN" "select public.is_admin()::text" "false" "finance has no website content rights"

# --- Clients -----------------------------------------------------------
CLIENT=$(as "$FIN" "insert into public.clients(name,email,phone) values ('TEST Acme Ltd','Billing@Acme.test','0700000000') returning id" | tail -1)
[[ "$CLIENT" =~ ^[0-9a-f-]{36}$ ]] || fail "finance creates a client ($CLIENT)"; ok "finance creates a client"
expect_value "$FIN" "select email from public.clients where id='$CLIENT'" "billing@acme.test" "client email normalised"
expect_value "$STAFF" "select count(*) from public.clients where id='$CLIENT'" "1" "staff can read clients"
expect_error "$STAFF" "insert into public.clients(name) values ('TEST staff client')" "staff cannot create clients"
expect_value "$FIN" "select reference ~ '^KJT-CLT-[0-9]{4}-[0-9]{4}\$' from public.clients where id='$CLIENT'" "t" "client reference assigned on the server"

# --- Documents and totals ---------------------------------------------
INV=$(as "$FIN" "insert into public.documents(type_code,title,client_id,due_date,items,discount_type,discount_value,total,subtotal)
  values ('invoice','TEST invoice','$CLIENT', current_date + 14,
  '[{\"description\":\"Website build\",\"quantity\":1,\"unit_price\":1500000},{\"description\":\"Hosting\",\"quantity\":12,\"unit_price\":25000.50}]',
  'percent',10, 1, 1) returning id" | tail -1)
[[ "$INV" =~ ^[0-9a-f-]{36}$ ]] || fail "finance creates an invoice ($INV)"; ok "finance creates an invoice"
expect_value "$FIN" "select subtotal||'|'||discount_total||'|'||total||'|'||balance from public.documents where id='$INV'" "1800006.00|180000.60|1620005.40|1620005.40" "totals are calculated on the server (client-sent totals ignored)"
expect_value "$FIN" "select number ~ '^KJT-INV-[0-9]{4}-[0-9]{4}\$' from public.documents where id='$INV'" "t" "invoice number format KJT-INV-YYYY-NNNN"
expect_error "$FIN" "update public.documents set number='KJT-INV-2000-0001' where id='$INV' returning case when number='KJT-INV-2000-0001' then 1/0 end" "number cannot be changed"
expect_error "$FIN" "insert into public.documents(type_code,title,tax_enabled,tax_rate) values ('invoice','TEST tax',true,18)" "tax refused until configured in business profile"
expect_error "$FIN" "insert into public.documents(type_code,title,items) values ('invoice','TEST bad','[{\"description\":\"x\",\"quantity\":-1,\"unit_price\":5}]')" "negative quantities rejected"
expect_error "$PM" "insert into public.documents(type_code,title) values ('invoice','TEST pm invoice')" "project manager cannot create invoices"
PRP=$(as "$PM" "insert into public.documents(type_code,title,client_id,sections) values ('proposal','TEST proposal','$CLIENT','[{\"heading\":\"Scope\",\"content\":\"Build\"}]') returning id" | tail -1)
[[ "$PRP" =~ ^[0-9a-f-]{36}$ ]] || fail "project manager creates a proposal ($PRP)"; ok "project manager creates a proposal"
expect_value "$STAFF" "select count(*) from public.documents" "0" "staff cannot read documents"
expect_error "$FIN" "update public.documents set status='paid' where id='$INV'" "payment statuses cannot be set by hand"
expect_error "$FIN" "update public.documents set status='approved' where id='$INV'" "only administrators approve"
expect_value "$SA" "update public.documents set status='pending_approval' where id='$INV' returning status" "pending_approval" "invoice submitted for approval"
expect_value "$SA" "update public.documents set status='approved' where id='$INV' returning approved_by::text" "$SA" "administrator approves (approver recorded)"
expect_error "$FIN" "update public.documents set items='[]' where id='$INV'" "approved document content is locked"
expect_value "$FIN" "update public.documents set status='issued' where id='$INV' returning (issued_at is not null)::text" "true" "finance issues the approved invoice"
expect_value "$FIN" "update public.clients set name='TEST Acme Renamed' where id='$CLIENT' returning name" "TEST Acme Renamed" "client renamed after issue"
expect_value "$FIN" "select client_snapshot->>'name' from public.documents where id='$INV'" "TEST Acme Ltd" "issued invoice keeps the client details it was issued with"
expect_error "$FIN" "update public.documents set items='[]' where id='$INV'" "issued document content is locked"
expect_error "$FIN" "update public.documents set status='draft' where id='$INV'" "issued document cannot go back to draft"

# --- Payments and receipts --------------------------------------------
expect_error "$PM" "select public.record_payment('$INV',100,current_date,'cash')" "project manager cannot record payments"
expect_error "$FIN" "select public.record_payment('$INV',99999999,current_date,'cash')" "overpayment rejected"
expect_error "$FIN" "insert into public.payments(document_id,amount,currency,paid_on,method) values ('$INV',1,'UGX',current_date,'cash')" "payments cannot be inserted directly"
R1=$(as "$FIN" "select public.record_payment('$INV',620005.40,current_date,'mobile_money','MM-123','Deposit',true)->>'receipt_number'" | tail -1)
[[ "$R1" =~ ^KJT-RCT-[0-9]{4}-[0-9]{4}$ ]] || fail "partial payment issues a numbered receipt ($R1)"; ok "partial payment issues receipt $R1"
expect_value "$FIN" "select status||'|'||amount_paid||'|'||balance from public.documents where id='$INV'" "partially_paid|620005.40|1000000.00" "invoice partially paid, balance updated"
expect_value "$FIN" "select status||'|'||total||'|'||(related_document_id='$INV')::text from public.documents where number='$R1'" "issued|620005.40|true" "receipt linked to invoice with the paid amount"
expect_error "$FIN" "update public.documents set status='cancelled', cancel_reason='x' where id='$INV'" "invoice with payments cannot be cancelled"
as "$FIN" "select public.record_payment('$INV',1000000,current_date,'bank_transfer','TT-9',null,true)" >/dev/null
expect_value "$FIN" "select status||'|'||balance||'|'||(paid_at is not null)::text from public.documents where id='$INV'" "paid|0.00|true" "second payment marks the invoice paid"
expect_error "$FIN" "select public.record_payment('$INV',1,current_date,'cash')" "no payment accepted once fully paid"
PAY2=$(as "$FIN" "select id from public.payments where document_id='$INV' and amount=1000000" | tail -1)
expect_error "$FIN" "select public.void_payment('$PAY2','')" "voiding requires a reason"
as "$FIN" "select public.void_payment('$PAY2','Bounced transfer')" >/dev/null
expect_value "$FIN" "select status||'|'||balance from public.documents where id='$INV'" "partially_paid|1000000.00" "voiding a payment restores the balance"
expect_value "$FIN" "select d.status from public.payments p join public.documents d on d.id=p.receipt_id where p.id='$PAY2'" "cancelled" "the voided payment's receipt is cancelled"

# --- Sharing -----------------------------------------------------------
expect_error "$PM" "select public.create_document_share('$PRP',7)" "draft documents cannot be shared"
TOKEN=$(as "$FIN" "select public.create_document_share('$INV',7,'link',null)->>'token'" | tail -1)
[ ${#TOKEN} -ge 40 ] || fail "share link created ($TOKEN)"; ok "share link created (${#TOKEN}-character token)"
expect_value "$FIN" "select count(*) from public.document_shares where document_id='$INV'" "1" "share history visible to finance"
expect_error "$FIN" "select token_hash from public.document_shares" "token hash is not readable"
expect_value anon "select count(*) from public.documents" "0" "visitors cannot read the documents table"
expect_value anon "select (public.get_shared_document('$TOKEN')->'document'->>'balance')" "1000000.00" "client opens the shared link"
expect_value anon "select public.get_shared_document('$TOKEN')->'document' ? 'internal_notes'" "f" "internal notes are not exposed"
expect_value anon "select coalesce(public.get_shared_document('${TOKEN:0:43}x')::text,'null')" "null" "a wrong token returns nothing"
SHARE=$(as "$FIN" "select id from public.document_shares where document_id='$INV'" | tail -1)
as "$FIN" "select public.revoke_document_share('$SHARE')" >/dev/null
expect_value anon "select coalesce(public.get_shared_document('$TOKEN')::text,'null')" "null" "revoked link stops working"
expect_value "$FIN" "select string_agg(event, ',' order by id) from public.document_events where document_id='$INV'" "created,status,status,status,status,payment,status,payment,status,payment_voided,shared,viewed,share_revoked" "document history recorded"

# --- Engagements, tasks, timeline -------------------------------------
ENG=$(as "$PM" "insert into public.engagements(client_id,title) values ('$CLIENT','TEST website project') returning id" | tail -1)
[[ "$ENG" =~ ^[0-9a-f-]{36}$ ]] || fail "project manager creates an engagement ($ENG)"; ok "project manager creates an engagement"
as "$PM" "update public.engagements set stage='quotation' where id='$ENG'" >/dev/null
TASK=$(as "$PM" "insert into public.tasks(engagement_id,title,assigned_to) values ('$ENG','TEST prepare quote','$STAFF') returning id" | tail -1)
expect_value "$STAFF" "update public.tasks set status='done' where id='$TASK' returning (completed_at is not null)::text" "true" "assignee completes their task"
expect_error "$STAFF" "update public.tasks set title='changed' where id='$TASK'" "assignee cannot rewrite the task"
expect_value "$STAFF" "insert into public.client_activities(client_id,kind,body) values ('$CLIENT','note','TEST call notes') returning created_by_name" "Test Staff" "staff adds a timeline note (author set by server)"
expect_value "$FIN" "select count(*) >= 5 from public.client_activities where client_id='$CLIENT'" "t" "client timeline collects documents, payments and stage changes"

# --- Products ----------------------------------------------------------
expect_value anon "select name from public.products where slug='skulora'" "Skulora" "public can read the published Skulora product"
expect_error "$FIN" "insert into public.products(slug,name) values ('test-x','X')" "finance cannot edit website products"

echo "All $pass business database checks passed."
