{{ config(alias='building_types', materialized='table') }}
-- Grain: one kind of building. Codes and names as the ledger reports them;
-- the Encyclopedia collection will add the kinds not built yet and their costs.
select building_kind_id as building_type_id,
       mode(building_name) as building_type_name,
       min(ts) as first_seen
from {{ ref('clean_ledger_entries') }}
where category = 'construction' and building_kind_id is not null
group by 1
