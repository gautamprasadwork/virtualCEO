select resource_id, resource_name, sector from {{ ref('lookup_products') }}
