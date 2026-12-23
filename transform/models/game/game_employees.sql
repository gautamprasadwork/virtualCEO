{{ config(alias='employees', materialized='table') }}
-- Grain: one employee (executive) of your company on one collection day:
-- role, daily salary, age and skills (skills and age grow almost daily).
with me as (select max(company_id) id from {{ ref('clean_company_profile') }})
select
    (select id from me)              as company_id,
    snapshot_date                    as day,
    executive_id                     as employee_id,
    executive_name                   as employee_name,
    role,
    daily_salary::decimal(18, 2)     as daily_salary,
    role_start                       as in_role_since,
    age,
    skill_coo, skill_cfo, skill_cmo, skill_cto
from {{ ref('clean_executives') }}
