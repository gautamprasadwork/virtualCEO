select transaction_id, ts, report_date, resource_id, quality, quantity,
       unit_price, amount as cost, building_name, description
from {{ ref('stg_ledger') }}
where category = 'production'
