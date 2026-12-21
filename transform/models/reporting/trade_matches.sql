-- FIFO matching of stock in (contract/market buys) against stock out
-- (contract/market sells + retail units) per item & quality.
-- Gives realised profit per matched lot and how long stock was held.
with moves as (
    select ts, resource_id, quality, 'in' dir, quantity qty, unit_price px, transaction_id
    from {{ ref('clean_ledger_entries') }}
    where category in ('contract','market') and side = 'buy' and quantity > 0
    union all
    select ts, resource_id, quality, 'out', quantity, unit_price, transaction_id
    from {{ ref('clean_ledger_entries') }}
    where category in ('contract','market') and side = 'sell' and quantity > 0
    union all
    select ts, resource_id, quality, 'out', units, unit_price, transaction_id
    from {{ ref('retail_sales') }} where units > 0
), cum as (
    select *, sum(qty) over (partition by resource_id, quality, dir order by ts, transaction_id
                             rows unbounded preceding) as cum_end
    from moves
), ranges as (select *, cum_end - qty as cum_start from cum)
select
    i.resource_id, i.quality,
    i.transaction_id as buy_id, o.transaction_id as sell_id,
    i.ts as bought_at, o.ts as sold_at,
    least(i.cum_end, o.cum_end) - greatest(i.cum_start, o.cum_start) as matched_qty,
    i.px as buy_price, o.px as sell_price,
    (o.px - i.px) * (least(i.cum_end, o.cum_end) - greatest(i.cum_start, o.cum_start)) as realised_profit,
    date_diff('minute', i.ts, o.ts) / 60.0 as hours_held
from ranges i
join ranges o
  on i.dir = 'in' and o.dir = 'out'
 and i.resource_id = o.resource_id and i.quality = o.quality
 and i.cum_start < o.cum_end and o.cum_start < i.cum_end
