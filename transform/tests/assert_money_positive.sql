-- Fails if any stored amount is negative (direction carries the sign).
select transaction_id, amount from {{ ref('game_trade') }} where amount < 0
