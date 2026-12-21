# One command per pipeline stage. `make all` = what the daily GitHub Action runs.
.PHONY: public raw transform test docs site preview all
DB ?= warehouse/virtualceo.duckdb
export VCEO_DB := $(abspath $(DB))

public:            ## fetch public company/realm data from simcotools.com into today's raw folder (5 requests)
	python pipeline/fetch_simcotools.py

raw:               ## load every raw folder into DuckDB schema `raw` (idempotent full refresh)
	python pipeline/load_raw.py --db $(DB)

transform:         ## lookup seeds + clean + game + reporting
	cd transform && dbt seed --profiles-dir . -q && dbt run --profiles-dir . -q

test:              ## data-quality & reconciliation tests
	cd transform && dbt test --profiles-dir . -q

docs:              ## lineage site
	cd transform && dbt docs generate --profiles-dir .

site:              ## build the dashboard + tables for the SQL page into dashboard/dist
	cd dashboard && npm run build
	mkdir -p dashboard/dist/download
	cp $(DB) dashboard/dist/download/virtualceo.duckdb
	python pipeline/export_tables.py --db $(DB) --out dashboard/dist/download/tables

preview: site      ## serve the built site at http://localhost:8000/virtualCEO/
	mkdir -p /tmp/vceo-site && rm -rf /tmp/vceo-site/virtualCEO && cp -r dashboard/dist /tmp/vceo-site/virtualCEO
	cd /tmp/vceo-site && python -m http.server 8000

all: public raw transform test
