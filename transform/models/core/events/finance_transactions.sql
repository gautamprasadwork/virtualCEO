-- Bonds, interest, fees, executive costs, overhead charges and game rewards.
select transaction_id, ts, report_day, category,
       case when partner_name is not null then md5(partner_name) end as partner_key,
       amount, description, details
from {{ ref('clean_ledger_entries') }}
where category in ('interest','own bonds','fees','taxes','executive salaries',
                   'executive training','executive poaching','game')
