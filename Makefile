# One command per pipeline stage. `make all` = what the daily GitHub Action runs.
DB ?= warehouse/virtualceo.duckdb
export VCEO_DB := $(abspath $(DB))

bronze:            ## load every raw folder into DuckDB (idempotent full refresh)
	python pipeline/load_bronze.py --db $(DB)

transform:         ## seeds + silver + gold + marts
	cd transform && dbt seed --profiles-dir . -q && dbt run --profiles-dir . -q

test:              ## data-quality & reconciliation tests
	cd transform && dbt test --profiles-dir . -q

docs:              ## lineage site
	cd transform && dbt docs generate --profiles-dir .

all: bronze transform test
