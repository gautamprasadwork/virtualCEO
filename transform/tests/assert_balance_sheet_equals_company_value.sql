-- Fails if assets - liabilities from the balance sheet differ from the reported company value.
select b.report_day, c.company_value
from {{ ref('clean_balance_sheet') }} b
join {{ ref('game_company_profile') }} c on c.day = b.report_day
where abs(b.cash + b.accounts_receivable + b.inv_materials + b.inv_research + b.inv_wip + b.inv_finished_goods
          + b.inv_valuation_allowance + b.deposits + b.investment_in_bonds + b.buildings
          + b.construction_in_progress + b.patents - b.liabilities - c.company_value) > 1
