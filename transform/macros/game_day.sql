{#
  The game day a moment belongs to. The game closes its books once a day (~01:10 UTC) and names
  the day after the date it closes on, so a moment belongs to the first close at or after it.
  Moments after the last close belong to the open day (the same +23 h rule the ledger uses).
#}
{% macro game_day(ts) -%}
coalesce(
    (select min(rd.report_day) from {{ ref('clean_report_days') }} rd where rd.snapshot_ts >= {{ ts }}),
    cast(timezone('UTC', {{ ts }}) + interval 23 hour as date))
{%- endmacro %}
