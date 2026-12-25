{{ config(alias='company_profile') }}
-- One row per game day the collector ran in: company settings and progress that the game does not keep history of.
-- snapshot_date = the game day of collected_at (see clean_collector_runs).
-- Level/XP/economy fields are collected from collector v0.3.0 on (earlier days are null).
select
    r.game_day as snapshot_date,
    (payload->>'company_id')::bigint            as company_id,
    payload->>'company'                         as company_name,
    (payload->>'admin_overhead_base')::double - 1 as admin_overhead_base,
    try_cast(payload->>'sales_modifier' as double)      as sales_modifier,
    try_cast(payload->>'production_modifier' as double) as production_modifier,
    try_cast(payload->>'eva_rank' as integer)           as eva_rank,
    try_cast(payload->>'level' as integer)              as player_level,
    payload->>'level_name'                              as level_name,
    try_cast(payload->>'xp' as bigint)                  as xp,
    try_cast(payload->>'xp_to_next_level' as bigint)    as xp_to_next_level,
    try_cast(payload->>'rank' as integer)               as company_rank,
    payload->>'rating_code'                             as credit_rating,
    case try_cast(payload->>'economy_state' as integer)
        when 0 then 'recession' when 1 then 'normal' when 2 then 'boom' end as economy_phase,
    try_cast(payload->>'max_buildings' as integer)      as max_buildings,
    try_cast(payload->>'cash_now' as double)            as cash_at_collection,
    (payload->>'collected_at')::timestamptz             as collected_at
from {{ source('raw','company_profile') }} c
join {{ ref('clean_collector_runs') }} r on r.file_date = c._file_date and r.is_kept
