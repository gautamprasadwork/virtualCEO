-- Grain: one player-to-player contract (buy = you received goods, sell = you delivered).
select
    transaction_id, ts, report_day, side,
    md5(partner_name) as partner_key, partner_name,
    resource_id, quality, quantity, unit_price,
    abs(amount) as contract_value,
    game_profit,                                   -- profit the game booked (sell side only)
    game_profit / nullif(abs(amount) - game_profit, 0) as margin_on_cost
from {{ ref('clean_ledger_entries') }}
where category = 'contract'
