{{ config(alias='executives') }}
select
    _file_date as snapshot_date,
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
from {{ source('raw','executives') }}
