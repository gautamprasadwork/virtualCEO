{{ config(alias='simcotools_phases') }}
select distinct payload->>'phase' as economy_phase,
       (payload->>'starts_at')::timestamptz as starts_at, (payload->>'ends_at')::timestamptz as ends_at
from {{ source('raw', 'simcotools_phases') }}
