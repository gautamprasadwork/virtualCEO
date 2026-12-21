{{ config(alias='realm_days', materialized='table') }}
-- Grain: the whole realm on one day (public data from simcotools.com).
select day, active_companies, companies_value::decimal(20, 2) as companies_value,
       total_buildings, bonds_sold::decimal(20, 2) as bonds_sold, economy_phase
from {{ ref('clean_simcotools_realm_days') }}
