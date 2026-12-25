{{ config(alias='buildings') }}
-- One row per building per game day the collector ran in (collector v0.3.0+).
-- `level` is the building size; `busy_*` describes what the building was doing when collected.
with b as (
    select _file_date, unnest(from_json(payload, '["json"]')) as j
    from {{ source('raw','buildings') }}
    where json_type(payload) = 'ARRAY'
    union all
    select _file_date, payload
    from {{ source('raw','buildings') }}
    where json_type(payload) = 'OBJECT'
)
select
    r.game_day as snapshot_date,
    (j->>'id')::bigint                              as building_id,
    j->>'name'                                      as building_name,
    j->>'kind'                                      as building_code,
    j->>'category'                                  as building_category,
    try_cast(j->>'size' as integer)                 as level,
    j->>'busy_category'                             as busy_with,
    try_cast(j->>'busy_started' as timestamptz)     as busy_started,
    try_cast(j->>'busy_seconds' as double)          as busy_seconds,
    try_cast(j->>'sell_resource' as integer)        as selling_resource_id,
    try_cast(j->>'sell_amount' as double)           as selling_units,
    try_cast(j->>'sell_price' as double)            as selling_price
from b
join {{ ref('clean_collector_runs') }} r on r.file_date = b._file_date and r.is_kept
