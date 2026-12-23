-- Fails if a ledger row is missing from money_movements, or is not picked up by exactly one of the six views.
with v as (
    select transaction_id from {{ ref('work_transactions') }}
    union all select transaction_id from {{ ref('work_production_runs') }}
    union all select transaction_id from {{ ref('work_expenses') }}
    union all select transaction_id from {{ ref('work_bonds') }}
    union all select transaction_id from {{ ref('work_bond_payments') }}
    union all select transaction_id from {{ ref('work_building_upgrades') }}
), counts as (select transaction_id, count(*) n from v group by 1)
select l.transaction_id, coalesce(c.n, 0) as views
from {{ ref('clean_ledger_entries') }} l left join counts c using (transaction_id)
where coalesce(c.n, 0) <> 1
