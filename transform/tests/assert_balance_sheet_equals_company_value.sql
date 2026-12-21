-- Fails if assets - liabilities from the balance sheet differ from the reported company value.
select b.report_day, b.company_value as from_balance_sheet, c.company_value as reported
from {{ ref('daily_balance_sheet') }} b
join {{ ref('daily_company_value') }} c using (report_day)
where abs(b.company_value - c.company_value) > 1
