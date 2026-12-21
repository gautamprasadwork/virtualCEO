{{ config(alias='simcotools_company') }}
select * exclude (rn) from (
    select (payload->>'day')::date as day, (payload->>'company_id')::bigint as company_id,
           (payload->>'level')::integer as level, payload->>'rating' as credit_rating,
           (payload->>'admin_overhead')::double - 1 as admin_overhead_base,
           (payload->>'workers')::integer as workers, (payload->>'total_buildings')::integer as total_buildings,
           payload->'buildings' as buildings,
           row_number() over (partition by payload->>'day' order by payload->>'fetched_at' desc, _file_date desc) rn
    from {{ source('raw', 'simcotools_company') }}
) where rn = 1
