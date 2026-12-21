{{ config(alias='company_days', materialized='table') }}
-- Grain: your company on one game day. Only what events cannot give:
-- value and rank, the balance sheet, the accounting totals and company settings.
-- Value, rank and admin overhead come from the game's past-finances when collected, else from simcotools.
with me as (select max(company_id) id from {{ ref('clean_company_profile') }})
select
    (select id from me)                               as company_id,
    c.day,
    coalesce(h.company_value, s.company_value)::decimal(18, 2) as company_value,
    coalesce(h.company_rank, s.company_rank - 1)      as rank,     -- one numbering: the game's
    s.eva_rank,
    s.workers,
    b.cash::decimal(18, 2)                            as cash,
    b.accounts_receivable::decimal(18, 2)             as receivables,
    (b.inv_materials + b.inv_research + b.inv_wip + b.inv_finished_goods + b.inv_valuation_allowance)::decimal(18, 2) as stock_value,
    (b.inv_materials + b.inv_research + b.inv_wip + b.inv_finished_goods)::decimal(18, 2) as stock_at_cost,
    b.buildings::decimal(18, 2)                       as buildings_value,
    b.liabilities::decimal(18, 2)                     as liabilities,
    i.sales::decimal(18, 2)                           as sales,
    (-i.cogs)::decimal(18, 2)                         as cost_of_goods,
    i.net_income::decimal(18, 2)                      as net_profit,
    (-i.construction)::decimal(18, 2)                 as construction_spend,
    i.other_comprehensive_income::decimal(18, 2)      as stock_revaluation,
    coalesce(p.player_level, sc.level)                as level,
    p.level_name, p.xp, p.xp_to_next_level, coalesce(p.credit_rating, sc.credit_rating) as credit_rating, p.max_buildings,
    (coalesce(p.admin_overhead_base, sc.admin_overhead_base) * 100)::decimal(10, 2) as admin_overhead_pct,
    p.sales_modifier                                  as sales_bonus_pct,
    p.production_modifier                             as production_bonus_pct
from {{ ref('game_calendar') }} c
left join {{ ref('clean_company_history') }} h on h.report_day = c.day
left join {{ ref('clean_balance_sheet') }} b on b.report_day = c.day
left join {{ ref('clean_income_statement') }} i on i.report_day = c.day
left join {{ ref('clean_company_profile') }} p on p.snapshot_date = c.day
left join {{ ref('clean_simcotools_company_history') }} s on s.day = c.day
left join {{ ref('clean_simcotools_company') }} sc on sc.day = c.day
where h.report_day is not null or b.report_day is not null or s.day is not null
