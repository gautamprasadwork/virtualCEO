{{ config(alias='stock', materialized='table') }}
-- Grain: one product at one quality in your warehouse when the collector ran.
-- Goods placed in your shops are NOT in the warehouse: total stock is company_profile.stock_at_cost.
with me as (select max(company_id) id from {{ ref('clean_company_profile') }})
select
    (select id from me)                    as company_id,
    snapshot_date                          as day,
    resource_id                            as product_id,
    quality,
    quantity::decimal(24, 4)               as quantity,
    (cost_value / nullif(quantity, 0))::decimal(20, 4) as unit_cost,
    cost_value::decimal(18, 2)             as total_value,
    cost_labor::decimal(18, 2)             as cost_labour,
    cost_management::decimal(18, 2)        as cost_management,
    cost_purchased::decimal(18, 2)         as cost_bought_in,
    (cost_value - coalesce(cost_labor, 0) - coalesce(cost_management, 0) - coalesce(cost_purchased, 0))::decimal(18, 2) as cost_materials
from {{ ref('clean_inventory') }}
