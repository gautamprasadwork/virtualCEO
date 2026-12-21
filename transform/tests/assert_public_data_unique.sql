-- simcotools data: one row per day+product+quality, and per day+building type.
select 'market_days' t, day, product_id::varchar k from {{ ref('game_market_days') }}
group by day, product_id, quality having count(*) > 1
union all
select 'building_counts', day, building_type_id::varchar from {{ ref('game_building_counts') }}
group by day, building_type_id having count(*) > 1
