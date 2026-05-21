# Disease-Gene Product Intelligence Portal Prototype

This static prototype turns a product catalog into a decision engine for disease-related genes and drug-target clone development.

Open `index.html` in a browser to try it.

## Implemented

- Unified search across genes, diseases, aliases, pathways, catalog numbers, products, and development opportunities.
- Faceted filters for result type, disease area, product type, species, evidence score, and availability.
- Gene detail views with aliases, identifiers, disease evidence, product coverage, product gaps, and request actions.
- Disease detail views with ranked genes, suggested panels, and product coverage by gene.
- Product-development dashboard ranked by disease evidence, demand, trend, product gap, and feasibility.
- Sortable, paginated All Product Records table with CSV export.
- All Product Records combines seeded product records with a GeneCopoeia catalog-page index, including product-family pages, application/resource pages, and the GeneCopoeia gene-search entry point.
- "Add gene of interest" intake with an AI evidence search engine, evidence details, source URLs, research links, and browser `localStorage` persistence.
- Saved genes of interest are upserted into a local custom database as searchable gene, disease, and gene-disease evidence records.
- Newly added genes can be listed directly with the `Newly added genes` quick button or the matching Result type filter.
- Custom gene entries can be deleted from the gene detail panel, removing their saved requests, custom evidence, generated opportunities, and cached structure records from local storage.
- Saved requests retain selected AI evidence, UniProt/AlphaFold structure records, product-use publication findings, source URLs, and requested product types for later assistant answers.
- Source-Backed Assistant reads both seeded catalog data and saved gene-of-interest records, including custom evidence sources and requested products when no catalog product exists yet.
- Source-Backed Assistant includes an AI agent search that merges local saved records with live PubMed/NCBI/ClinVar, UniProt, AlphaFold, and GeneCopoeia product-use reference adapters.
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
