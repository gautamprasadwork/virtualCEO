-- Fails if assets - liabilities from the balance sheet differ from the reported company value.
select b.report_date, b.company_value as from_balance_sheet, c.company_value as reported
from {{ ref('fct_balance_daily') }} b
join {{ ref('fct_company_daily') }} c using (report_date)
where abs(b.company_value - c.company_value) > 1
