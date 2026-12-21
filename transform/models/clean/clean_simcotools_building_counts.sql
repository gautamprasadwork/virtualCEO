{{ config(alias='simcotools_building_counts') }}
select * exclude (rn) from (
    select (payload->>'day')::date as day, (payload->>'building_type_id')::integer as building_type_id,
           payload->>'building_name' as building_name, (payload->>'count')::integer as buildings_in_realm,
           (payload->>'share')::double as share,
           row_number() over (partition by payload->>'day', payload->>'building_type_id'
                              order by payload->>'fetched_at' desc, _file_date desc) rn
    from {{ source('raw', 'simcotools_building_counts') }}
) where rn = 1
