{{ config(alias='simcotools_company_history') }}
select * exclude (rn) from (
    select (payload->>'day')::date as day, (payload->>'company_id')::bigint as company_id,
           (payload->>'value')::double as company_value, (payload->>'rank')::integer as company_rank,
           (payload->>'eva_rank')::integer as eva_rank, (payload->>'buildings_value')::double as buildings_value,
           (payload->>'workers')::integer as workers, (payload->>'bonds_sold')::double as bonds_sold,
           row_number() over (partition by payload->>'day' order by payload->>'fetched_at' desc, _file_date desc) rn
    from {{ source('raw', 'simcotools_company_history') }}
) where rn = 1
