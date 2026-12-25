{{ config(alias='buildings', materialized='table') }}
-- Grain: one of your buildings on one day.
-- On days the collector ran, everything comes from the game (list, level, busy, selling); on other days
-- the list, type and level come from simcotools.com (daily from 21 Dec 2026).
with public as (
    select s.day, (b->>'id')::bigint as building_id, (b->>'kind')::integer as building_type_id,
           (b->>'size')::integer as level
    from {{ ref('clean_simcotools_company') }} s, unnest(from_json(s.buildings, '["json"]')) t(b)
    -- on days the collector saw your buildings, the game's own list wins (simcotools may be older)
    where s.day not in (select distinct snapshot_date from {{ ref('clean_buildings') }})
), game as (
    select snapshot_date as day, building_id, try_cast(building_code as integer) as building_type_id,
           building_name, level, busy_with, busy_started + to_seconds(busy_seconds) as busy_until,
           selling_resource_id, selling_units, selling_price
    from {{ ref('clean_buildings') }}
)
select
    (select max(company_id) from {{ ref('clean_company_profile') }}) as company_id,
    coalesce(g.day, p.day)                                   as day,
    coalesce(g.building_id, p.building_id)                   as building_id,
    coalesce(p.building_type_id, g.building_type_id)         as building_type_id,
    bt.building_type_name,
    bt.category                                              as building_category,
    coalesce(g.building_name, bt.building_type_name)         as building_name,
    coalesce(g.level, p.level)                               as level,
    g.busy_with is not null                                  as is_busy,
    g.busy_with,
    g.busy_until,
    g.selling_resource_id                                    as selling_product_id,
    g.selling_units                                          as selling_quantity,
    g.selling_price
from public p
full join game g on g.day = p.day and g.building_id = p.building_id
left join {{ ref('lookup_building_types') }} bt on bt.building_type_id = coalesce(p.building_type_id, g.building_type_id)
