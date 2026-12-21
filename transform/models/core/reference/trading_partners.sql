-- Every company you have traded with or owe bond interest to.
select
    md5(partner_name)                                   as partner_key,
    partner_name,
    min(ts)                                             as first_seen,
    max(ts)                                             as last_seen,
    count(*) filter (where side = 'buy')                as buy_txns,
    count(*) filter (where side = 'sell')               as sell_txns,
    count(*) filter (where category in ('interest','own bonds')) as bond_txns,
    case
        when count(*) filter (where side = 'buy') > 0 and count(*) filter (where side = 'sell') > 0 then 'supplier & customer'
        when count(*) filter (where side = 'buy') > 0 then 'supplier'
        when count(*) filter (where side = 'sell') > 0 then 'customer'
        else 'bondholder'
    end                                                 as partner_role
from {{ ref('clean_ledger_entries') }}
where partner_name is not null and partner_name <> ''
group by partner_name
