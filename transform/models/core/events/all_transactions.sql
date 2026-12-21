-- Grain: one ledger transaction. The single source every other fact is cut from.
select
    transaction_id, ts, report_day, is_open_period, category,
    case when partner_name is not null then md5(partner_name) end as partner_key,
    resource_id, quality, side, amount, description
from {{ ref('clean_ledger_entries') }}
