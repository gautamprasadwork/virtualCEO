{{ config(alias='bond_payments', materialized='view') }}
-- Grain: one interest payment to one bond holder.
select m.transaction_id, m.time, m.day,
       m.partner_id as holder_id, c.company_name as holder_name,
       m.bond_value, m.interest_rate_pct_per_day, m.amount
from {{ ref('game_money_movements') }} m
left join {{ ref('game_companies') }} c on c.company_id = m.partner_id
where m.movement_type = 'bond_interest'
