{{ config(alias='executives') }}
select
    r.game_day as snapshot_date,   -- game day the collector ran in
    (payload->>'id')::bigint as executive_id,
    payload->>'name' as executive_name,
    (payload->>'age')::integer as age,
    (payload->>'salary')::double as daily_salary,
    (payload->'skills'->>'coo')::integer as skill_coo,
    (payload->'skills'->>'cfo')::integer as skill_cfo,
    (payload->'skills'->>'cmo')::integer as skill_cmo,
    (payload->'skills'->>'cto')::integer as skill_cto,
    case payload->>'position' when 'o' then 'COO' when 'f' then 'CFO'
         when 'm' then 'CMO' when 't' then 'CTO' else 'Staff' end as role,
    (payload->>'start')::timestamp as role_start
from {{ source('raw','executives') }} e
join {{ ref('clean_collector_runs') }} r on r.file_date = e._file_date and r.is_kept
