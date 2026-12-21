{{ config(alias='building_counts', materialized='table') }}
-- Grain: one building type in the realm on one fetch day (public data from simcotools.com).
select day, building_type_id, building_name, buildings_in_realm, share
from {{ ref('clean_simcotools_building_counts') }}
