{{ config(alias='inventory') }}
-- Inventory snapshot per game day the collector ran in (the game keeps no history of this).
select
    cr.game_day as snapshot_date,
    w.resource as resource_name,
    r.product_id as resource_id,
    w.quality::integer as quality,
    w.amount::double as quantity,
    (w.cost_labor::double + w.cost_management::double + w.cost_3rd_party::double
     + w.cost_material_1::double + w.cost_material_2::double + w.cost_material_3::double
     + w.cost_material_4::double + w.cost_material_5::double) as cost_value,
    w.cost_labor::double as cost_labor,
    w.cost_management::double as cost_management,
    w.cost_3rd_party::double as cost_purchased
from {{ source('raw','inventory') }} w
join {{ ref('clean_collector_runs') }} cr on cr.file_date = w._file_date and cr.is_kept
left join {{ ref('lookup_products') }} r on lower(r.product_name) = lower(w.resource)
