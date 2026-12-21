-- Grain: one building on one collection day. What you owned, its level, and what it was doing.
select
    snapshot_date, building_id, building_name, building_code, building_category, level,
    busy_with is not null                           as is_busy,
    busy_with,
    busy_started,
    busy_started + to_seconds(busy_seconds)         as busy_until,
    selling_resource_id, selling_units, selling_price
from {{ ref('clean_buildings') }}
