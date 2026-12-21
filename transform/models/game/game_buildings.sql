{{ config(alias='buildings', materialized='table') }}
-- Grain: one of your buildings on one collection day (from collector v0.3.0, 22 Dec 2026).
select
    snapshot_date as day, building_id, building_name,
    try_cast(building_code as integer) as building_type_id, building_code,
    building_category, level,
    busy_with is not null                          as is_busy,
    busy_with,
    busy_started + to_seconds(busy_seconds)        as busy_until,
    selling_resource_id as selling_product_id, selling_units as selling_quantity, selling_price
from {{ ref('clean_buildings') }}
