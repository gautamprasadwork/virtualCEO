select snapshot_date, resource_id, quality, quantity, cost_value,
       cost_value / nullif(quantity, 0) as unit_cost, cost_labor, cost_management, cost_purchased
from {{ ref('clean_inventory') }}
