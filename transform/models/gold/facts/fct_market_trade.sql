select transaction_id, ts, report_date, side,
       md5(partner_name) as partner_key, partner_name,
       resource_id, quality, quantity, unit_price, abs(amount) as trade_value, game_profit
from {{ ref('stg_ledger') }}
where category = 'market'
