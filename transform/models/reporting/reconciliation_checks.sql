-- Control: ledger totals per game day must equal the game's own cash-flow statement.
with l as (
    select report_day,
        sum(amount) filter (where category = 'sales')                    as ledger_retail,
        sum(amount) filter (where category = 'contract' and amount > 0)  as ledger_customers,
        sum(amount) filter (where category = 'contract' and amount < 0)  as ledger_suppliers,
        sum(amount) filter (where category = 'market' and amount < 0)    as ledger_to_exchange,
        sum(amount) filter (where category = 'market' and amount > 0)    as ledger_from_exchange,
        sum(amount) filter (where category like 'executive%')            as ledger_executives,
        sum(amount) filter (where category = 'interest')                 as ledger_interest,
        sum(amount)                                                      as ledger_total
    from {{ ref('clean_ledger_entries') }} where not is_open_period group by 1
)
select c.report_day,
    coalesce(l.ledger_retail,0)        - c.from_retail     as diff_retail,
    coalesce(l.ledger_customers,0)     - c.from_customers  as diff_customers,
    coalesce(l.ledger_suppliers,0)     - c.to_suppliers    as diff_suppliers,
    coalesce(l.ledger_to_exchange,0)   - c.to_exchange     as diff_to_exchange,
    coalesce(l.ledger_executives,0)    - c.to_executives   as diff_executives,
    coalesce(l.ledger_interest,0)      - c.for_interest    as diff_interest,
    coalesce(l.ledger_total,0)         - c.net_cash_change as diff_total,
    l.report_day is not null as has_ledger
from {{ ref('daily_cash_flow') }} c
left join l using (report_day)
