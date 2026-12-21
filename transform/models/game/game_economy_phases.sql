{{ config(alias='economy_phases', materialized='table') }}
-- Grain: one period of one economy phase in the realm (public data from simcotools.com).
select economy_phase, starts_at, ends_at,
       date_diff('day', starts_at, ends_at) as days
from {{ ref('clean_simcotools_phases') }}
