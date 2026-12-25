{{ config(alias='company_profile', materialized='table') }}
-- Grain: your company on one game day: everything that describes the company that day.
--   standing:  value, rank, level, credit rating
--   finances:  balance sheet, income statement and cash-flow totals (from the game's statements)
--   settings:  administration overhead, sales and production speed bonus
--   people & assets: employees, daily salaries, buildings, warehouse value (totals of the detail tables)
--   bonds & construction: bonds sold, interest paid, construction spend
--   the economy: phase and the size of the whole realm (simcotools.com)
-- Snapshot columns (level, XP, bonuses, employees, buildings, warehouse) are filed under the game day
-- the collector ran in; a game day ends when the game closes its books (~01:10 UTC).
-- Value, rank and admin overhead come from the game when collected, else from simcotools
-- (rank in the game's numbering: simcotools counts one higher).
with me as (select max(company_id) id from {{ ref('clean_company_profile') }}),
bounds as (
    select least(min(report_day), (select min(report_day) from {{ ref('clean_report_days') }})) lo,
           greatest(max(report_day), (select max(report_day) from {{ ref('clean_report_days') }}),
                    (select max(snapshot_date) from {{ ref('clean_company_profile') }})) hi
    from {{ ref('clean_ledger_entries') }}
),
days as (select d::date as day from bounds, range(bounds.lo, bounds.hi + interval 1 day, interval 1 day) t(d)),
emp as (select day, count(*) as employees, sum(daily_salary) as employees_daily_salary
        from {{ ref('game_employees') }} group by 1),
bld as (select day, count(*) as buildings from {{ ref('game_buildings') }} group by 1),
stk as (select day, sum(total_value) as warehouse_value from {{ ref('game_stock') }} group by 1),
bond as (select day, sum(amount) as bonds_sold from {{ ref('game_trade') }} where movement_type = 'bond_sale' group by 1),
-- the economy phase of a game day = the phase when its books closed; for the open day, the phase now
phase_at as (
    select d.day,
           case when d.day > (select max(report_day) from {{ ref('clean_report_days') }}) then current_timestamp
                else coalesce((select max(rd.snapshot_ts) from {{ ref('clean_report_days') }} rd where rd.report_day = d.day),
                              timezone('UTC', d.day::timestamp + interval 70 minute)) end as ts
    from days d
),
phase as (
    select pa.day, arg_max(sp.economy_phase, sp.starts_at) as economy_phase
    from phase_at pa
    join {{ ref('clean_simcotools_phases') }} sp on pa.ts >= sp.starts_at and pa.ts < sp.ends_at
    group by 1
)
select
    (select id from me)                               as company_id,
    c.day,
    c.day > (select max(report_day) from {{ ref('clean_report_days') }}) as is_open_day,
    -- standing
    coalesce(h.company_value, s.company_value)::decimal(18, 2) as company_value,
    coalesce(h.company_rank, s.company_rank - 1)      as rank,
    s.eva_rank,
    coalesce(p.player_level, sc.level)                as level,
    p.level_name, p.xp, p.xp_to_next_level,
    coalesce(p.credit_rating, sc.credit_rating)       as credit_rating,
    p.max_buildings,
    -- balance sheet
    b.cash::decimal(18, 2)                            as cash,
    b.accounts_receivable::decimal(18, 2)             as receivables,
    (b.inv_materials + b.inv_research + b.inv_wip + b.inv_finished_goods + b.inv_valuation_allowance)::decimal(18, 2) as stock_value,
    (b.inv_materials + b.inv_research + b.inv_wip + b.inv_finished_goods)::decimal(18, 2) as stock_at_cost,
    b.buildings::decimal(18, 2)                       as buildings_value,
    b.liabilities::decimal(18, 2)                     as liabilities,
    -- income statement
    i.sales::decimal(18, 2)                           as sales,
    (-i.cogs)::decimal(18, 2)                         as cost_of_goods,
    i.net_income::decimal(18, 2)                      as net_profit,
    i.other_comprehensive_income::decimal(18, 2)      as stock_revaluation,
    -- cash flow
    cf.all_income::decimal(18, 2)                     as cash_in,
    (-cf.all_expenses)::decimal(18, 2)                as cash_out,
    (cf.all_income + cf.all_expenses)::decimal(18, 2) as net_cash_flow,
    -- bonds and construction
    coalesce(bond.bonds_sold, 0)::decimal(18, 2)      as bonds_sold,
    (-i.bond_interest_expense)::decimal(18, 2)        as bond_interest_paid,
    (-i.construction)::decimal(18, 2)                 as construction_spend,
    -- settings
    (coalesce(p.admin_overhead_base, sc.admin_overhead_base) * 100)::decimal(10, 2) as admin_overhead_pct,
    p.sales_modifier                                  as sales_speed_bonus_pct,
    p.production_modifier                             as production_speed_bonus_pct,
    -- people and assets (totals of employees, buildings and stock on days they were collected)
    s.workers,
    emp.employees,
    emp.employees_daily_salary::decimal(18, 2)        as employees_daily_salary,
    bld.buildings,
    stk.warehouse_value::decimal(18, 2)               as warehouse_value,
    -- the economy: simcotools' phase periods at the close of the day; if they don't cover it yet,
    -- the game's own phase seen by the collector that day, then simcotools' realm-day summary
    coalesce(ph.economy_phase, p.economy_phase, r.economy_phase) as economy_phase,
    r.active_companies                                as realm_active_companies,
    r.companies_value::decimal(20, 2)                 as realm_companies_value,
    r.total_buildings                                 as realm_buildings
from days c
left join {{ ref('clean_company_history') }} h on h.report_day = c.day
left join {{ ref('clean_balance_sheet') }} b on b.report_day = c.day
left join {{ ref('clean_income_statement') }} i on i.report_day = c.day
left join {{ ref('clean_cash_flow_statement') }} cf on cf.report_day = c.day
left join {{ ref('clean_company_profile') }} p on p.snapshot_date = c.day
left join {{ ref('clean_simcotools_company_history') }} s on s.day = c.day
left join {{ ref('clean_simcotools_company') }} sc on sc.day = c.day
left join {{ ref('clean_simcotools_realm_days') }} r on r.day = c.day
left join phase ph on ph.day = c.day
left join emp on emp.day = c.day
left join bld on bld.day = c.day
left join stk on stk.day = c.day
left join bond on bond.day = c.day
