{{ config(alias='executives', materialized='table') }}
-- Grain: one executive in one role at one salary for a period (valid_to empty = still in that role).
-- Skills and age grow almost daily, so they live in executive_days instead.
with s as (
    select *, lag(role || '|' || daily_salary) over (partition by executive_id order by snapshot_date) as prev_state,
           role || '|' || daily_salary as state
    from {{ ref('clean_executives') }}
), periods as (
    select *, sum(case when prev_state is distinct from state then 1 else 0 end)
                  over (partition by executive_id order by snapshot_date) as period
    from s
), last_snap as (select max(snapshot_date) d from {{ ref('clean_executives') }})
select
    executive_id, any_value(executive_name) as executive_name, any_value(role) as role,
    any_value(daily_salary)::decimal(18, 2) as daily_salary,
    min(role_start) as hired_at,
    min(snapshot_date) as valid_from,
    case when max(snapshot_date) < (select d from last_snap) then max(snapshot_date) end as valid_to
from periods
group by executive_id, period
