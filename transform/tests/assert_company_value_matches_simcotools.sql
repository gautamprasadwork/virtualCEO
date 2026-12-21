-- Cross-check: the game's own company value (past-finances) and simcotools' public value agree on every day both have.
select h.report_day, h.company_value, s.company_value as simcotools_value
from {{ ref('clean_company_history') }} h
join {{ ref('clean_simcotools_company_history') }} s on s.day = h.report_day
where abs(h.company_value - s.company_value) > 1
