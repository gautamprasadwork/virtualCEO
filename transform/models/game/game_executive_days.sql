{{ config(alias='executive_days', materialized='table') }}
-- Grain: one executive on one collection day: skills and age (they grow with experience).
select snapshot_date as day, executive_id, executive_name, role, age,
       skill_coo, skill_cfo, skill_cmo, skill_cto
from {{ ref('clean_executives') }}
