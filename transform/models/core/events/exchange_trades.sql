select transaction_id, ts, report_day, side,
       md5(partner_name) as partner_key, partner_name,
       resource_id, quality, quantity, unit_price, abs(amount) as trade_value, game_profit
from {{ ref('clean_ledger_entries') }}
where category = 'market'
