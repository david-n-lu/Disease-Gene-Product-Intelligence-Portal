# Disease-Gene Product Intelligence Portal Prototype

This static prototype turns a product catalog into a decision engine for disease-related genes and drug-target clone development.

For simple offline browsing, open `index.html` in a browser.

For the GeneCopoeia page-by-page catalog crawler, run the local server so the app can use its same-origin crawler proxy:

```bash
node server.js
```

Then open the URL printed in the terminal, usually `http://127.0.0.1:8765/`.

If another server is already using port `8765`, run `node server.js 8766`. The app can use `http://127.0.0.1:8766/api/genecopoeia-page` as the crawler proxy while preserving the `localStorage` cache for the page you already have open.

## Implemented

- Unified search across genes, diseases, aliases, pathways, catalog numbers, products, and development opportunities.
- Faceted filters for result type, disease area, product type, species, evidence score, and availability.
- Shareable portal URLs restore search keywords, filters, result view, pagination, product-record source, table sort, and selected detail records from the query string.
- Gene detail views with aliases, identifiers, disease evidence, product coverage, product gaps, and request actions.
- Disease detail views with ranked genes, suggested panels, and product coverage by gene.
- Product-development dashboard ranked by disease evidence, demand, trend, product gap, and feasibility.
- Sortable, paginated All Product Records table with CSV export.
- All Product Records combines seeded product records with a GeneCopoeia catalog-page index, including product-family pages, application/resource pages, and the GeneCopoeia gene-search entry point.
- GeneCopoeia catalog downloader walks a bounded set of readable Reagents/product-family pages and paginated GeneCopoeia search results until pages stop returning new catalog IDs, page-checkpoint-saves compact `EX-`, antibody, `hRP-`, qPCR, and miRNA records into browser `localStorage` during the crawl, marks partial versus complete crawler caches, reuses current complete downloads instead of recrawling, and merges saved records into All Product Records.
- Microsoft Edge `.mht` / `.mhtml` GeneCopoeia search snapshots can be imported locally; save each Gene-tab results page, select all saved pages with **Import MHT rows**, and the app parses the rows into reusable catalog availability records merged into All Product Records. Rows that share a clone/catalog ID but represent different product formats are kept as separate records.
- Add gene of interest now includes a reusable GeneCopoeia MHTML capture workflow: **Copy capture helper** can save rendered Gene-tab pages into the local `genecopoeia-mhtml-captures` folder, and **Load saved captures** imports every saved page matching the entered gene symbol.
- Local crawler server (`server.js`) serves the app and provides `/api/genecopoeia-page`, a same-origin GeneCopoeia HTML fetch proxy that avoids browser CORS blocking during large catalog downloads, plus `/api/save-genecopoeia-mhtml` and `/api/genecopoeia-mhtml-captures` for rendered GeneCopoeia page snapshots.
- Downloaded GeneCopoeia catalog records are integrated into product lookup by gene symbol/alias where the catalog name or parsed target supports it, so newly added genes can surface matching local products.
- "Add gene of interest" intake with an AI evidence search engine, evidence details, source URLs, research links, and browser `localStorage` persistence.
- Saved genes of interest are upserted into a local custom database as searchable gene, disease, and gene-disease evidence records.
- Newly added genes can be listed directly with the `Newly added genes` quick button or the matching Result type filter.
- Custom gene entries can be deleted from the gene detail panel, removing their saved requests, custom evidence, generated opportunities, and cached structure records from local storage.
- Saved requests retain selected AI evidence, UniProt/AlphaFold structure records, product-use publication findings, source URLs, and requested product types for later assistant answers.
- Source-Backed Assistant reads both seeded catalog data and saved gene-of-interest records, including custom evidence sources and requested products when no catalog product exists yet.
- Source-Backed Assistant includes an AI-mode-style agent search that decomposes the typed question into focused live PubMed, Europe PMC, OpenAlex, NCBI, ClinVar, UniProt, AlphaFold, and GeneCopoeia searches, ranks evidence by question relevance, and merges it with local saved records.
- AI evidence collection that combines seeded disease-gene/product evidence with live public-source adapters for PubMed, NCBI Gene, and ClinVar when browser policy permits.
- UniProt + AlphaFold structure collection for target genes, including membrane classification, transmembrane regions, extracellular/topological domains, functional domains, PDB cross-references, AlphaFold model links, and structure source URLs.
- PubMed product-use publication search for records that mention `Genecopoeia, Inc.` / `GeneCopoeia, Inc.`, with PMID links and automatic Notes-field summaries for product usage evidence review.
- PubMed product-use publication cards can be removed if article methods/full text do not confirm GeneCopoeia product usage, cleaning pending and saved PMID references.
- Source-backed assistant prototype that cites seeded catalog and public evidence sources.

## Database Direction

Move `data.js` into normalized tables:

- `genes`
- `diseases`
- `gene_disease_evidence`
- `products`
- `product_documents`
- `development_requests`
- `development_opportunities`
- `sources`

The scoring logic in `app.js` can later become a backend service or scheduled data pipeline.
