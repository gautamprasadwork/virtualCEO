-- One row per day and building in buildings, per day and employee in employees,
-- and per day, product and quality in stock.
select 'buildings' t, day, building_id::varchar k from {{ ref('game_buildings') }} group by day, building_id having count(*) > 1
union all
select 'employees', day, employee_id::varchar from {{ ref('game_employees') }} group by day, employee_id having count(*) > 1
union all
select 'stock', day, product_id || '/' || quality from {{ ref('game_stock') }} group by day, product_id, quality having count(*) > 1
