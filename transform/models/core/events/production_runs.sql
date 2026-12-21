select transaction_id, ts, report_day, resource_id, quality, quantity,
       unit_price, amount as cost, building_name, description
from {{ ref('clean_ledger_entries') }}
where category = 'production'
