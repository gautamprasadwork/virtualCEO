{{ config(alias='production_runs', materialized='view') }}
-- Grain: one production order in one of your buildings, or a refund of unpaid wages when one is cancelled.
select
    m.transaction_id, m.time, m.day,
    coalesce(m.building_type_id, bt.building_type_id) as building_type_id,
    m.building_name,
    m.product_id, p.product_name, m.quality, m.quantity,
    m.unit_price as unit_cost, m.amount, m.direction, m.description
from {{ ref('game_money_movements') }} m
left join {{ ref('game_products') }} p on p.product_id = m.product_id
left join {{ ref('game_building_types') }} bt on bt.building_type_name = m.building_name
where m.movement_type = 'production'
