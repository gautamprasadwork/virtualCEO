-- Every day from the first day simcotools covers has an economy phase.
select day from {{ ref('game_company_profile') }}
where economy_phase is null and day >= (select min(day) from {{ ref('clean_simcotools_realm_days') }})
