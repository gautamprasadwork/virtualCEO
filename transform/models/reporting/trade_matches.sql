-- FIFO matching of stock in (contract/exchange buys) against stock out
-- (contract/exchange sells + store sales) per product & quality.
-- Gives realised profit per matched lot and how long stock was held.
with moves as (
    select time, product_id, quality, case direction when 'buy' then 'in' else 'out' end dir,
           quantity qty, unit_price px, transaction_id
    from {{ ref('game_transactions') }}
    where quantity > 0 and quality is not null
), cum as (
    select *, sum(qty) over (partition by product_id, quality, dir order by time, transaction_id
                             rows unbounded preceding) as cum_end
    from moves
), ranges as (select *, cum_end - qty as cum_start from cum)
select
    i.product_id as resource_id, i.quality,
    i.transaction_id as buy_id, o.transaction_id as sell_id,
    i.time as bought_at, o.time as sold_at,
    least(i.cum_end, o.cum_end) - greatest(i.cum_start, o.cum_start) as matched_qty,
    i.px as buy_price, o.px as sell_price,
    (o.px - i.px) * (least(i.cum_end, o.cum_end) - greatest(i.cum_start, o.cum_start)) as realised_profit,
    date_diff('minute', i.time, o.time) / 60.0 as hours_held
from ranges i
join ranges o
  on i.dir = 'in' and o.dir = 'out'
 and i.product_id = o.product_id and i.quality = o.quality
 and i.cum_start < o.cum_end and o.cum_start < i.cum_end
