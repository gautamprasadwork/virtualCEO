{{ config(alias='simcotools_company') }}
-- Today's company card from simcotools.com, filed under the game day it was fetched in
-- (like the collector's snapshots). The latest fetch of each game day wins.
select * exclude (rn) from (
    select {{ game_day("(payload->>'fetched_at')::timestamptz") }} as day,
           (payload->>'company_id')::bigint as company_id,
           (payload->>'level')::integer as level, payload->>'rating' as credit_rating,
           (payload->>'admin_overhead')::double - 1 as admin_overhead_base,
           (payload->>'workers')::integer as workers,
           payload->'buildings' as buildings,
           (payload->>'fetched_at')::timestamptz as fetched_at,
           row_number() over (partition by {{ game_day("(payload->>'fetched_at')::timestamptz") }}
                              order by payload->>'fetched_at' desc, _file_date desc) rn
    from {{ source('raw', 'simcotools_company') }}
) where rn = 1
