{{ config(alias='building_types', materialized='table') }}
-- Grain: one kind of building in the game (full catalogue), plus when you first built one.
with built as (
    select building_kind_id as building_type_id, min(ts) as first_built
    from {{ ref('clean_ledger_entries') }}
    where category = 'construction' and building_kind_id is not null
    group by 1
)
select b.building_type_id, b.building_type_name, b.category, b.construction_units, b.build_hours,
       b.salary_modifier, built.first_built
from {{ ref('lookup_building_types') }} b
left join built using (building_type_id)
