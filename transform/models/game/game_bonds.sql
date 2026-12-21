{{ config(alias='bonds', materialized='view') }}
-- Grain: one sale of your bonds to one company (you borrowing money).
select m.transaction_id, m.time, m.day,
       m.partner_id as holder_id, c.company_name as holder_name,
       m.bonds_count, m.amount, m.interest_rate_pct_per_day
from {{ ref('game_money_movements') }} m
left join {{ ref('game_companies') }} c on c.company_id = m.partner_id
where m.movement_type = 'bond_sale'
