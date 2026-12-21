-- Fails if any closed game day's ledger does not tie to the cash-flow statement (to the dollar).
select * from {{ ref('reconciliation_checks') }}
where has_ledger and (
    abs(diff_retail) > 1 or abs(diff_customers) > 1 or abs(diff_suppliers) > 1
    or abs(diff_to_exchange) > 1 or abs(diff_executives) > 1 or abs(diff_interest) > 1
)
