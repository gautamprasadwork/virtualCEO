{{ config(alias='warehouse_days', materialized='table') }}
-- Grain: one product at one quality in your warehouse when the collector ran.
-- Goods placed in stores are not in the warehouse: total stock is company_days.stock_at_cost.
select
    snapshot_date as day, resource_id as product_id, quality,
    quantity::decimal(24, 4)               as quantity,
    cost_labor::decimal(18, 2)             as cost_labour,
    cost_management::decimal(18, 2)        as cost_management,
    cost_purchased::decimal(18, 2)         as cost_bought_in,
    (cost_value - coalesce(cost_labor, 0) - coalesce(cost_management, 0) - coalesce(cost_purchased, 0))::decimal(18, 2) as cost_materials,
    cost_value::decimal(18, 2)             as total_cost
from {{ ref('clean_inventory') }}
