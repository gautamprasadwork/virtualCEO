-- The game's own economy phase (seen by the collector) matches simcotools' phase period
-- at the moment the collector ran.
select p.snapshot_date, p.collected_at, p.economy_phase, sp.economy_phase as simcotools_phase
from {{ ref('clean_company_profile') }} p
join {{ ref('clean_simcotools_phases') }} sp on p.collected_at >= sp.starts_at and p.collected_at < sp.ends_at
where p.economy_phase is not null and p.economy_phase <> sp.economy_phase
