select *,
    inv_materials + inv_research + inv_wip + inv_finished_goods as inventory_at_cost,
    -inv_valuation_allowance / nullif(inv_materials + inv_research + inv_wip + inv_finished_goods, 0)
        as valuation_allowance_pct,
    cash + accounts_receivable + inv_materials + inv_research + inv_wip + inv_finished_goods
        + inv_valuation_allowance + deposits + investment_in_bonds + buildings
        + construction_in_progress + patents - liabilities as company_value
from {{ ref('clean_balance_sheet') }}
