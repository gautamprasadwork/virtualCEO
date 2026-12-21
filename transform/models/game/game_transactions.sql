{{ config(alias='transactions', materialized='view') }}
-- Grain: one buy or sell of goods: in your stores, by contract, or on the exchange.
select
    m.transaction_id, m.time, m.day, m.channel, m.direction,
    m.partner_id, c.company_name                            as partner_name,
    m.product_id, p.product_name, m.quality,
    m.quantity, m.unit_price, m.amount,
    case when m.direction = 'sell' then m.unit_cost end    as unit_cost,
    case when m.direction = 'sell' then (m.unit_cost * m.quantity)::decimal(18, 2) end as cost,
    case when m.direction = 'sell' then (m.amount - m.unit_cost * m.quantity)::decimal(18, 2) end as profit,
    case when m.channel = 'store' then m.building_type_id end as store_type_id,
    case when m.channel = 'store' then m.building_name end    as store_name
from {{ ref('game_money_movements') }} m
left join {{ ref('game_companies') }} c on c.company_id = m.partner_id
left join {{ ref('game_products') }} p on p.product_id = m.product_id
where m.movement_type = 'trade'
