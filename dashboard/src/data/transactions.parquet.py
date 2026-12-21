import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- every ledger line, for drill-downs
select l.transaction_id, l.ts, l.report_day, l.category, c.category_group, l.side,
       p.partner_name, r.resource_name, r.sector, l.quality, l.amount, l.description
from core.all_transactions l
left join core.transaction_types c using (category)
left join core.trading_partners p using (partner_key)
left join core.products r using (resource_id)
order by l.ts
""")
