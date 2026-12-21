{{ config(alias='expenses', materialized='view') }}
-- Grain: one money movement that is not a trade, production, bond or upgrade.
select
    m.transaction_id, m.time, m.day,
    case
        when m.category = 'executive salaries' then 'executive salaries'
        when m.category = 'executive training' then 'executive training'
        when m.category = 'executive poaching' then 'hiring fees'
        when m.category = 'fees'               then 'exchange fees'
        when m.category = 'taxes'              then 'accounting overhead'
        when m.category = 'sales' and m.description like 'Inventory loss%' then 'stock loss'
        when m.category = 'game' and m.description like 'Achievement%'    then 'game reward'
        when m.category = 'game' and m.description like '%research%'       then 'research bought'
        else 'event'
    end                                       as type,
    m.direction, m.amount,
    m.product_id, p.product_name, m.executive_name, m.description
from {{ ref('game_money_movements') }} m
left join {{ ref('game_products') }} p on p.product_id = m.product_id
where m.movement_type = 'expense'
