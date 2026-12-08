-- Fails if the game introduces an item name the resource seed does not know.
select distinct resource_text, category from {{ ref('stg_ledger') }}
where category in ('contract','market','sales') and resource_id is null
