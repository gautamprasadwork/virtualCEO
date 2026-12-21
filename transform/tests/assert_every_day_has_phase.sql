-- Every day from the first realm day simcotools covers has an economy phase.
select day from {{ ref('game_calendar') }}
where economy_phase is null and day >= (select min(day) from {{ ref('game_realm_days') }})
