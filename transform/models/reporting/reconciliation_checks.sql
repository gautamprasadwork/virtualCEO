-- Control: per closed game day, the ledger (money_movements) must equal the game's cash-flow
-- statement, and salaries and interest must equal the income statement.
with m as (
    select day,
        sum(amount) filter (where category = 'sales')                               as ledger_retail,  -- the statement's "from retail" also holds fair/farmer event income
        sum(amount) filter (where channel = 'contract' and direction = 'sell')      as ledger_customers,
        -sum(amount) filter (where channel = 'contract' and direction = 'buy')      as ledger_suppliers,
        -sum(amount) filter (where channel = 'exchange' and direction = 'buy')      as ledger_to_exchange,
        -sum(amount) filter (where category like 'executive%' and direction = 'out') + coalesce(sum(amount) filter (where category like 'executive%' and direction = 'in'), 0) as ledger_executives,
        -sum(amount) filter (where movement_type = 'bond_interest')                 as ledger_interest,
        sum(case when direction in ('sell', 'in') then amount else -amount end)     as ledger_total,
        sum(amount) filter (where category = 'executive salaries')                 as salaries_events
    from {{ ref('game_money_movements') }} where not is_open_day group by 1
)
select c.report_day as day,
    coalesce(m.ledger_retail, 0)      - c.from_retail     as diff_retail,
    coalesce(m.ledger_customers, 0)   - c.from_customers  as diff_customers,
    coalesce(m.ledger_suppliers, 0)   - c.to_suppliers    as diff_suppliers,
    coalesce(m.ledger_to_exchange, 0) - c.to_exchange     as diff_to_exchange,
    coalesce(m.ledger_executives, 0)  - c.to_executives   as diff_executives,
    coalesce(m.ledger_interest, 0)    - c.for_interest    as diff_interest,
    coalesce(m.ledger_total, 0)       - (c.all_income + c.all_expenses) as diff_total,
    coalesce(m.salaries_events, 0)    + i.salaries        as diff_salaries_vs_income_statement,
    coalesce(-m.ledger_interest, 0)   + i.bond_interest_expense as diff_interest_vs_income_statement,
    m.day is not null as has_ledger
from {{ ref('clean_cash_flow_statement') }} c
left join {{ ref('clean_income_statement') }} i using (report_day)
left join m on m.day = c.report_day
