-- Fails if any stored amount is negative (direction carries the sign).
select transaction_id, amount from {{ ref('game_money_movements') }} where amount < 0
