-- The game's own economy phase (collector) and simcotools' agree on every day both have.
select p.snapshot_date, p.economy_phase, r.economy_phase as simcotools_phase
from {{ ref('clean_company_profile') }} p
join {{ ref('clean_simcotools_realm_days') }} r on r.day = p.snapshot_date
where p.economy_phase is not null and r.economy_phase is not null and p.economy_phase <> r.economy_phase
