{{ config(alias='cash_flow_statement') }}
with src as (
    select *, row_number() over (partition by "timestamp" order by _file_date desc) rn
    from {{ source('raw','cash_flow_statement') }}
)
select
    "timestamp"::timestamptz as snapshot_ts,
    cast(timezone('UTC', "timestamp"::timestamptz) as date) as report_day,
    all_income::double all_income, all_expenses::double all_expenses,
    from_retail::double from_retail, from_customers::double from_customers,
    from_exchange::double from_exchange, from_interest::double from_interest,
    from_poaching::double from_poaching, from_game::double from_game,
    from_employees::double from_employees, from_royalties::double from_royalties,
    for_pa_quests::double for_pa_quests, to_suppliers::double to_suppliers,
    to_exchange::double to_exchange, to_employees::double to_employees,
    to_executives::double to_executives, for_interest::double for_interest,
    for_fees::double for_fees, for_accounting::double for_accounting,
    investment_in_bonds::double investment_in_bonds,
    government_order_deposits::double government_order_deposits, bonds::double bonds
from src where rn = 1
