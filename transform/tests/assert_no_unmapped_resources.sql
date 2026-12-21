-- Fails if the game introduces an item name the resource seed does not know.
-- Non-item sales rows (e.g. "Inventory loss on retail cancel", PA quest rewards) have no item and are skipped.
select distinct resource_text, category from {{ ref('clean_ledger_entries') }}
where category in ('contract','market','sales')
  and nullif(resource_text, '') is not null
  and resource_id is null
