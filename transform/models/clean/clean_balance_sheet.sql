{{ config(alias='balance_sheet') }}
with src as (
    select *, row_number() over (partition by "timestamp" order by _file_date desc) rn
    from {{ source('raw','balance_sheet') }}
)
select
    "timestamp"::timestamptz as snapshot_ts,
    cast(timezone('UTC', "timestamp"::timestamptz) as date) as report_day,
    cash::double cash, accounts_receivable::double accounts_receivable,
    inventory_materials::double inv_materials, inventory_research::double inv_research,
    inventory_work_in_process::double inv_wip, inventory_finished_goods::double inv_finished_goods,
    inventory_valuation_allowance::double inv_valuation_allowance,
    deposits::double deposits, investment_in_bonds::double investment_in_bonds,
    buildings::double buildings, construction_in_progress::double construction_in_progress,
    patents::double patents, liabilities::double liabilities,
    contributed_capital::double contributed_capital, retained_earnings::double retained_earnings
from src where rn = 1
