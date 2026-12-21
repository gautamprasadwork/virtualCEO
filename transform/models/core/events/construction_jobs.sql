select transaction_id, ts, report_day, building_kind_id, building_name,
       building_level, amount as cost, description
from {{ ref('clean_ledger_entries') }}
where category = 'construction'
