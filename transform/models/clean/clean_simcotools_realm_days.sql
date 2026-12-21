{{ config(alias='simcotools_realm_days') }}
select * exclude (rn) from (
    select (payload->>'day')::date as day, (payload->>'active_companies')::integer as active_companies,
           (payload->>'companies_value')::double as companies_value,
           (payload->>'total_buildings')::integer as total_buildings, (payload->>'bonds_sold')::double as bonds_sold,
           payload->>'phase' as economy_phase,
           row_number() over (partition by payload->>'day' order by payload->>'fetched_at' desc, _file_date desc) rn
    from {{ source('raw', 'simcotools_realm_days') }}
) where rn = 1
