-- One row per collection day: settings that the game does not keep history of.
select
    _file_date as snapshot_date,
    (payload->>'company_id')::bigint            as company_id,
    payload->>'company'                         as company_name,
    (payload->>'admin_overhead_base')::double - 1 as admin_overhead_base,
    try_cast(payload->>'sales_modifier' as double)      as sales_modifier,
    try_cast(payload->>'production_modifier' as double) as production_modifier,
    try_cast(payload->>'eva_rank' as integer)           as eva_rank,
    try_cast(payload->>'level' as integer)              as player_level,
    try_cast(payload->>'cash_now' as double)            as cash_at_collection,
    (payload->>'collected_at')::timestamptz             as collected_at
from {{ source('bronze','company') }}
