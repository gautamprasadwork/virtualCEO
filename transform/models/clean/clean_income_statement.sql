{{ config(alias='income_statement') }}
with src as (
    select *, row_number() over (partition by "timestamp" order by _file_date desc) rn
    from {{ source('raw','income_statement') }}
)
select
    "timestamp"::timestamptz as snapshot_ts,
    cast(timezone('UTC', "timestamp"::timestamptz) as date) as report_day,
    sales::double sales, cogs::double cogs, freight_out::double freight_out,
    construction::double construction, exchange_fees::double exchange_fees,
    salaries::double salaries, training::double training, poaching::double poaching,
    achievements_referrals_pa::double achievements_referrals_pa,
    patent_conversion::double patent_conversion, bond_defaults::double bond_defaults,
    bond_writeoffs::double bond_writeoffs, accounting_overhead::double accounting_overhead,
    bond_interest_expense::double bond_interest_expense, bond_interest_income::double bond_interest_income,
    donations::double donations,
    government_order_deposit_forfeitures::double government_order_deposit_forfeitures,
    other_comprehensive_income::double other_comprehensive_income,
    netincome::double net_income
from src where rn = 1
