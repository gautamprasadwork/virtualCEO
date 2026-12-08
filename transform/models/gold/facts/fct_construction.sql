select transaction_id, ts, report_date, building_kind_id, building_name,
       building_level, amount as cost, description
from {{ ref('stg_ledger') }}
where category = 'construction'
