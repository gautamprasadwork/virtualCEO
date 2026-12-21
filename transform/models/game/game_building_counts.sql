{{ config(alias='building_counts', materialized='table') }}
-- Grain: one building type in the realm on one fetch day (public data from simcotools.com).
-- Name: join building_types. Share of all buildings: buildings_in_realm / sum over the day.
select day, building_type_id, buildings_in_realm
from {{ ref('clean_simcotools_building_counts') }}
