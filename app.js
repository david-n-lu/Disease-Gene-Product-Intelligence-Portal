const state = {
  query: "",
  type: "all",
  area: "all",
  productType: "all",
  species: "all",
  evidenceMin: 0,
  availability: "all",
  view: "cards",
  selected: null,
  resultPage: 1,
  resultPageSize: 10,
  requests: loadRequests(),
  customDb: loadCustomDatabase(),
  pendingResearch: null,
  pendingStructure: null,
  pendingProductUse: null,
  structureCache: loadStructureCache(),
  assistantAgentResult: null,
  sort: { key: "catalog", direction: "asc" },
  productRecordSource: "all",
  productTablePage: 1,
  productTablePageSize: 25
};

const geneCopoeiaSearchCountOverrides = {
  FCGR2B: {
    gene: 324,
    products: 0,
    web: 4,
    note: "Manual GeneCopoeia search review",
    updatedAt: "2026-05-20",
    resultNote:
      "GeneCopoeia's Gene tab is a dynamic search surface. Direct tab URLs can open the tab without loading rows, so this portal stores the source-backed product-family hits for FCGR2B locally.",
    productFamilies: [
      {
        label: "cDNA clone / lysate / protein / antibody / RNAi",
        evidence: "NCBI Gene LinkOut lists GeneCopoeia order options for GeneID 2213.",
        source: "NCBI Gene LinkOut",
        url: "https://www.ncbi.nlm.nih.gov/gene/2213"
      },
      {
        label: "Full-length cDNA clone and TALEN/CRISPR clone",
        evidence: "NCBI Nucleotide LinkOut lists GeneCopoeia full-length cDNA and TALEN/CRISPR clone ordering for an FCGR2B transcript.",
        source: "NCBI Nucleotide LinkOut",
        url: "https://www.ncbi.nlm.nih.gov/nuccore/NM_001002275.3"
      },
      {
        label: "qPCR primer / assay documentation",
        evidence: "GeneCopoeia qPCR datasheet includes FCGR2B with primer record HQP005290.",
        source: "GeneCopoeia datasheet",
        url: "https://www.genecopoeia.com/wp-content/uploads/oldpdfs/product/qpcr-arrays/gene/docs/QG003%20datasheet.pdf"
      },
      {
        label: "qPCR array panel documentation",
        evidence: "GeneCopoeia qPCR array datasheet includes FCGR2B among panel genes.",
        source: "GeneCopoeia datasheet",
        url: "https://www.genecopoeia.com/wp-content/uploads/oldpdfs/product/qpcr-arrays/gene/docs/QG063%20datasheet.pdf"
      }
    ]
  }
};

const els = {
  search: document.querySelector("#global-search"),
  runSearch: document.querySelector("#run-search"),
  typeFilter: document.querySelector("#type-filter"),
  areaFilter: document.querySelector("#area-filter"),
  productTypeFilter: document.querySelector("#product-type-filter"),
  speciesFilter: document.querySelector("#species-filter"),
  evidenceFilter: document.querySelector("#evidence-filter"),
  availabilityFilter: document.querySelector("#availability-filter"),
  results: document.querySelector("#results"),
  resultsTableWrap: document.querySelector("#results-table-wrap"),
  resultSummary: document.querySelector("#result-summary"),
  resultPageSize: document.querySelector("#result-page-size"),
  resultPrevPage: document.querySelector("#result-prev-page"),
  resultNextPage: document.querySelector("#result-next-page"),
  resultPageInfo: document.querySelector("#result-page-info"),
  detailTitle: document.querySelector("#detail-title"),
  detailSubtitle: document.querySelector("#detail-subtitle"),
  detailContent: document.querySelector("#detail-content"),
  productTable: document.querySelector("#product-table"),
  productRecordSource: document.querySelector("#product-record-source"),
  productPageSize: document.querySelector("#product-page-size"),
  productPrevPage: document.querySelector("#product-prev-page"),
  productNextPage: document.querySelector("#product-next-page"),
  productPageInfo: document.querySelector("#product-page-info"),
  opportunityBoard: document.querySelector("#opportunity-board"),
  metricProducts: document.querySelector("#metric-products"),
  metricEvidence: document.querySelector("#metric-evidence"),
  metricGaps: document.querySelector("#metric-gaps"),
  metricRequests: document.querySelector("#metric-requests"),
  exportProducts: document.querySelector("#export-products"),
  exportOpportunities: document.querySelector("#export-opportunities"),
  requestDialog: document.querySelector("#request-dialog"),
  requestForm: document.querySelector("#request-form"),
  openRequestPanel: document.querySelector("#open-request-panel"),
  saveRequest: document.querySelector("#save-request"),
  requestGene: document.querySelector("#request-gene"),
  requestDisease: document.querySelector("#request-disease"),
  requestProductType: document.querySelector("#request-product-type"),
  requestProductQuery: document.querySelector("#request-product-query"),
  requestEvidence: document.querySelector("#request-evidence"),
  requestSources: document.querySelector("#request-sources"),
  requestResearchLinks: document.querySelector("#request-research-links"),
  requestResearchStatus: document.querySelector("#request-research-status"),
  requestResearchResults: document.querySelector("#request-research-results"),
  refreshResearchLinks: document.querySelector("#refresh-research-links"),
  runGeneCopoeiaSearch: document.querySelector("#run-genecopoeia-search"),
  collectResearch: document.querySelector("#collect-research"),
  collectStructure: document.querySelector("#collect-structure"),
  requestStructureStatus: document.querySelector("#request-structure-status"),
  requestStructureResults: document.querySelector("#request-structure-results"),
  searchProductUse: document.querySelector("#search-product-use"),
  productUseStatus: document.querySelector("#product-use-status"),
  productUseResults: document.querySelector("#product-use-results"),
  showCustomGenes: document.querySelector("#show-custom-genes"),
  clearCustomFilter: document.querySelector("#clear-custom-filter"),
  requestNotes: document.querySelector("#request-notes"),
  assistantInput: document.querySelector("#assistant-input"),
  askAssistant: document.querySelector("#ask-assistant"),
  runAgentSearch: document.querySelector("#run-agent-search"),
  assistantAgentStatus: document.querySelector("#assistant-agent-status"),
  assistantAnswer: document.querySelector("#assistant-answer")
};

init();

function init() {
  migrateGeneCopoeiaSearchLinks();
  applyCustomDatabase();
  seedFilters();
  bindEvents();
  render();
  renderProductTable();
  renderAssistantAnswer();
}

function migrateGeneCopoeiaSearchLinks() {
  let changed = false;
  state.requests = state.requests.map((request) => {
    let requestChanged = false;
    const migratedUrls = (request.sourceUrls || []).map((url) => {
      const migrated = migrateLegacyGeneCopoeiaSearchUrl(url);
      if (migrated !== url) {
        changed = true;
        requestChanged = true;
      }
      return migrated;
    });
    return requestChanged ? { ...request, sourceUrls: unique(migratedUrls) } : request;
  });
  if (changed) localStorage.setItem("geneProductRequests", JSON.stringify(state.requests));
}

function migrateLegacyGeneCopoeiaSearchUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("genecopoeia.com") && parsed.pathname.includes("/product/search3/") && parsed.searchParams.get("search_type") === "4") {
      parsed.searchParams.set("search_type", "1");
      return parsed.toString();
    }
  } catch {
    return url;
  }
  return url;
}

function seedFilters() {
  fillSelect(els.areaFilter, unique(portalData.diseases.map((item) => item.area)).sort());
  fillSelect(
    els.productTypeFilter,
    unique([
      ...portalData.products.map((item) => item.type),
      ...catalogPages().map(catalogPageType),
      ...externalGeneCopoeiaRecords().map((record) => "GeneCopoeia gene-search result")
    ]).sort()
  );
  fillSelect(els.speciesFilter, unique(portalData.products.map((item) => item.species)).sort());
}

function fillSelect(select, values) {
  values.forEach((value) => {
    ensureSelectOption(select, value);
  });
}

function ensureSelectOption(select, value) {
  if (!value || Array.from(select.options).some((option) => option.value === value)) return;
  const option = document.createElement("option");
  option.value = value;
  option.textContent = value;
  select.append(option);
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value.trim();
    resetResultPage();
    resetProductTablePage();
    render();
    renderProductTable();
  });
  els.runSearch.addEventListener("click", () => {
    resetResultPage();
    resetProductTablePage();
    render();
    renderProductTable();
  });

  [
    [els.typeFilter, "type"],
    [els.areaFilter, "area"],
    [els.productTypeFilter, "productType"],
    [els.speciesFilter, "species"],
    [els.availabilityFilter, "availability"]
  ].forEach(([element, key]) => {
    element.addEventListener("change", () => {
      state[key] = element.value;
      resetResultPage();
      resetProductTablePage();
      render();
      renderProductTable();
    });
  });

  els.evidenceFilter.addEventListener("change", () => {
    state.evidenceMin = Number(els.evidenceFilter.value);
    resetResultPage();
    resetProductTablePage();
    render();
    renderProductTable();
  });

  document.querySelectorAll(".segment").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".segment").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      state.view = button.dataset.view;
      render();
    });
  });

  els.openRequestPanel.addEventListener("click", () => openRequestDialog());
  els.showCustomGenes.addEventListener("click", showCustomGenes);
  els.clearCustomFilter.addEventListener("click", clearCustomFilter);
  els.saveRequest.addEventListener("click", saveRequest);
  els.resultPageSize.addEventListener("change", () => {
    state.resultPageSize = els.resultPageSize.value === "all" ? "all" : Number(els.resultPageSize.value);
    resetResultPage();
    render();
  });
  els.resultPrevPage.addEventListener("click", () => {
    state.resultPage = Math.max(1, state.resultPage - 1);
    render();
  });
  els.resultNextPage.addEventListener("click", () => {
    state.resultPage += 1;
    render();
  });
  els.refreshResearchLinks.addEventListener("click", updateResearchLinks);
  els.runGeneCopoeiaSearch.addEventListener("click", runGeneCopoeiaSearchCommand);
  els.collectResearch.addEventListener("click", collectResearchEvidence);
  els.collectStructure.addEventListener("click", () => collectStructureEvidence("request"));
  els.searchProductUse.addEventListener("click", searchProductUsePublications);
  [els.requestGene, els.requestDisease, els.requestProductQuery].forEach((input) => input.addEventListener("input", updateResearchLinks));
  els.requestProductType.addEventListener("change", updateResearchLinks);
  els.exportProducts.addEventListener("click", () =>
    exportCsv("products.csv", productRecordsForTable({ paginate: false }).map(exportProductRecord))
  );
  els.productRecordSource.addEventListener("change", () => {
    state.productRecordSource = els.productRecordSource.value;
    resetProductTablePage();
    renderProductTable();
  });
  els.productPageSize.addEventListener("change", () => {
    state.productTablePageSize = els.productPageSize.value === "all" ? "all" : Number(els.productPageSize.value);
    resetProductTablePage();
    renderProductTable();
  });
  els.productPrevPage.addEventListener("click", () => {
    state.productTablePage = Math.max(1, state.productTablePage - 1);
    renderProductTable();
  });
  els.productNextPage.addEventListener("click", () => {
    state.productTablePage += 1;
    renderProductTable();
  });
  els.exportOpportunities.addEventListener("click", () => exportCsv("opportunities.csv", buildOpportunities()));
  els.askAssistant.addEventListener("click", renderAssistantAnswer);
  els.runAgentSearch.addEventListener("click", runAssistantAgentSearch);
  document.addEventListener("click", handlePublicationDeleteClick);
}

function showCustomGenes() {
  state.query = "";
  state.type = "customGene";
  els.search.value = "";
  els.typeFilter.value = "customGene";
  resetResultPage();
  render();
}

function clearCustomFilter() {
  state.query = "";
  state.type = "all";
  els.search.value = "";
  els.typeFilter.value = "all";
  resetResultPage();
  render();
}

function handlePublicationDeleteClick(event) {
  const button = event.target.closest("[data-delete-pmid]");
  if (!button) return;
  removeProductUsePublication(button.dataset.deletePmid);
}

function render() {
  const items = getFilteredResults();
  const pageItems = renderResultsPage(items);
  els.resultSummary.textContent =
    state.type === "customGene"
      ? `${items.length} newly added gene entries saved in this browser.`
      : `${items.length} ranked matches across genes, diseases, products, catalog pages, and development opportunities.`;

  renderOpportunities();
  updateMetrics();

  const selectedOnPage = pageItems.some((item) => item.type === state.selected?.type && item.id === state.selected?.id);
  if (!items.length) {
    state.selected = null;
    renderEmptyDetail();
  } else if (!state.selected || !selectedOnPage) {
    state.selected = { type: pageItems[0].type, id: pageItems[0].id };
    renderResultsPage(items);
    renderDetail(state.selected.type, state.selected.id);
  } else {
    renderDetail(state.selected.type, state.selected.id);
  }
}

function getFilteredResults() {
  const query = normalize(state.query);
  const products = portalData.products.filter(productPassesFilters).map((product) => resultFromProduct(product, query));
  const pages = catalogPages().filter(catalogPagePassesFilters).map((page) => resultFromCatalogPage(page, query));
  const genes = portalData.genes.filter(genePassesFilters).map((gene) => resultFromGene(gene, query));
  const diseases = portalData.diseases.filter(diseasePassesFilters).map((disease) => resultFromDisease(disease, query));
  const opportunities = buildOpportunities()
    .filter(opportunityPassesFilters)
    .map((opportunity) => resultFromOpportunity(opportunity, query));

  return [...genes, ...diseases, ...products, ...pages, ...opportunities]
    .filter((item) =>
      state.type === "customGene"
        ? item.type === "gene" && Boolean(getGene(item.id)?.custom)
        : state.type === "all" || item.type === state.type
    )
    .filter((item) => matchesQuery(item.matchText, query))
    .sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title));
}

function productPassesFilters(product) {
  const diseases = product.diseaseTags.map(getDisease).filter(Boolean);
  return (
    (state.area === "all" || diseases.some((disease) => disease.area === state.area)) &&
    (state.productType === "all" || product.type === state.productType) &&
    (state.species === "all" || product.species === state.species) &&
    (state.availability === "all" || product.availability === state.availability) &&
    maxEvidenceForGene(product.gene) >= state.evidenceMin
  );
}

function catalogPagePassesFilters(page) {
  const type = catalogPageType(page);
  const searchable = normalize([page.catalog, page.name, page.url, type].join(" "));
  return (
    (state.area === "all" || searchable.includes(normalize(state.area))) &&
    (state.productType === "all" || type === state.productType || searchable.includes(normalize(state.productType))) &&
    (state.species === "all" || state.species === "All") &&
    (state.availability === "all" || state.availability === "GeneCopoeia catalog") &&
    state.evidenceMin === 0
  );
}

function genePassesFilters(gene) {
  const diseases = evidenceForGene(gene.symbol).map((item) => getDisease(item.disease)).filter(Boolean);
  return (
    (state.area === "all" || diseases.some((disease) => disease.area === state.area)) &&
    (state.species === "all" || gene.species.includes(state.species)) &&
    maxEvidenceForGene(gene.symbol) >= state.evidenceMin
  );
}

function diseasePassesFilters(disease) {
  return (
    (state.area === "all" || disease.area === state.area) &&
    evidenceForDisease(disease.id).some((item) => item.score >= state.evidenceMin)
  );
}

function opportunityPassesFilters(opportunity) {
  const disease = getDisease(opportunity.diseaseId);
  return (
    (state.area === "all" || disease?.area === state.area || opportunity.stage === "Requested") &&
    (state.productType === "all" || opportunity.productType === state.productType) &&
    (state.species === "all" || opportunity.species === state.species) &&
    (state.availability === "all" || state.availability === "Development gap") &&
    opportunity.evidenceScore >= state.evidenceMin
  );
}

function resultFromProduct(product, query) {
  const diseaseNames = product.diseaseTags.map((id) => getDisease(id)?.name).filter(Boolean);
  const evidence = maxEvidenceForGene(product.gene);
  const geneTerms = geneSearchTermsForTarget(product);
  return {
    id: product.productId,
    type: "product",
    title: product.name,
    subtitle: `${product.catalog} | ${product.type} | ${product.gene}`,
    meta: [product.species, product.availability, `Evidence ${evidence}`],
    rank: rankText({ ...product, geneTerms }, query) + evidence + (product.availability === "In stock" ? 8 : 0),
    matchText: normalize([
      product.catalog,
      product.productId,
      product.name,
      product.gene,
      geneTerms.join(" "),
      product.type,
      product.species,
      product.vector,
      product.delivery,
      product.assay,
      product.availability,
      product.docs.join(" "),
      diseaseNames.join(" ")
    ].join(" "))
  };
}

function resultFromCatalogPage(page, query) {
  const type = catalogPageType(page);
  return {
    id: page.pageId,
    type: "catalogPage",
    title: page.name,
    subtitle: `${page.catalog} | ${type}`,
    meta: ["GeneCopoeia catalog", "Official page", "Gene-search linked"],
    rank: rankText({ ...page, type }, query) + (type === "Gene search" ? 90 : 50),
    matchText: normalize([page.catalog, page.name, page.url, type, "genecopoeia catalog gene search"].join(" "))
  };
}

function resultFromGene(gene, query) {
  const evidence = evidenceForGene(gene.symbol);
  const productCount = productsForGene(gene.symbol).length;
  const externalCatalog = geneCopoeiaExternalHitForGene(gene.symbol);
  return {
    id: gene.symbol,
    type: "gene",
    title: gene.symbol,
    subtitle: gene.name,
    description: gene.summary,
    meta: [
      ...(gene.custom ? ["Newly added"] : []),
      `${evidence.length} disease links`,
      `${productCount} local products`,
      ...(externalCatalog ? [geneCopoeiaCountLabel(externalCatalog)] : []),
      `Evidence ${maxEvidenceForGene(gene.symbol)}`
    ],
    rank: rankText(gene, query) + maxEvidenceForGene(gene.symbol) + productCount * 5,
    matchText: normalize([
      gene.symbol,
      gene.name,
      gene.aliases.join(" "),
      gene.pathways.join(" "),
      gene.summary,
      gene.identifiers.hgnc,
      gene.identifiers.entrez,
      gene.identifiers.ensembl
    ].join(" "))
  };
}

function resultFromDisease(disease, query) {
  const evidence = evidenceForDisease(disease.id);
  const genes = evidence.map((item) => item.gene);
  const topEvidence = Math.max(0, ...evidence.map((item) => item.score));
  return {
    id: disease.id,
    type: "disease",
    title: disease.name,
    subtitle: disease.description,
    meta: [disease.area, `${genes.length} ranked genes`, `Top evidence ${topEvidence}`],
    rank: rankText(disease, query) + topEvidence,
    matchText: normalize([disease.name, disease.area, disease.synonyms.join(" "), disease.description, genes.join(" ")].join(" "))
  };
}

function resultFromOpportunity(opportunity, query) {
  const disease = getDisease(opportunity.diseaseId);
  return {
    id: opportunity.id,
    type: "opportunity",
    title: `${opportunity.gene} ${opportunity.productType}`,
    subtitle: `${disease?.name || opportunity.diseaseName || opportunity.diseaseId} | ${opportunity.reason}`,
    meta: [`Score ${opportunity.score}`, opportunity.stage, opportunity.species],
    rank: rankText(opportunity, query) + opportunity.score,
    matchText: normalize([opportunity.gene, opportunity.productType, opportunity.reason, disease?.name, opportunity.diseaseName].join(" "))
  };
}

function renderResultsPage(items) {
  const page = resultPagination(items.length);
  const pageItems = items.slice(page.start, page.end);
  els.resultPageInfo.textContent = items.length
    ? `Page ${state.resultPage} of ${page.totalPages} | ${page.start + 1}-${page.end} of ${items.length} results`
    : "0 results";
  els.resultPrevPage.disabled = state.resultPage <= 1 || !items.length;
  els.resultNextPage.disabled = state.resultPage >= page.totalPages || !items.length;

  if (state.view === "cards") {
    els.results.classList.remove("hidden");
    els.resultsTableWrap.classList.add("hidden");
    renderCards(pageItems);
  } else {
    els.results.classList.add("hidden");
    els.resultsTableWrap.classList.remove("hidden");
    renderResultsTable(pageItems);
  }

  return pageItems;
}

function resultPagination(total) {
  if (state.resultPageSize === "all") {
    state.resultPage = 1;
    return { start: 0, end: total, totalPages: 1 };
  }
  const size = Number(state.resultPageSize) || 10;
  const totalPages = Math.max(1, Math.ceil(total / size));
  state.resultPage = Math.min(Math.max(1, state.resultPage), totalPages);
  const start = (state.resultPage - 1) * size;
  const end = Math.min(start + size, total);
  return { start, end, totalPages };
}

function resetResultPage() {
  state.resultPage = 1;
}

function renderCards(items) {
  els.results.innerHTML = "";
  if (!items.length) {
    els.results.innerHTML = `<div class="empty-state">No results match the current filters. Try clearing one filter or add a gene of interest.</div>`;
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `result-card ${item.type}-result`;
    if (state.selected?.type === item.type && state.selected?.id === item.id) card.classList.add("selected");
    card.innerHTML = `
      <span class="type-pill ${item.type}">${labelForType(item.type)}</span>
      <strong>${escapeHtml(item.title)}</strong>
      <span class="result-subtitle">${escapeHtml(item.subtitle)}</span>
      ${
        item.type === "gene" && item.description
          ? `<span class="result-description">${escapeHtml(item.description)}</span>`
          : ""
      }
      <div class="chip-row">${item.meta.map((meta) => `<span class="chip">${escapeHtml(meta)}</span>`).join("")}</div>
    `;
    card.addEventListener("click", () => selectItem(item.type, item.id));
    els.results.append(card);
  });
}

function renderResultsTable(items) {
  els.resultsTableWrap.innerHTML = `
    <table>
      <thead><tr><th>Type</th><th>Name</th><th>Context</th><th>Signals</th></tr></thead>
      <tbody>
        ${items
          .map(
            (item) => `
              <tr data-type="${item.type}" data-id="${item.id}">
                <td><span class="type-pill ${item.type}">${labelForType(item.type)}</span></td>
                <td><strong>${escapeHtml(item.title)}</strong></td>
                <td>${escapeHtml(item.subtitle)}</td>
                <td>${item.meta.map((meta) => `<span class="chip">${escapeHtml(meta)}</span>`).join("")}</td>
              </tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;
  els.resultsTableWrap.querySelectorAll("tr[data-id]").forEach((row) => {
    row.addEventListener("click", () => selectItem(row.dataset.type, row.dataset.id));
  });
}

function selectItem(type, id) {
  state.selected = { type, id };
  renderDetail(type, id);
  renderResultsPage(getFilteredResults());
}

function renderDetail(type, id) {
  if (type === "gene") renderGeneDetail(id);
  if (type === "disease") renderDiseaseDetail(id);
  if (type === "product") renderProductDetail(id);
  if (type === "catalogPage") renderCatalogPageDetail(id);
  if (type === "opportunity") renderOpportunityDetail(id);
}

function renderEmptyDetail() {
  els.detailTitle.textContent = "No matching result";
  els.detailSubtitle.textContent = "Adjust the search terms or filters to inspect a gene, disease, product, catalog page, or development opportunity.";
  els.detailContent.innerHTML = `<div class="empty-state">No decision summary is available for the current filters.</div>`;
}

function renderGeneDetail(symbol) {
  const gene = getGene(symbol);
  const evidence = evidenceForGene(symbol).sort((a, b) => b.score - a.score);
  const products = productsForGene(symbol);
  const gaps = productGapsForGene(symbol);
  const customGene = isCustomGene(symbol);
  els.detailTitle.textContent = `${gene.symbol}: ${gene.name}`;
  els.detailSubtitle.textContent = gene.summary;
  els.detailContent.innerHTML = `
    <div class="identity-grid">
      ${detailStat("HGNC", gene.identifiers.hgnc)}
      ${detailStat("NCBI Gene", gene.identifiers.entrez)}
      ${detailStat("Ensembl", gene.identifiers.ensembl)}
      ${detailStat("Aliases", gene.aliases.join(", "))}
    </div>
    <h3>Protein structure intelligence</h3>
    <div class="structure-panel">
      <div class="form-section-header">
        <span class="muted">Collect UniProt topology and AlphaFold structure links for this target.</span>
        <button class="primary-button small-button" data-structure-gene="${gene.symbol}" type="button">Collect structure</button>
      </div>
      <div class="muted" data-structure-status="${gene.symbol}">${
        state.structureCache[gene.symbol] ? "Structure information collected." : "No structure search has been run yet."
      }</div>
      <div class="research-results scrollable-result-panel" data-structure-results="${gene.symbol}">
        ${state.structureCache[gene.symbol] ? renderStructureSummary(state.structureCache[gene.symbol]) : ""}
      </div>
    </div>
    <h3>Disease associations</h3>
    ${renderDiseaseAssociationSummary(gene, evidence)}
    <div class="stack scrollable-result-panel evidence-result-list">${evidence.map(renderEvidenceCard).join("")}</div>
    <h3>Local mapped products</h3>
    ${products.length ? products.map(renderProductMini).join("") : `<p>No mapped products yet.</p>`}
    <h3>GeneCopoeia external catalog search</h3>
    ${renderGeneCopoeiaExternalCatalogPanel(gene.symbol)}
    <h3>Missing product opportunities</h3>
    <div class="chip-row">${gaps.map((gap) => `<span class="gap-chip">${escapeHtml(gap)}</span>`).join("")}</div>
    <div class="action-row">
      <button class="primary-button" data-request-gene="${gene.symbol}" type="button">Request new product</button>
      <button class="secondary-button" data-assistant-query="What should GeneCopoeia develop next for ${gene.symbol}?" type="button">Ask assistant</button>
      ${
        customGene
          ? `<button class="danger-button" data-delete-gene="${gene.symbol}" type="button">Delete gene entry</button>`
          : `<button class="danger-button" type="button" disabled title="Seed catalog genes are protected">Seed gene protected</button>`
      }
    </div>
  `;
  wireDetailActions();
  wireStructureActions();
  wireDeleteActions();
}

function renderDiseaseDetail(id) {
  const disease = getDisease(id);
  const evidence = evidenceForDisease(id).sort((a, b) => b.score - a.score);
  els.detailTitle.textContent = disease.name;
  els.detailSubtitle.textContent = `${disease.area} | ${disease.description}`;
  els.detailContent.innerHTML = `
    <h3>Ranked genes</h3>
    <div class="stack scrollable-result-panel evidence-result-list">${evidence.map(renderEvidenceCard).join("")}</div>
    <h3>Suggested disease panel</h3>
    <div class="chip-row">${evidence.slice(0, 6).map((item) => `<span class="chip strong">${item.gene}</span>`).join("")}</div>
    <h3>Products by gene</h3>
    ${evidence
      .map(
        (item) => `
          <div class="coverage-row">
            <strong>${item.gene}</strong>
            <span>${productsForGene(item.gene).length} mapped products</span>
            <span>${productGapsForGene(item.gene).length} product gaps</span>
          </div>`
      )
      .join("")}
    <div class="action-row">
      <button class="primary-button" data-request-disease="${disease.name}" type="button">Request custom disease set</button>
      <button class="secondary-button" data-assistant-query="Build a product-development plan for ${disease.name}" type="button">Ask assistant</button>
    </div>
  `;
  wireDetailActions();
}

function renderProductDetail(productId) {
  const product = portalData.products.find((item) => item.productId === productId);
  const diseaseNames = product.diseaseTags.map((tag) => getDisease(tag)?.name).filter(Boolean);
  const evidence = evidenceForGene(product.gene).sort((a, b) => b.score - a.score);
  const catalogLinks = getGeneCopoeiaCatalogLinks(product);
  const geneTerms = geneSearchTermsForTarget(product);
  els.detailTitle.textContent = product.name;
  els.detailSubtitle.textContent = `${product.catalog} | ${product.type}`;
  els.detailContent.innerHTML = `
    <div class="identity-grid">
      ${detailStat("Gene", product.gene)}
      ${detailStat("Symbol / alias", geneTerms.join(", "))}
      ${detailStat("Species", product.species)}
      ${detailStat("Vector", product.vector)}
      ${detailStat("Availability", product.availability)}
    </div>
    <h3>Product context</h3>
    <p>${escapeHtml(product.assay)} product using ${escapeHtml(product.delivery)} delivery. Disease tags: ${escapeHtml(diseaseNames.join(", "))}.</p>
    <h3>Documentation</h3>
    <div class="chip-row">${product.docs.map((doc) => `<span class="chip">${escapeHtml(doc)}</span>`).join("")}</div>
    <h3>GeneCopoeia catalog</h3>
    ${renderCatalogLinks(catalogLinks)}
    <h3>Evidence linked to ${product.gene}</h3>
    <div class="stack scrollable-result-panel evidence-result-list">${evidence.map(renderEvidenceCard).join("")}</div>
    <h3>Sources</h3>
    ${renderSourceLinks(product.sourceIds)}
  `;
}

function renderCatalogPageDetail(pageId) {
  const page = getCatalogPage(pageId);
  const type = catalogPageType(page);
  els.detailTitle.textContent = page.name;
  els.detailSubtitle.textContent = `${page.catalog} | GeneCopoeia catalog page`;
  els.detailContent.innerHTML = `
    <div class="identity-grid">
      ${detailStat("Record", page.catalog)}
      ${detailStat("Type", type)}
      ${detailStat("Source", "GeneCopoeia")}
      ${detailStat("Availability", "Catalog page")}
    </div>
    <h3>Catalog context</h3>
    <p>This record indexes an official GeneCopoeia product, service, application, or support page so the portal can browse catalog coverage page by page while still searching disease-gene opportunity data.</p>
    <h3>GeneCopoeia links</h3>
    ${renderCatalogLinks([
      { label: "Open catalog page", url: page.url },
      { label: "Search GeneCopoeia by gene", url: getGeneCopoeiaGeneSearchUrl() },
      { label: "All products and services", url: "https://www.genecopoeia.com/product/products-and-services/" }
    ])}
  `;
}

function renderOpportunityDetail(id) {
  const opportunity = buildOpportunities().find((item) => item.id === id);
  const disease = getDisease(opportunity.diseaseId);
  els.detailTitle.textContent = `${opportunity.gene} ${opportunity.productType}`;
  els.detailSubtitle.textContent = `${disease?.name || opportunity.diseaseName || opportunity.diseaseId} | Opportunity score ${opportunity.score}`;
  els.detailContent.innerHTML = `
    <div class="identity-grid">
      ${detailStat("Score", opportunity.score)}
      ${detailStat("Evidence", opportunity.evidenceScore)}
      ${detailStat("Demand", opportunity.customerDemand)}
      ${detailStat("Feasibility", opportunity.feasibility)}
    </div>
    <h3>Why this matters</h3>
    <p>${escapeHtml(opportunity.reason)}</p>
    <h3>Recommended next action</h3>
    <p>${escapeHtml(opportunity.nextAction)}</p>
    ${opportunity.researchSummary ? `<h3>AI research summary</h3><p>${escapeHtml(opportunity.researchSummary)}</p>` : ""}
    ${opportunity.researchFindings?.length ? `<h3>Collected findings</h3>${renderFindingCards(opportunity.researchFindings)}` : ""}
    ${opportunity.structureSummary ? `<h3>Structure summary</h3><p>${escapeHtml(opportunity.structureSummary)}</p>` : ""}
    ${opportunity.structureData ? renderStructureSummary(opportunity.structureData) : ""}
    ${opportunity.productUseSummary ? `<h3>GeneCopoeia product-use publications</h3><p>${escapeHtml(opportunity.productUseSummary)}</p>` : ""}
    ${opportunity.productUsePublications?.length ? renderPublicationCards(opportunity.productUsePublications, { removable: true }) : ""}
    ${opportunity.evidenceDetails ? `<h3>Added evidence details</h3><p>${escapeHtml(opportunity.evidenceDetails)}</p>` : ""}
    ${opportunity.sourceUrls?.length ? `<h3>Added source URLs</h3>${renderExternalUrls(opportunity.sourceUrls)}` : ""}
    <div class="action-row">
      <button class="primary-button" data-opportunity-id="${opportunity.id}" data-request-gene="${opportunity.gene}" data-request-disease="${disease?.name || opportunity.diseaseName || ""}" data-request-product="${opportunity.productType}" type="button">Add to development queue</button>
      <button class="secondary-button" data-assistant-query="Summarize evidence and products for ${opportunity.gene}" type="button">Ask assistant</button>
    </div>
  `;
  wireDetailActions();
}

function renderEvidenceCard(item) {
  const disease = getDisease(item.disease);
  return `
    <article class="evidence-card">
      <div>
        <strong>${escapeHtml(item.gene)} -> ${escapeHtml(disease?.name || item.disease)}</strong>
        <span>${escapeHtml(item.direction)}</span>
      </div>
      <span class="score-badge">${item.score}</span>
      <p>${escapeHtml(item.notes)}</p>
      <div class="chip-row">${item.evidenceTypes.map((type) => `<span class="chip">${escapeHtml(type)}</span>`).join("")}</div>
      ${renderSourceLinks(item.sources)}
    </article>
  `;
}

function renderDiseaseAssociationSummary(gene, evidence) {
  if (!evidence.length) {
    return `<p class="association-summary">No disease associations are saved yet for ${escapeHtml(gene.symbol)}. Use Add gene of interest or Collect evidence to create a disease-gene evidence record.</p>`;
  }

  const sortedEvidence = [...evidence].sort((a, b) => b.score - a.score);
  const topEvidence = sortedEvidence[0];
  const topDisease = getDisease(topEvidence.disease);
  const diseaseNames = sortedEvidence
    .slice(0, 3)
    .map((item) => getDisease(item.disease)?.name || item.disease)
    .join(", ");
  const evidenceTypes = unique(sortedEvidence.flatMap((item) => item.evidenceTypes || [])).slice(0, 5);
  const customCount = sortedEvidence.filter((item) => item.custom).length;

  return `
    <p class="association-summary">
      ${escapeHtml(gene.symbol)} has ${evidence.length} saved disease association${evidence.length === 1 ? "" : "s"} in this portal.
      The strongest current association is ${escapeHtml(topDisease?.name || topEvidence.disease)} with evidence score ${topEvidence.score}.
      Top disease context${sortedEvidence.length === 1 ? "" : "s"}: ${escapeHtml(diseaseNames)}.
      Evidence includes ${escapeHtml(evidenceTypes.join(", ") || "customer/request evidence")}${customCount ? `, including ${customCount} locally added record${customCount === 1 ? "" : "s"}` : ""}.
    </p>
  `;
}

function renderProductMini(product) {
  return `
    <div class="product-mini">
      <div>
        <strong>${escapeHtml(product.name)}</strong>
        <span>${escapeHtml(product.catalog)} | ${escapeHtml(product.type)}</span>
      </div>
      <span class="availability ${classify(product.availability)}">${escapeHtml(product.availability)}</span>
    </div>
  `;
}

function renderGeneCopoeiaExternalCatalogPanel(symbol) {
  const externalCatalog = geneCopoeiaExternalHitForGene(symbol);
  const summary = externalCatalog
    ? "Treat Gene-tab hits as external catalog availability until exact product IDs are curated into the local database."
    : "Open the Gene tab first when checking a gene symbol. The Products tab is best for a known Product ID or catalog number.";
  return `
    <div class="product-mini">
      <div>
        <strong>${externalCatalog ? "GeneCopoeia search results" : "GeneCopoeia search tabs"}</strong>
        <span>${escapeHtml(externalCatalog?.note || "GeneCopoeia gene-symbol lookup")}</span>
      </div>
      <span class="availability genecopoeia-catalog">${externalCatalog ? "External hit" : "Review Gene tab"}</span>
    </div>
    ${externalCatalog ? renderGeneCopoeiaTabLinks(externalCatalog) : renderCatalogLinks(geneCopoeiaExternalSearchLinks(symbol))}
    <p class="muted">${escapeHtml(summary)}</p>
    ${externalCatalog ? renderGeneCopoeiaResultData(externalCatalog) : ""}
  `;
}

function renderSourceLinks(sourceIds) {
  return `
    <div class="source-row">
      ${sourceIds
        .map((sourceId) => portalData.sources.find((source) => source.id === sourceId))
        .filter(Boolean)
        .map((source) => `<a href="${source.url}" target="_blank" rel="noreferrer">${escapeHtml(source.name)}</a>`)
        .join("")}
    </div>
  `;
}

function renderExternalUrls(urls) {
  return `
    <div class="source-row">
      ${urls
        .map((url, index) => `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(externalUrlLabel(url, index))}</a>`)
        .join("")}
    </div>
  `;
}

function renderCatalogLinks(links) {
  return `
    <div class="source-row">
      ${links
        .map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`)
        .join("")}
    </div>
  `;
}

function renderGeneCopoeiaTabLinks(externalCatalog) {
  const hasCapturedData = Boolean(externalCatalog.productFamilies?.length);
  const capturedAnchor = geneCopoeiaResultAnchor(externalCatalog.symbol);
  return `
    <div class="external-tab-links">
      ${geneCopoeiaExternalSearchLinks(externalCatalog.symbol, externalCatalog)
        .filter((link) => link.tab)
        .map(
          (link) => `
            <a class="external-tab-link" href="${escapeHtml(hasCapturedData ? capturedAnchor : link.url)}"${
              hasCapturedData ? "" : ` target="_blank" rel="noreferrer"`
            }>
              <strong>${escapeHtml(link.label)}</strong>
              <span>${escapeHtml(hasCapturedData ? "Open captured result data in this portal" : link.hint)}</span>
            </a>`
        )
        .join("")}
    </div>
  `;
}

function renderGeneCopoeiaInlineTabLinks(externalCatalog) {
  return geneCopoeiaExternalSearchLinks(externalCatalog.symbol, externalCatalog)
    .filter((link) => link.tab)
    .map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`)
    .join(", ");
}

function renderGeneCopoeiaResultData(externalCatalog) {
  const families = externalCatalog.productFamilies || [];
  if (!families.length) {
    return `<p class="muted">No local result rows have been curated for this GeneCopoeia tab yet.</p>`;
  }
  return `
    <div class="external-result-data scrollable-result-panel" id="${escapeHtml(geneCopoeiaResultAnchor(externalCatalog.symbol).slice(1))}">
      <strong>Captured result data</strong>
      <p>${escapeHtml(externalCatalog.resultNote || "Source-backed product-family hits are stored here when GeneCopoeia's dynamic tab does not hydrate from a direct link.")}</p>
      ${
        families.length
          ? `<div class="external-result-grid">
              ${families
                .map(
                  (item) => `
                    <a class="external-result-card" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">
                      <strong>${escapeHtml(item.label)}</strong>
                      <span>${escapeHtml(item.evidence)}</span>
                      <small>${escapeHtml(item.source)}</small>
                    </a>`
                )
                .join("")}
            </div>`
          : ""
      }
    </div>
  `;
}

function geneCopoeiaResultAnchor(symbol) {
  return `#genecopoeia-result-data-${slug(symbol)}`;
}

function detailStat(label, value) {
  return `<div class="detail-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong></div>`;
}

function renderOpportunities() {
  const opportunities = buildOpportunities().slice(0, 8);
  els.opportunityBoard.innerHTML = opportunities
    .map((opportunity) => {
      const disease = getDisease(opportunity.diseaseId);
      return `
        <button class="opportunity-card" type="button" data-id="${opportunity.id}">
          <span class="score-ring" style="--score:${opportunity.score}">${opportunity.score}</span>
          <strong>${escapeHtml(opportunity.gene)} ${escapeHtml(opportunity.productType)}</strong>
          <span>${escapeHtml(disease?.name || opportunity.diseaseName || opportunity.diseaseId)}</span>
          <small>${escapeHtml(opportunity.stage)} | ${escapeHtml(opportunity.reason)}</small>
        </button>
      `;
    })
    .join("");
  els.opportunityBoard.querySelectorAll(".opportunity-card").forEach((card) => {
    card.addEventListener("click", () => selectItem("opportunity", card.dataset.id));
  });
}

function renderProductTable() {
  const allRecords = productRecordsForTable({ paginate: false });
  const page = productTablePagination(allRecords.length);
  const records = allRecords.slice(page.start, page.end);
  const pageSummary = allRecords.length
    ? `Page ${state.productTablePage} of ${page.totalPages} | ${page.start + 1}-${page.end} of ${allRecords.length} records`
    : "0 records";
  els.productPageInfo.textContent = pageSummary;
  els.productPrevPage.disabled = state.productTablePage <= 1 || !allRecords.length;
  els.productNextPage.disabled = state.productTablePage >= page.totalPages || !allRecords.length;

  if (!records.length) {
    els.productTable.innerHTML = `<div class="empty-state">No product or catalog records match the current filters.</div>`;
    return;
  }

  els.productTable.innerHTML = `
    <table>
      <thead>
        <tr>
          ${[
            ["catalog", "Cat. / Page ID"],
            ["name", "Record"],
            ["gene", "Gene / scope"],
            ["type", "Type"],
            ["species", "Species"],
            ["vector", "Context"],
            ["availability", "Availability"]
          ]
            .map(([key, label]) => `<th><button data-sort="${key}" type="button">${label}</button></th>`)
            .join("")}
          <th>Links</th>
        </tr>
      </thead>
      <tbody>
        ${records
          .map(
            (record) => `
              <tr data-record-kind="${record.recordKind}" data-record-id="${record.rowId}" data-record-gene="${escapeHtml(record.gene || "")}">
                <td><a class="catalog-link" href="${escapeHtml(record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.catalog)}</a></td>
                <td>
                  <a class="catalog-link strong-link" href="${escapeHtml(record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.name)}</a>
                  <span class="record-kind">${escapeHtml(record.recordLabel)}</span>
                </td>
                <td>${renderGeneScopeCell(record)}</td>
                <td>${escapeHtml(record.type)}</td>
                <td>${escapeHtml(record.species)}</td>
                <td>${escapeHtml(record.vector)}</td>
                <td><span class="availability ${classify(record.availability)}">${escapeHtml(record.availability)}</span></td>
                <td>
                  ${renderRecordLinkCell(record)}
                </td>
              </tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;

  els.productTable.querySelectorAll("th button").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.sort;
      state.sort.direction = state.sort.key === key && state.sort.direction === "asc" ? "desc" : "asc";
      state.sort.key = key;
      resetProductTablePage();
      renderProductTable();
    });
  });
  els.productTable.querySelectorAll("tr[data-record-id]").forEach((row) => {
    row.addEventListener("click", () => {
      if (row.dataset.recordKind === "catalogPage") {
        selectItem("catalogPage", row.dataset.recordId);
      } else if (row.dataset.recordKind === "externalGeneSearch") {
        selectItem("gene", row.dataset.recordGene);
      } else {
        selectItem("product", row.dataset.recordId);
      }
    });
  });
  els.productTable.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", (event) => event.stopPropagation());
  });
}

function productRecordsForTable({ paginate = true } = {}) {
  const records = [
    ...(state.productRecordSource === "all" || state.productRecordSource === "products" ? portalData.products.map(productRecordFromProduct) : []),
    ...(state.productRecordSource === "all" || state.productRecordSource === "catalogPages" ? catalogPages().map(productRecordFromCatalogPage) : []),
    ...(state.productRecordSource === "all" || state.productRecordSource === "externalGeneSearch"
      ? externalGeneCopoeiaRecords().map(productRecordFromExternalGeneCopoeia)
      : [])
  ]
    .filter(productRecordPassesFilters)
    .sort((a, b) => {
      const left = String(a[state.sort.key] || "");
      const right = String(b[state.sort.key] || "");
      return state.sort.direction === "asc" ? left.localeCompare(right) : right.localeCompare(left);
    });

  if (!paginate) return records;
  const page = productTablePagination(records.length);
  return records.slice(page.start, page.end);
}

function productRecordFromProduct(product) {
  const geneTerms = geneSearchTermsForTarget(product);
  const aliases = geneTerms.slice(1);
  return {
    ...product,
    rowId: product.productId,
    recordKind: "product",
    recordLabel: "Seed product",
    url: getGeneCopoeiaCatalogUrl(product),
    geneSearchUrl: getGeneCopoeiaGeneSearchUrl(product),
    geneSearchLabel: `Search ${product.gene}`,
    geneSearchLinks: getGeneCopoeiaGeneSearchLinks(product),
    geneAliases: aliases.join(", "),
    matchText: normalize([
      product.catalog,
      product.productId,
      product.name,
      product.gene,
      geneTerms.join(" "),
      product.type,
      product.species,
      product.vector,
      product.delivery,
      product.assay,
      product.availability,
      product.docs.join(" ")
    ].join(" ")),
    rawProduct: product
  };
}

function productRecordFromCatalogPage(page) {
  const type = catalogPageType(page);
  return {
    catalog: page.catalog,
    rowId: page.pageId,
    name: page.name,
    gene: page.name === "Search by Gene" ? "Gene search" : "Catalog page",
    type,
    species: "All",
    vector: catalogPageContext(page),
    availability: "GeneCopoeia catalog",
    recordKind: "catalogPage",
    recordLabel: "Catalog page",
    url: page.url,
    geneSearchUrl: getGeneCopoeiaGeneSearchUrl(),
    geneSearchLabel: "Gene search",
    geneSearchLinks: [{ label: "Gene search", term: "", url: getGeneCopoeiaGeneSearchUrl() }],
    docs: page.docs,
    sourceIds: page.sourceIds,
    matchText: normalize([page.catalog, page.name, page.url, type, "genecopoeia catalog page gene search"].join(" ")),
    rawPage: page
  };
}

function productRecordFromExternalGeneCopoeia(record) {
  return {
    catalog: `GC-GENE-${record.symbol}`,
    rowId: `external-gene-${record.symbol}`,
    name: `${record.symbol} GeneCopoeia Gene-tab entries`,
    gene: record.symbol,
    type: "GeneCopoeia gene-search result",
    species: "Human",
    vector: geneCopoeiaCountLabel(record),
    availability: "GeneCopoeia catalog",
    recordKind: "externalGeneSearch",
    recordLabel: "External Gene tab",
    url: record.geneUrl,
    geneSearchUrl: record.geneUrl,
    geneSearchLabel: "Gene tab",
    geneSearchLinks: geneCopoeiaExternalSearchLinks(record.symbol, record),
    docs: [
      record.note || "Manual GeneCopoeia search review",
      ...(record.productFamilies || []).map((family) => `${family.label}: ${family.source}`)
    ],
    sourceIds: ["catalog"],
    matchText: normalize([
      record.symbol,
      record.note,
      ...(record.productFamilies || []).flatMap((family) => [family.label, family.evidence, family.source, family.url]),
      record.geneUrl,
      record.webUrl,
      "genecopoeia gene search gene tab web tab external catalog product entries",
      geneCopoeiaCountLabel(record)
    ].join(" ")),
    rawExternal: record
  };
}

function productRecordPassesFilters(record) {
  if (!matchesQuery(record.matchText, normalize(state.query))) return false;
  if (record.recordKind === "product") return productPassesFilters(record.rawProduct);
  if (record.recordKind === "externalGeneSearch") return externalGeneCopoeiaRecordPassesFilters(record);
  return catalogPagePassesFilters(record.rawPage);
}

function externalGeneCopoeiaRecordPassesFilters(record) {
  const diseases = evidenceForGene(record.gene).map((item) => getDisease(item.disease)).filter(Boolean);
  return (
    (state.area === "all" || diseases.some((disease) => disease.area === state.area) || getGene(record.gene)?.custom) &&
    (state.productType === "all" || record.type === state.productType || normalize(record.type).includes(normalize(state.productType))) &&
    (state.species === "all" || record.species === state.species) &&
    (state.availability === "all" || state.availability === "GeneCopoeia catalog") &&
    maxEvidenceForGene(record.gene) >= state.evidenceMin
  );
}

function renderGeneScopeCell(record) {
  if (record.recordKind === "product" || record.recordKind === "externalGeneSearch") {
    return `
      <a class="catalog-link" href="${escapeHtml(record.geneSearchUrl)}" target="_blank" rel="noreferrer">${escapeHtml(record.gene)}</a>
      ${record.geneAliases ? `<span class="record-kind">Aliases: ${escapeHtml(record.geneAliases)}</span>` : ""}
    `;
  }
  return `<span>${escapeHtml(record.gene)}</span>`;
}

function renderRecordLinkCell(record) {
  const links =
    record.recordKind === "product"
      ? [{ label: "Catalog", url: record.url }, ...record.geneSearchLinks.map((link) => ({ label: link.term, url: link.url }))]
      : record.recordKind === "externalGeneSearch"
        ? record.geneSearchLinks
        : [{ label: "Catalog", url: record.url }, { label: record.geneSearchLabel, url: record.geneSearchUrl }];

  return `
    <div class="table-link-row">
      ${links.map((link) => `<a class="catalog-link" href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`).join("")}
    </div>
  `;
}

function productTablePagination(totalRecords) {
  if (!totalRecords) return { start: 0, end: 0, totalPages: 1 };
  const pageSize = state.productTablePageSize === "all" ? totalRecords : state.productTablePageSize;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  state.productTablePage = Math.min(Math.max(1, state.productTablePage), totalPages);
  const start = (state.productTablePage - 1) * pageSize;
  return { start, end: Math.min(start + pageSize, totalRecords), totalPages };
}

function resetProductTablePage() {
  state.productTablePage = 1;
}

function exportProductRecord(record) {
  return {
    catalog: record.catalog,
    recordName: record.name,
    recordKind: record.recordLabel,
    geneOrScope: record.gene,
    geneAliases: record.geneAliases || "",
    type: record.type,
    species: record.species,
    context: record.vector,
    availability: record.availability,
    catalogUrl: record.url,
    geneSearchUrl: record.geneSearchUrl,
    symbolAliasSearchUrls: record.geneSearchLinks?.map((link) => `${link.term || link.label}: ${link.url}`).join(" | ") || ""
  };
}

function buildOpportunities() {
  const evidenceOpportunities = portalData.evidence.flatMap((evidence) => {
    const existingTypes = unique(productsForGene(evidence.gene).map((product) => product.type));
    const gaps = portalData.productTypesToDevelop.filter((type) => !existingTypes.includes(type));
    const gene = getGene(evidence.gene);
    return gaps.slice(0, 3).map((productType) => {
      const feasibility = feasibilityFor(gene, productType);
      const gapScore = productType === "Drug-target ORF clone" ? 96 : 82;
      const score = Math.round(
        evidence.score * 0.36 +
          evidence.customerDemand * 0.24 +
          evidence.publicationTrend * 0.16 +
          gapScore * 0.14 +
          feasibility * 0.1
      );
      return {
        id: `${evidence.gene}-${evidence.disease}-${slug(productType)}`,
        gene: evidence.gene,
        diseaseId: evidence.disease,
        productType,
        species: "Human",
        score,
        evidenceScore: evidence.score,
        customerDemand: evidence.customerDemand,
        publicationTrend: evidence.publicationTrend,
        feasibility,
        stage: score >= 88 ? "Prioritize" : score >= 80 ? "Evaluate" : "Watch",
        reason: `${productType} coverage is missing while evidence and demand are strong.`,
        nextAction:
          productType === "Drug-target ORF clone"
            ? "Review ORF sequence, vector options, synthesis feasibility, and add clone to the drug-target development queue."
            : "Validate market need, check technical feasibility, and package with related products."
      };
    });
  });

  const requestOpportunities = state.requests.map((request) => ({
    id: `request-${request.id}`,
    gene: request.gene,
    diseaseId: slug(request.disease),
    diseaseName: request.disease,
    productType: request.productType,
    species: "Human",
    score: request.aiResearch?.opportunityScore || 86,
    evidenceScore: request.aiResearch?.evidenceScore || 75,
    customerDemand: 95,
    publicationTrend: request.aiResearch?.publicationTrend || 70,
    feasibility: request.aiResearch?.feasibility || 72,
    stage: request.aiResearch?.stage || "Requested",
    reason: `Added as a gene of interest from intake: ${request.disease}.`,
    nextAction: request.notes || "Triage customer need, map public evidence, and check product feasibility.",
    evidenceDetails: request.evidenceDetails,
    sourceUrls: request.sourceUrls,
    researchSummary: request.aiResearch?.summary,
    researchFindings: request.aiResearch?.findings,
    structureSummary: request.structureResearch?.summary,
    structureData: request.structureResearch,
    productUseSummary: request.productUseResearch?.summary,
    productUsePublications: request.productUseResearch?.publications
  }));

  return dedupeOpportunities([...requestOpportunities, ...evidenceOpportunities]).sort((a, b) => b.score - a.score);
}

function dedupeOpportunities(opportunities) {
  const byKey = new Map();
  opportunities.forEach((opportunity) => {
    const key = `${opportunity.gene}|${opportunity.diseaseId}|${opportunity.productType}`;
    const existing = byKey.get(key);
    if (!existing || opportunity.stage === "Requested" || opportunity.score > existing.score) {
      byKey.set(key, opportunity);
    }
  });
  return [...byKey.values()];
}

function productGapsForGene(symbol) {
  const existingTypes = unique(productsForGene(symbol).map((product) => product.type));
  return portalData.productTypesToDevelop.filter((type) => !existingTypes.includes(type));
}

function feasibilityFor(gene, productType) {
  if (!gene) return 65;
  const longGenes = ["BRCA1", "LRRK2", "CFTR"];
  const baseline = longGenes.includes(gene.symbol) ? 62 : 82;
  const modifier = productType === "Stable cell model" ? -12 : productType === "Drug-target ORF clone" ? 4 : 0;
  return Math.max(45, Math.min(95, baseline + modifier));
}

function isBroadProductType(productType) {
  return normalize(productType) === "all";
}

function productTypeSearchTerm(productType) {
  return isBroadProductType(productType) ? "" : productType;
}

function renderAssistantAnswer() {
  const query = els.assistantInput.value || "";
  const { gene, disease, diseaseName } = resolveAssistantContext(query);
  const evidence = portalData.evidence.find((item) => item.gene === gene.symbol && item.disease === disease?.id);
  const products = productsForGene(gene.symbol);
  const externalCatalog = geneCopoeiaExternalHitForGene(gene.symbol);
  const opportunities = buildOpportunities().filter((item) => item.gene === gene.symbol).slice(0, 3);
  const savedRequests = requestsForGene(gene.symbol).filter(
    (request) => !disease || normalize(request.disease) === normalize(disease.name) || normalize(request.disease) === normalize(disease.id)
  );
  const requestSources = unique(savedRequests.flatMap((request) => request.sourceUrls || []));
  const researchFindings = savedRequests.flatMap((request) => request.aiResearch?.findings || []);
  const productUsePublications = savedRequests.flatMap((request) => request.productUseResearch?.publications || []);
  const structureRecords = savedRequests.map((request) => request.structureResearch).filter(Boolean);
  const requestedProducts = savedRequests.map((request) => request.productType).filter(Boolean);
  const agent =
    state.assistantAgentResult?.gene === gene.symbol &&
    normalize(state.assistantAgentResult.question || "") === normalize(query)
      ? state.assistantAgentResult
      : null;

  els.assistantAnswer.innerHTML = `
    <strong>${escapeHtml(gene.symbol)} in ${escapeHtml(diseaseName || disease?.name || "live question context")}</strong>
    ${agent ? renderAssistantAgentBrief(agent) : ""}
    <p>${escapeHtml(gene.summary)}</p>
    <p>${
      evidence
        ? `Evidence score ${evidence.score}: ${escapeHtml(evidence.notes)}`
        : "No direct evidence record is seeded yet; add the disease-gene link during data curation."
    }</p>
    <h3>Available GeneCopoeia products</h3>
    ${
      products.length
        ? products
            .map(
              (product) =>
                `<p>${escapeHtml(product.catalog)}: ${escapeHtml(product.name)} (${escapeHtml(product.availability)}). Datasheets/docs: ${escapeHtml(
                  product.docs.join(", ")
                )}. <a href="${escapeHtml(getGeneCopoeiaCatalogUrl(product))}" target="_blank" rel="noreferrer">GeneCopoeia catalog</a></p>`
            )
            .join("")
        : `<p>No local mapped product is currently saved for this gene. ${
            externalCatalog
              ? `${renderGeneCopoeiaInlineTabLinks(externalCatalog)}; review the GeneCopoeia Gene tab before calling this a product gap.`
              : `Requested product types: ${requestedProducts.length ? escapeHtml(unique(requestedProducts).join(", ")) : "none yet"}.`
          }</p>`
    }
    ${
      savedRequests.length
        ? `<h3>Saved gene-of-interest records</h3>${savedRequests
            .map(
              (request) =>
                `<p>${escapeHtml(request.gene)} / ${escapeHtml(request.disease)} / ${escapeHtml(request.productType)}: ${escapeHtml(
                  request.evidenceDetails || request.notes || request.aiResearch?.summary || "Saved for product-development review."
                )}</p>`
            )
            .join("")}`
        : ""
    }
    ${researchFindings.length ? `<h3>Public evidence findings</h3>${renderFindingCards(researchFindings)}` : ""}
    ${structureRecords.length ? `<h3>UniProt + AlphaFold structure records</h3>${structureRecords.map(renderStructureSummary).join("")}` : ""}
    ${productUsePublications.length ? `<h3>GeneCopoeia product-use publications</h3>${renderPublicationCards(productUsePublications, { removable: true })}` : ""}
    ${agent ? renderAssistantAgentResult(agent) : ""}
    <h3>Recommended development moves</h3>
    ${
      opportunities.length
        ? opportunities.map((item) => `<p>${escapeHtml(item.productType)}: score ${item.score}. ${escapeHtml(item.nextAction)}</p>`).join("")
        : "<p>Coverage is broad for this seeded gene; monitor customer requests and literature trend.</p>"
    }
    <h3>Sources used</h3>
    ${renderSourceLinks(unique([...(evidence?.sources || []), "catalog"]))}
    ${requestSources.length ? renderExternalUrls(requestSources) : ""}
  `;
}

async function runAssistantAgentSearch() {
  const query = els.assistantInput.value || "";
  const context = resolveAssistantContext(query);
  const { gene, diseaseName, productType, contextSource, questionIntent } = context;
  const liveDiseaseQuery = diseaseName || context.searchText || "disease association";

  els.runAgentSearch.disabled = true;
  els.assistantAgentStatus.textContent = `AI agent searching the customer question for ${gene.symbol}${liveDiseaseQuery ? ` / ${liveDiseaseQuery}` : ""}...`;

  try {
    const local = collectAssistantLocalContext(gene.symbol, liveDiseaseQuery);
    const [research, structure, productUse] = await Promise.all([
      runResearchEngine(gene.symbol, liveDiseaseQuery, productType),
      runStructureEngine(gene.symbol),
      runProductUsePublicationSearch({ gene: gene.symbol, disease: liveDiseaseQuery, productType }).catch(() => null)
    ]);

    state.structureCache[gene.symbol] = structure;
    saveStructureCache();
    const questionAnswer = synthesizeQuestionAnswer({ query, context, local, research, structure, productUse });
    state.assistantAgentResult = {
      gene: gene.symbol,
      disease: liveDiseaseQuery,
      question: query,
      productType,
      questionIntent,
      contextSource,
      searchedAt: new Date().toISOString(),
      local,
      research,
      structure,
      productUse,
      questionAnswer,
      summary: synthesizeAssistantAgentSummary({ gene, diseaseName: liveDiseaseQuery, local, research, structure, productUse, productType, contextSource, questionAnswer })
    };
    els.assistantAgentStatus.textContent = `AI agent search complete for ${gene.symbol}. Results were built from the typed customer question plus local records and live public-source adapters.`;
    renderAssistantAnswer();
  } catch (error) {
    const local = collectAssistantLocalContext(gene.symbol, liveDiseaseQuery);
    const questionAnswer = synthesizeQuestionAnswer({
      query,
      context,
      local,
      research: null,
      structure: state.structureCache[gene.symbol] || null,
      productUse: null
    });
    state.assistantAgentResult = {
      gene: gene.symbol,
      disease: liveDiseaseQuery,
      question: query,
      productType,
      questionIntent,
      contextSource,
      searchedAt: new Date().toISOString(),
      local,
      research: null,
      structure: state.structureCache[gene.symbol] || null,
      productUse: null,
      questionAnswer,
      summary: synthesizeAssistantAgentSummary({
        gene,
        diseaseName: liveDiseaseQuery,
        local,
        research: null,
        structure: state.structureCache[gene.symbol] || null,
        productUse: null,
        productType,
        contextSource,
        questionAnswer
      }),
      warning: `Live retrieval was incomplete: ${error.message}`
    };
    els.assistantAgentStatus.textContent = `AI agent search used local records because live retrieval was incomplete.`;
    renderAssistantAnswer();
  } finally {
    els.runAgentSearch.disabled = false;
  }
}

function resolveAssistantContext(query) {
  const normalized = normalize(query);
  const parsedGeneSymbol = extractAssistantGeneSymbol(query);
  const parsedGene = parsedGeneSymbol ? getGeneBySymbolOrAlias(parsedGeneSymbol) || buildTransientAssistantGene(parsedGeneSymbol, query) : null;
  const requestedGenes = unique(state.requests.map((request) => request.gene));
  const gene =
    parsedGene ||
    portalData.genes.find((candidate) => normalized.includes(normalize(candidate.symbol))) ||
    portalData.genes.find((candidate) => candidate.aliases?.some((alias) => normalized.includes(normalize(alias)))) ||
    portalData.genes.find((candidate) => requestedGenes.includes(candidate.symbol)) ||
    portalData.genes[0];
  const disease =
    findAssistantDiseaseInQuestion(query) ||
    state.requests
      .filter((request) => request.gene === gene.symbol)
      .map((request) => findDiseaseByName(request.disease))
      .find(Boolean) ||
    (!parsedGeneSymbol ? evidenceForGene(gene.symbol).map((item) => getDisease(item.disease)).filter(Boolean)[0] : null);
  const questionIntent = classifyAssistantQuestion(query);
  const productType = extractAssistantProductType(query, questionIntent);
  const diseaseName = disease?.name || extractAssistantDiseasePhrase(query, gene.symbol, productType);
  const searchText = buildAssistantSearchText(query, gene.symbol, diseaseName, productType, questionIntent);
  return {
    gene,
    disease,
    diseaseName,
    productType,
    questionIntent,
    searchText,
    contextSource: parsedGeneSymbol ? "Customer question" : "Local fallback"
  };
}

function classifyAssistantQuestion(query) {
  const normalized = normalize(query);
  if (/\b(bind|binding|interact|interaction|mechanism|recognize|recognition|ligand|receptor)\b/.test(normalized)) return "mechanism";
  if (/\b(available|availability|catalog|product|clone|antibody|protein|primer|qpcr|orf|aav|lentivirus)\b/.test(normalized)) return "product";
  if (/\b(disease|cancer|arthritis|autoimmune|association|evidence|pubmed|clinvar)\b/.test(normalized)) return "evidence";
  return "general";
}

function extractAssistantGeneSymbol(query) {
  const normalized = normalize(query);
  const knownGene = portalData.genes.find((candidate) =>
    normalizedContainsTerm(normalized, candidate.symbol) ||
    candidate.aliases?.some((alias) => normalizedContainsTerm(normalized, alias))
  );
  if (knownGene) return knownGene.symbol;

  const directMatch = String(query || "").match(/\b(?:gene|target|symbol)\s*(?:is|=|:)?\s*([A-Za-z][A-Za-z0-9-]{1,11})\b/i);
  if (directMatch && isLikelyGeneSymbol(directMatch[1])) return directMatch[1].toUpperCase();

  const tokens = String(query || "").match(/\b[A-Za-z][A-Za-z0-9-]{1,11}\b/g) || [];
  const candidate = tokens.find(isLikelyGeneSymbol);
  return candidate ? candidate.toUpperCase() : "";
}

function isLikelyGeneSymbol(token) {
  const value = String(token || "").trim();
  const upper = value.toUpperCase();
  if (!value || assistantGeneStopWords().has(upper)) return false;
  if (/\d/.test(upper) && /^[A-Z0-9-]{2,12}$/.test(upper)) return true;
  return value === upper && /^[A-Z][A-Z0-9-]{1,7}$/.test(upper);
}

function assistantGeneStopWords() {
  return new Set([
    "AAV",
    "AI",
    "ALL",
    "AND",
    "API",
    "CAS9",
    "CDNA",
    "CRISPR",
    "DNA",
    "GENE",
    "GENECOP",
    "GENECOPoeia".toUpperCase(),
    "HGNC",
    "NCBI",
    "ORF",
    "PCR",
    "QPCR",
    "RNA",
    "RNAI",
    "SHRNA",
    "TALEN",
    "TALE",
    "THE",
    "WEB"
  ]);
}

function buildTransientAssistantGene(symbol, query) {
  return normalizeGeneRecord({
    symbol,
    name: `${symbol} live-search target`,
    summary: `${symbol} was parsed from the customer question for live evidence search. It is not yet saved in the local gene database.`,
    aliases: [],
    pathways: extractAssistantPathwayHints(query),
    species: ["Human"],
    identifiers: { hgnc: "Live search", entrez: "Live search", ensembl: "Live search" }
  });
}

function extractAssistantPathwayHints(query) {
  const normalized = normalize(query);
  return ["immune", "oncology", "neuro", "inflammation", "membrane", "kinase"]
    .filter((hint) => normalized.includes(hint))
    .map((hint) => `${hint} context`);
}

function findAssistantDiseaseInQuestion(query) {
  const normalized = normalize(query);
  return portalData.diseases.find((candidate) =>
    [candidate.name, ...candidate.synonyms].some((term) => normalizedContainsTerm(normalized, term))
  );
}

function extractAssistantDiseasePhrase(query, geneSymbol, productType = "") {
  const knownDisease = findAssistantDiseaseInQuestion(query);
  if (knownDisease) return knownDisease.name;

  const raw = String(query || "");
  const commaPart = raw
    .split(/[;,]/)
    .map((part) => cleanAssistantDiseasePhrase(part, geneSymbol, productType))
    .find((part) => looksLikeDiseasePhrase(part));
  if (commaPart) return commaPart;

  const diseasePattern = raw.match(
    /\b(?:in|for|with|about|related to|associated with)\s+([A-Za-z][A-Za-z0-9 /-]{2,90}?(?:disease|cancer|arthritis|fibrosis|melanoma|autoimmune|inflammation|syndrome|disorder|tumor|tumour|infection|immunity|neurodegeneration))/i
  );
  if (diseasePattern) {
    const phrase = cleanAssistantDiseasePhrase(diseasePattern[1], geneSymbol, productType);
    if (phrase) return phrase;
  }

  const cleaned = cleanAssistantDiseasePhrase(raw, geneSymbol, productType);
  return looksLikeDiseasePhrase(cleaned) ? cleaned : "";
}

function cleanAssistantDiseasePhrase(value, geneSymbol, productType = "") {
  let text = String(value || "")
    .replace(/[?!:;.]/g, " ")
    .replace(new RegExp(`\\b${escapeRegExp(geneSymbol)}\\b`, "gi"), " ");
  if (productType) text = text.replace(new RegExp(escapeRegExp(productType), "gi"), " ");
  return text
    .replace(/\b(what|which|could|should|please|search|find|show|list|available|availability|customer|asks|asked|question|typed|instant|product|products|catalog|gene|target|for|in|with|about|and|or|the|a|an|is|are|has|have|does|do|next|develop|development|genecopoeia|ai|agent)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeDiseasePhrase(value) {
  const text = normalize(value);
  if (!text || text.length < 4) return false;
  return /\b(disease|cancer|arthritis|fibrosis|melanoma|autoimmune|inflammation|syndrome|disorder|tumor|tumour|infection|immunity|neurodegeneration)\b/.test(text);
}

function extractAssistantProductType(query, questionIntent = "") {
  const normalized = normalize(query);
  if (questionIntent === "mechanism" && /\b(antibody|igg|fc)\b/.test(normalized)) return "";
  const productTypes = unique([
    ...portalData.products.map((product) => product.type),
    ...(portalData.productTypesToDevelop || []),
    ...Array.from(els.requestProductType?.options || []).map((option) => option.value)
  ]);
  return (
    productTypes.find((type) => {
      const typeText = normalize(type);
      return typeText && normalized.includes(typeText);
    }) || ""
  );
}

function buildAssistantSearchText(query, geneSymbol, diseaseName, productType = "", questionIntent = "") {
  const normalized = normalize(query);
  if (questionIntent === "mechanism") {
    if (/\b(antibody|igg|fc)\b/.test(normalized)) return "IgG Fc antibody binding";
    return "protein binding mechanism";
  }
  return (
    diseaseName ||
    cleanAssistantDiseasePhrase(query, geneSymbol, productType) ||
    productTypeSearchTerm(productType) ||
    "disease association"
  );
}

function normalizedContainsTerm(normalizedText, term) {
  const normalizedTerm = normalize(term);
  return Boolean(normalizedTerm) && ` ${normalizedText} `.includes(` ${normalizedTerm} `);
}

function escapeRegExp(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectAssistantLocalContext(geneSymbol, diseaseName) {
  const savedRequests = requestsForGene(geneSymbol);
  const products = productsForGene(geneSymbol);
  const externalCatalog = geneCopoeiaExternalHitForGene(geneSymbol);
  const evidence = evidenceForGene(geneSymbol);
  const opportunities = buildOpportunities().filter((item) => item.gene === geneSymbol).slice(0, 5);
  const customGene = getGene(geneSymbol)?.custom;
  return {
    savedRequests,
    products,
    externalCatalog,
    evidence,
    opportunities,
    sourceUrls: unique(savedRequests.flatMap((request) => request.sourceUrls || [])),
    requestedProductTypes: unique(savedRequests.map((request) => request.productType)),
    customGene,
    diseaseName
  };
}

function synthesizeQuestionAnswer({ query, context, local, research, structure, productUse }) {
  const normalized = normalize(query);
  const isAntibodyBindingQuestion =
    context.questionIntent === "mechanism" && /\b(antibody|igg|fc)\b/.test(normalized);

  if (context.gene.symbol === "FCGR2B" && isAntibodyBindingQuestion) {
    return buildFcgr2bAntibodyBindingAnswer({ query, context, research, structure, productUse });
  }

  if (context.questionIntent === "mechanism") {
    return {
      title: `Mechanism answer for ${context.gene.symbol}`,
      answer: `${context.gene.symbol} was treated as a mechanism question. The live search ran against ${context.searchText || "protein binding mechanism"} and should be reviewed with the source links below before converting into product claims.`,
      keyPoints: [
        "Use the live PubMed and NCBI Gene results to confirm the ligand, receptor domain, and cellular context.",
        "Use UniProt and AlphaFold results to confirm extracellular, transmembrane, and intracellular regions.",
        "Convert the mechanism into product requirements only after the binding format and assay system are clear."
      ],
      productImplications: mechanismProductImplications(context.gene.symbol, local, structure),
      sources: questionAnswerSources(context, research, structure, productUse)
    };
  }

  return {
    title: `Direct answer for ${context.gene.symbol}`,
    answer: `${context.gene.symbol} was parsed from the customer question. The assistant combined local catalog coverage with live public-source adapters; review the evidence cards and source links below for the current support.`,
    keyPoints: [
      local.products.length
        ? `${local.products.length} local product record(s) are mapped to ${context.gene.symbol}.`
        : "No local product record is mapped yet for this gene.",
      research ? `Live disease/evidence score: ${research.evidenceScore}.` : "No live evidence score was returned.",
      structure ? `Structure result: ${structure.membraneClass}.` : "No structure result was returned."
    ],
    productImplications: local.products.length
      ? local.products.slice(0, 3).map((product) => `${product.catalog}: ${product.name}`)
      : ["Treat this as a product-development triage candidate until catalog IDs and datasheets are curated."],
    sources: questionAnswerSources(context, research, structure, productUse)
  };
}

function buildFcgr2bAntibodyBindingAnswer({ context, research, structure, productUse }) {
  return {
    title: "How FCGR2B binds antibody",
    answer:
      "FCGR2B, also called CD32B, is an inhibitory low-affinity Fc gamma receptor. It does not bind the antigen-binding Fab arms of an antibody. It recognizes the Fc portion of IgG, especially when IgG is clustered as an immune complex or aggregated antibody. Multivalent IgG immune complexes increase avidity, bring FCGR2B molecules together on the cell surface, and allow the intracellular ITIM motif to dampen activating immune signals.",
    keyPoints: [
      "Ligand side: the Fc region of IgG is the relevant antibody portion, not the Fab antigen-binding region.",
      "Receptor side: binding is mediated by the extracellular Ig-like region of FCGR2B/CD32B.",
      "Binding format: FCGR2B is low affinity for single IgG, so immune-complex or aggregated IgG formats are usually more biologically meaningful.",
      "Signaling result: receptor clustering supports inhibitory ITIM signaling, which helps restrain B-cell activation, Fc-receptor activation, and antibody-production feedback."
    ],
    productImplications: [
      "An anti-FCGR2B antibody detects or blocks the receptor; it is different from IgG Fc acting as the ligand for FCGR2B.",
      "Binding-assay products should pair FCGR2B extracellular-domain protein or FCGR2B-expressing cells with IgG Fc or immune-complex ligand formats.",
      "Good catalog opportunities include FCGR2B ORF/lentiviral/AAV expression clones, extracellular-domain protein, receptor-detection antibodies, and Fc/immune-complex assay support reagents.",
      "For product claims, curate the IgG subclass, species, receptor isoform, and assay format because Fc gamma receptor binding is context dependent."
    ],
    sources: questionAnswerSources(context, research, structure, productUse, [
      { label: "NCBI Gene FCGR2B", url: "https://www.ncbi.nlm.nih.gov/gene/2213" },
      { label: "PubMed Fc gamma receptor binding", url: "https://pubmed.ncbi.nlm.nih.gov/?term=FCGR2B%20IgG%20Fc%20antibody%20binding" },
      { label: "GeneCopoeia FCGR2B gene search", url: getGeneCopoeiaGeneSearchUrl("FCGR2B") }
    ])
  };
}

function mechanismProductImplications(geneSymbol, local, structure) {
  const implications = [];
  if (structure?.extracellularDomains?.length || structure?.transmembraneDomains?.length) {
    implications.push("Map ligand-binding claims to the extracellular domain and expression-system feasibility to the transmembrane topology.");
  }
  if (local.products.length) {
    implications.push(...local.products.slice(0, 2).map((product) => `${product.catalog}: ${product.name}`));
  } else {
    implications.push(`Consider ${geneSymbol} expression clones, extracellular-domain protein, antibody/detection reagents, and assay-ready cell models.`);
  }
  return implications;
}

function questionAnswerSources(context, research, structure, productUse, extraSources = []) {
  const sourceObjects = [
    ...extraSources,
    ...(research?.links || []).map((link) => ({ label: link.label, url: link.url })),
    ...(research?.findings || []).map((finding) => ({ label: finding.source, url: finding.url })),
    ...(structure?.links || []).map((link) => ({ label: link.label, url: link.url })),
    ...(structure?.sourceUrls || []).map((url) => ({ label: externalUrlLabel(url, 0), url })),
    ...(productUse?.sourceUrls || []).map((url) => ({ label: externalUrlLabel(url, 0), url })),
    { label: "GeneCopoeia gene search", url: getGeneCopoeiaGeneSearchUrl(context.gene.symbol) }
  ];
  const seen = new Set();
  return sourceObjects.filter((source) => {
    if (!source.url || seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  }).slice(0, 10);
}

function renderQuestionAnswerCard(questionAnswer) {
  if (!questionAnswer) return "";
  return `
    <article class="agent-answer-card">
      <strong>${escapeHtml(questionAnswer.title)}</strong>
      <p>${escapeHtml(questionAnswer.answer)}</p>
      ${renderAnswerList("Key points", questionAnswer.keyPoints)}
      ${renderAnswerList("Product implications", questionAnswer.productImplications)}
      ${
        questionAnswer.sources?.length
          ? `<div class="source-row">${questionAnswer.sources
              .map((source) => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.label)}</a>`)
              .join("")}</div>`
          : ""
      }
    </article>
  `;
}

function renderAnswerList(title, items = []) {
  if (!items.length) return "";
  return `
    <div class="answer-list">
      <span>${escapeHtml(title)}</span>
      <ul>
        ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </div>
  `;
}

function synthesizeAssistantAgentSummary({ gene, diseaseName, local, research, structure, productUse, productType, contextSource, questionAnswer }) {
  const productText = local.products.length
    ? `${local.products.length} local GeneCopoeia product record(s) are available.`
    : local.externalCatalog
      ? `No local product record is mapped, but ${geneCopoeiaCountLabel(local.externalCatalog).toLowerCase()} in GeneCopoeia search.`
      : `No local catalog product is mapped; requested product types: ${local.requestedProductTypes.join(", ") || "none yet"}.`;
  const evidenceText = research
    ? `Live disease relevance score is ${research.evidenceScore} with ${research.findings.length} public finding(s).`
    : local.evidence.length
      ? `${local.evidence.length} local disease-evidence record(s) are available.`
      : `No live disease-evidence summary was returned.`;
  const structureText = structure
    ? `Structure: ${structure.membraneClass}, ${structure.transmembraneDomains.length} transmembrane region(s).`
    : `No structure result is available yet.`;
  const publicationText = productUse?.publications?.length
    ? `${productUse.publications.length} GeneCopoeia product-use publication candidate(s) were found.`
    : `No confirmed GeneCopoeia product-use publication candidates were found in this run.`;
  const productTypeText = productType ? ` Product type focus: ${productType}.` : "";
  const sourceText = contextSource ? ` Search context: ${contextSource}.` : "";
  const directAnswerText = questionAnswer?.title ? ` Direct answer generated: ${questionAnswer.title}.` : "";
  return `${gene.symbol}${diseaseName ? ` / ${diseaseName}` : ""}: ${productText} ${evidenceText} ${structureText} ${publicationText}${productTypeText}${sourceText}${directAnswerText}`;
}

function renderAssistantAgentBrief(agent) {
  return `
    <article class="agent-brief">
      <strong>Brief AI agent summary</strong>
      ${agent.question ? `<p><strong>Customer question:</strong> ${escapeHtml(agent.question)}</p>` : ""}
      ${renderQuestionAnswerCard(agent.questionAnswer)}
      <p>${escapeHtml(agent.summary || "The AI agent search completed, but no summary text was generated.")}</p>
      ${agent.warning ? `<p>${escapeHtml(agent.warning)}</p>` : ""}
      <div class="chip-row">
        <span class="chip">Local products: ${agent.local.products.length}</span>
        ${agent.local.externalCatalog ? `<span class="chip">${escapeHtml(geneCopoeiaCountLabel(agent.local.externalCatalog))}</span>` : ""}
        <span class="chip">Saved requests: ${agent.local.savedRequests.length}</span>
        <span class="chip">Live evidence: ${escapeHtml(String(agent.research?.evidenceScore || "N/A"))}</span>
        <span class="chip">Structure: ${escapeHtml(agent.structure?.membraneClass || "N/A")}</span>
        <span class="chip">${escapeHtml(agent.contextSource || "Live search")}</span>
      </div>
    </article>
  `;
}

function renderAssistantAgentResult(agent) {
  return `
    <h3>Live AI agent evidence details</h3>
    <div class="research-score-grid">
      ${detailStat("Local products", agent.local.products.length)}
      ${detailStat("Saved requests", agent.local.savedRequests.length)}
      ${detailStat("Live evidence", agent.research?.evidenceScore || "N/A")}
      ${detailStat("TM regions", agent.structure?.transmembraneDomains?.length ?? "N/A")}
      ${detailStat("Question", agent.contextSource || "Live")}
      ${detailStat("Product focus", agent.productType || "All")}
    </div>
    ${
      agent.research?.findings?.length
        ? `<h3>Live public evidence</h3>${renderFindingCards(agent.research.findings)}`
        : ""
    }
    ${
      agent.structure
        ? `<h3>Live UniProt + AlphaFold structure</h3>${renderStructureSummary(agent.structure)}`
        : ""
    }
    ${
      agent.productUse?.publications?.length
        ? `<h3>Live GeneCopoeia product-use references</h3>${renderPublicationCards(agent.productUse.publications, { removable: true })}`
        : ""
    }
    <h3>Agent source links</h3>
    ${renderExternalUrls(
      unique([
        ...(agent.local.sourceUrls || []),
        ...(agent.research?.sourceUrls || []),
        ...(agent.structure?.sourceUrls || []),
        ...(agent.productUse?.sourceUrls || [])
      ])
    )}
  `;
}

function wireDetailActions() {
  els.detailContent.querySelectorAll("[data-request-gene], [data-request-disease]").forEach((button) => {
    button.addEventListener("click", () => {
      const opportunity = button.dataset.opportunityId
        ? buildOpportunities().find((candidate) => candidate.id === button.dataset.opportunityId)
        : null;
      openRequestDialog({
        gene: button.dataset.requestGene || "",
        disease: button.dataset.requestDisease || "",
        productType: button.dataset.requestProduct || "All",
        evidenceDetails: opportunity?.evidenceDetails || opportunity?.researchSummary || "",
        sourceUrls: opportunity?.sourceUrls || [],
        aiResearch: opportunityToResearch(opportunity),
        structureResearch: opportunity?.structureData || null,
        productUseResearch: opportunityToProductUse(opportunity)
      });
    });
  });
  els.detailContent.querySelectorAll("[data-assistant-query]").forEach((button) => {
    button.addEventListener("click", () => {
      els.assistantInput.value = button.dataset.assistantQuery;
      renderAssistantAnswer();
      document.querySelector(".assistant-panel").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function wireStructureActions() {
  els.detailContent.querySelectorAll("[data-structure-gene]").forEach((button) => {
    button.addEventListener("click", () => collectStructureEvidence("detail", button.dataset.structureGene));
  });
}

function wireDeleteActions() {
  els.detailContent.querySelectorAll("[data-delete-gene]").forEach((button) => {
    button.addEventListener("click", () => deleteCustomGene(button.dataset.deleteGene));
  });
}

function openRequestDialog(defaults = {}) {
  state.pendingResearch = defaults.aiResearch || null;
  state.pendingStructure = defaults.structureResearch || null;
  state.pendingProductUse = defaults.productUseResearch || null;
  els.requestGene.value = defaults.gene || "";
  els.requestDisease.value = defaults.disease || "";
  els.requestProductType.value = defaults.productType || "All";
  els.requestProductQuery.value = defaults.productQuery || defaults.catalog || defaults.productId || "";
  els.requestEvidence.value = defaults.evidenceDetails || evidenceTemplate(defaults.gene, defaults.disease);
  els.requestSources.value = defaults.sourceUrls?.join(", ") || "";
  els.requestNotes.value = "";
  els.requestResearchStatus.textContent = defaults.aiResearch
    ? `Evidence selected. Relevance score ${defaults.aiResearch.evidenceScore}; opportunity score ${defaults.aiResearch.opportunityScore}.`
    : "Enter a gene and disease, then collect evidence.";
  els.requestResearchResults.innerHTML = defaults.aiResearch ? renderResearchSummary(defaults.aiResearch) : "";
  els.requestStructureStatus.textContent = defaults.structureResearch
    ? defaults.structureResearch.status
    : "Enter a target gene to collect protein structure information.";
  els.requestStructureResults.innerHTML = defaults.structureResearch ? renderStructureSummary(defaults.structureResearch) : "";
  els.productUseStatus.textContent = defaults.productUseResearch
    ? defaults.productUseResearch.status
    : `Search PubMed for papers that cite "Genecopoeia, Inc." as product-use evidence.`;
  els.productUseResults.innerHTML = defaults.productUseResearch ? renderPublicationSearchSummary(defaults.productUseResearch) : "";
  updateResearchLinks({ preservePending: true });
  els.requestDialog.showModal();
}

function saveRequest() {
  if (!els.requestForm.reportValidity()) return;
  const enteredGene = els.requestGene.value.trim();
  const geneSymbol = requestGeneSymbol();
  const productQuery = els.requestProductQuery.value.trim();
  const aliasResolutionNote =
    enteredGene && geneSymbol !== enteredGene.toUpperCase()
      ? `Entered gene/alias: ${enteredGene}; resolved GeneCopoeia catalog search symbol: ${geneSymbol}.`
      : "";
  const productQueryNote = productQuery ? `GeneCopoeia product search term: ${productQuery}.` : "";
  const request = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    gene: geneSymbol,
    enteredGene,
    productQuery,
    disease: els.requestDisease.value.trim(),
    productType: els.requestProductType.value,
    evidenceDetails: els.requestEvidence.value.trim(),
    sourceUrls: unique([...parseSourceUrls(els.requestSources.value), ...geneCopoeiaRequestSearchUrls(enteredGene, productQuery, els.requestProductType.value)]),
    aiResearch: getSavableResearch(),
    structureResearch: getSavableStructure(),
    productUseResearch: getSavableProductUse(),
    notes: appendBlock(appendBlock(els.requestNotes.value.trim(), aliasResolutionNote), productQueryNote),
    createdAt: new Date().toISOString()
  };
  upsertCustomDatabaseFromRequest(request);
  state.requests = [request, ...state.requests];
  localStorage.setItem("geneProductRequests", JSON.stringify(state.requests));
  els.requestDialog.close();
  render();
}

function updateResearchLinks(options = {}) {
  const gene = els.requestGene.value.trim();
  const geneSymbol = requestGeneSymbol();
  const disease = els.requestDisease.value.trim();
  const productQuery = els.requestProductQuery.value.trim();
  const productType = els.requestProductType.value;
  const combined = [geneSymbol || gene, disease].filter(Boolean).join(" ");
  if (!options.preservePending) {
    state.pendingResearch = null;
    state.pendingStructure = null;
    state.pendingProductUse = null;
  }
  if (!combined) {
    els.requestResearchLinks.innerHTML = `<span class="muted">Enter a gene or disease to generate links.</span>`;
    if (!options.preservePending) {
      els.requestResearchStatus.textContent = "Enter a gene and disease, then collect evidence.";
      els.requestResearchResults.innerHTML = "";
      els.requestStructureStatus.textContent = "Enter a target gene to collect protein structure information.";
      els.requestStructureResults.innerHTML = "";
      els.productUseStatus.textContent = `Search PubMed for papers that cite "Genecopoeia, Inc." as product-use evidence.`;
      els.productUseResults.innerHTML = "";
    }
    return;
  }

  const links = getResearchLinks(gene || geneSymbol, disease, { productQuery, productType });

  els.requestResearchLinks.innerHTML = links
    .map((link) => `<a href="${link.url}" target="_blank" rel="noreferrer">${link.label}</a>`)
    .join("");
  if (!options.preservePending || !state.pendingStructure) {
    els.requestStructureStatus.textContent = geneSymbol
      ? `Ready to collect UniProt and AlphaFold structure information for ${geneSymbol}.`
      : "Enter a target gene to collect protein structure information.";
    els.requestStructureResults.innerHTML = "";
  }
  if (!options.preservePending || !state.pendingProductUse) {
    els.productUseStatus.textContent = geneSymbol
      ? `Ready to search PubMed and GeneCopoeia catalog links for ${geneSymbol} and the request context.`
      : `Ready to search PubMed for papers citing "Genecopoeia, Inc.".`;
    els.productUseResults.innerHTML = "";
  }
}

async function runGeneCopoeiaSearchCommand() {
  const enteredGene = els.requestGene.value.trim();
  const geneSymbol = requestGeneSymbol();
  const searchGene = geneSymbol || enteredGene.toUpperCase();
  if (!searchGene) {
    els.requestResearchStatus.textContent = "Enter a gene symbol before running the GeneCopoeia search.";
    return;
  }

  const productQuery = els.requestProductQuery.value.trim();
  const productType = els.requestProductType.value;
  const links = getGeneCopoeiaRequestSearchLinks(searchGene, productQuery, productType);
  const geneUrl = getGeneCopoeiaGeneSearchUrl(searchGene);
  const opened = window.open(geneUrl, "_blank");
  if (opened) opened.opener = null;
  els.requestSources.value = mergeUrlText(
    els.requestSources.value,
    links.map((link) => link.url)
  );

  const copied = await copyTextToClipboard(searchGene);
  const fallback = copied
    ? `${searchGene} was copied for paste/search fallback.`
    : `If rows do not load, paste ${searchGene} into GeneCopoeia and click Search by Gene.`;
  els.requestResearchStatus.textContent = opened
    ? `Opened GeneCopoeia Gene search for ${searchGene}. ${fallback}`
    : `Browser blocked the popup. Use the GeneCopoeia Gene tab link below. ${fallback}`;
}

async function collectResearchEvidence() {
  const gene = requestGeneSymbol();
  const disease = els.requestDisease.value.trim();
  if (!gene || !disease) {
    els.requestResearchStatus.textContent = "Add both a gene symbol and a disease before collecting evidence.";
    return;
  }

  els.collectResearch.disabled = true;
  els.requestResearchStatus.textContent = "Collecting disease relevance from local evidence and public-source adapters...";
  els.requestResearchResults.innerHTML = "";

  try {
    const research = await runResearchEngine(gene, disease);
    state.pendingResearch = research;
    els.requestEvidence.value = appendBlock(els.requestEvidence.value, formatResearchForEvidence(research));
    els.requestSources.value = mergeUrlText(els.requestSources.value, research.sourceUrls);
    els.requestResearchStatus.textContent = `Evidence collected. Relevance score ${research.evidenceScore}; opportunity score ${research.opportunityScore}.`;
    els.requestResearchResults.innerHTML = renderResearchSummary(research);
  } catch (error) {
    els.requestResearchStatus.textContent = `Evidence collection failed: ${error.message}`;
  } finally {
    els.collectResearch.disabled = false;
  }
}

async function collectStructureEvidence(target = "request", geneOverride = "") {
  const gene = canonicalGeneSymbol(geneOverride || els.requestGene.value);
  const statusEl =
    target === "request" ? els.requestStructureStatus : document.querySelector(`[data-structure-status="${gene}"]`);
  const resultsEl =
    target === "request" ? els.requestStructureResults : document.querySelector(`[data-structure-results="${gene}"]`);
  const button =
    target === "request" ? els.collectStructure : document.querySelector(`[data-structure-gene="${gene}"]`);

  if (!gene) {
    if (statusEl) statusEl.textContent = "Enter a target gene before collecting structure information.";
    return;
  }

  if (button) button.disabled = true;
  if (statusEl) statusEl.textContent = `Collecting UniProt features and AlphaFold structures for ${gene}...`;
  if (resultsEl) resultsEl.innerHTML = "";

  try {
    const structure = await runStructureEngine(gene);
    state.structureCache[gene] = structure;
    saveStructureCache();
    if (target === "request") {
      state.pendingStructure = structure;
      els.requestEvidence.value = appendBlock(els.requestEvidence.value, formatStructureForEvidence(structure));
      els.requestSources.value = mergeUrlText(els.requestSources.value, structure.sourceUrls);
    }
    if (statusEl) statusEl.textContent = structure.status;
    if (resultsEl) resultsEl.innerHTML = renderStructureSummary(structure);
  } catch (error) {
    if (statusEl) statusEl.textContent = `Structure collection failed: ${error.message}`;
  } finally {
    if (button) button.disabled = false;
  }
}

async function runStructureEngine(geneSymbol) {
  const uniprot = await fetchUniProtStructure(geneSymbol);
  const alphaFold = uniprot.accession ? await fetchAlphaFoldStructure(uniprot.accession) : alphaFoldFallback(geneSymbol);
  const links = getStructureLinks(geneSymbol, uniprot.accession);
  const sourceUrls = unique([
    ...links.map((link) => link.url),
    uniprot.entryUrl,
    alphaFold.entryUrl,
    alphaFold.pdbUrl,
    alphaFold.cifUrl,
    alphaFold.paeImageUrl,
    ...uniprot.pdbLinks.map((item) => item.url)
  ]);
  const membraneClass = classifyStructureMembrane(uniprot);
  const summary = synthesizeStructureSummary(geneSymbol, uniprot, alphaFold, membraneClass);

  return {
    gene: geneSymbol,
    accession: uniprot.accession,
    proteinName: uniprot.proteinName,
    organism: uniprot.organism,
    length: uniprot.length,
    membraneClass,
    subcellularLocations: uniprot.subcellularLocations,
    topologyNotes: uniprot.topologyNotes,
    transmembraneDomains: uniprot.transmembraneDomains,
    extracellularDomains: uniprot.extracellularDomains,
    topologicalDomains: uniprot.topologicalDomains,
    intramembraneRegions: uniprot.intramembraneRegions,
    signalPeptides: uniprot.signalPeptides,
    functionalDomains: uniprot.functionalDomains,
    pdbLinks: uniprot.pdbLinks,
    alphaFold,
    links,
    sourceUrls,
    summary,
    status: `Collected ${uniprot.transmembraneDomains.length} transmembrane region(s), ${uniprot.extracellularDomains.length} extracellular/topological region(s), ${uniprot.pdbLinks.length} PDB link(s), and ${alphaFold.available ? "an AlphaFold model" : "no direct AlphaFold model"} for ${geneSymbol}.`,
    collectedAt: new Date().toISOString()
  };
}

async function fetchUniProtStructure(geneSymbol) {
  const queries = [
    `(gene_exact:${geneSymbol}) AND (organism_id:9606) AND (reviewed:true)`,
    `(gene:${geneSymbol}) AND (organism_id:9606)`
  ];

  for (const query of queries) {
    try {
      const url = `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(query)}&format=json&size=1`;
      const data = await fetchJson(url);
      const entry = data?.results?.[0];
      if (entry) return parseUniProtEntry(entry, geneSymbol);
    } catch {
      // Try the next query before falling back.
    }
  }

  return uniprotFallback(geneSymbol);
}

function parseUniProtEntry(entry, geneSymbol) {
  const accession = entry.primaryAccession || "";
  const features = entry.features || [];
  const crossRefs = entry.uniProtKBCrossReferences || [];
  const comments = entry.comments || [];
  const subcellularLocations = comments
    .filter((comment) => comment.commentType === "SUBCELLULAR LOCATION")
    .flatMap((comment) => comment.subcellularLocations || [])
    .map((location) =>
      [
        location.location?.value,
        location.topology?.value,
        location.orientation?.value
      ]
        .filter(Boolean)
        .join(" | ")
    )
    .filter(Boolean);
  const topologyNotes = comments
    .filter((comment) => comment.commentType === "SUBCELLULAR LOCATION")
    .flatMap((comment) => comment.texts || [])
    .map((text) => text.value)
    .filter(Boolean);

  return {
    accession,
    gene: geneSymbol,
    entryId: entry.uniProtkbId || "",
    entryUrl: accession ? `https://www.uniprot.org/uniprotkb/${accession}/entry` : getStructureLinks(geneSymbol).find((link) => link.label === "UniProt")?.url,
    proteinName: getProteinName(entry),
    organism: entry.organism?.scientificName || "Homo sapiens",
    length: entry.sequence?.length || "",
    keywords: (entry.keywords || []).map((keyword) => keyword.name || keyword.id).filter(Boolean),
    subcellularLocations,
    topologyNotes,
    transmembraneDomains: parseFeatures(features, ["Transmembrane"]),
    extracellularDomains: parseFeatures(features, ["Topological domain"]).filter((feature) =>
      /extra|lumen|periplasm|surface|outside/i.test(feature.description)
    ),
    topologicalDomains: parseFeatures(features, ["Topological domain"]),
    intramembraneRegions: parseFeatures(features, ["Intramembrane"]),
    signalPeptides: parseFeatures(features, ["Signal peptide"]),
    functionalDomains: parseFeatures(features, ["Domain", "Region", "Repeat"]).slice(0, 12),
    alphaFoldAccessions: crossRefs.filter((ref) => ref.database === "AlphaFoldDB").map((ref) => ref.id),
    pdbLinks: crossRefs
      .filter((ref) => ref.database === "PDB")
      .slice(0, 12)
      .map((ref) => ({ id: ref.id, url: `https://www.rcsb.org/structure/${ref.id}` }))
  };
}

function getProteinName(entry) {
  return (
    entry.proteinDescription?.recommendedName?.fullName?.value ||
    entry.proteinDescription?.submissionNames?.[0]?.fullName?.value ||
    entry.uniProtkbId ||
    "Protein target"
  );
}

function parseFeatures(features, types) {
  return features
    .filter((feature) => types.includes(feature.type))
    .map((feature) => ({
      type: feature.type,
      start: feature.location?.start?.value || feature.location?.start?.modifier || "",
      end: feature.location?.end?.value || feature.location?.end?.modifier || "",
      range: formatRange(feature.location),
      description: feature.description || feature.type,
      evidence: (feature.evidences || []).map((evidence) => evidence.evidenceCode).filter(Boolean).join(", ")
    }));
}

function formatRange(location) {
  const start = location?.start?.value || "?";
  const end = location?.end?.value || start;
  return start === end ? String(start) : `${start}-${end}`;
}

async function fetchAlphaFoldStructure(accession) {
  try {
    const data = await fetchJson(`https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(accession)}`);
    const model = Array.isArray(data) ? data[0] : data;
    if (!model) return alphaFoldFallback(accession);
    return {
      available: true,
      accession,
      entryId: model.entryId || `AF-${accession}`,
      entryUrl: `https://alphafold.ebi.ac.uk/entry/${accession}`,
      coverage: `${model.uniprotStart || 1}-${model.uniprotEnd || "end"}`,
      latestVersion: model.latestVersion || "",
      modelCreatedDate: model.modelCreatedDate || "",
      pdbUrl: model.pdbUrl || "",
      cifUrl: model.cifUrl || "",
      bcifUrl: model.bcifUrl || "",
      paeImageUrl: model.paeImageUrl || "",
      paeDocUrl: model.paeDocUrl || "",
      plddtDocUrl: model.plddtDocUrl || "",
      description: model.uniprotDescription || ""
    };
  } catch {
    return alphaFoldFallback(accession);
  }
}

function alphaFoldFallback(accessionOrGene) {
  return {
    available: false,
    accession: accessionOrGene,
    entryId: "",
    entryUrl: accessionOrGene ? `https://alphafold.ebi.ac.uk/search/text/${encodeURIComponent(accessionOrGene)}` : "https://alphafold.ebi.ac.uk/",
    coverage: "",
    latestVersion: "",
    modelCreatedDate: "",
    pdbUrl: "",
    cifUrl: "",
    bcifUrl: "",
    paeImageUrl: "",
    paeDocUrl: "",
    plddtDocUrl: "",
    description: "AlphaFold live adapter did not return a direct model; use the search link for manual review."
  };
}

function uniprotFallback(geneSymbol) {
  return {
    accession: "",
    gene: geneSymbol,
    entryId: "",
    entryUrl: getStructureLinks(geneSymbol).find((link) => link.label === "UniProt")?.url,
    proteinName: `${geneSymbol} protein target`,
    organism: "Homo sapiens",
    length: "",
    keywords: [],
    subcellularLocations: [],
    topologyNotes: ["UniProt live adapter did not return structured data; use the UniProt search link for manual review."],
    transmembraneDomains: [],
    extracellularDomains: [],
    topologicalDomains: [],
    intramembraneRegions: [],
    signalPeptides: [],
    functionalDomains: [],
    alphaFoldAccessions: [],
    pdbLinks: []
  };
}

function classifyStructureMembrane(uniprot) {
  const text = normalize([
    uniprot.keywords?.join(" "),
    uniprot.subcellularLocations?.join(" "),
    uniprot.topologyNotes?.join(" "),
    uniprot.proteinName
  ].join(" "));
  if (uniprot.transmembraneDomains.length > 1 || /multi pass|multipass|integral membrane/.test(text)) {
    return "Integral multi-pass membrane protein";
  }
  if (uniprot.transmembraneDomains.length === 1 || /single pass|type i membrane|type ii membrane/.test(text)) {
    return "Single-pass membrane protein";
  }
  if (/membrane|cell membrane|plasma membrane/.test(text)) {
    return "Membrane-associated protein";
  }
  return "No membrane topology annotated in collected UniProt data";
}

function synthesizeStructureSummary(geneSymbol, uniprot, alphaFold, membraneClass) {
  const tm = uniprot.transmembraneDomains.length;
  const extracellular = uniprot.extracellularDomains.length;
  const pdb = uniprot.pdbLinks.length;
  const alpha = alphaFold.available
    ? `AlphaFold provides a predicted model covering residues ${alphaFold.coverage || "reported by AFDB"}.`
    : "A direct AlphaFold model was not returned by the live adapter.";
  return `${geneSymbol} maps to UniProt ${uniprot.accession || "search result unavailable"} (${uniprot.proteinName}). Structural classification: ${membraneClass}. UniProt lists ${tm} transmembrane region(s), ${extracellular} extracellular/topological region(s), ${uniprot.functionalDomains.length} functional domain/region annotation(s), and ${pdb} PDB cross-reference(s). ${alpha}`;
}

function renderStructureSummary(structure) {
  return `
    <div class="research-score-grid">
      ${detailStat("UniProt", structure.accession || "Search only")}
      ${detailStat("Length", structure.length || "Unknown")}
      ${detailStat("TM regions", structure.transmembraneDomains.length)}
      ${detailStat("PDB links", structure.pdbLinks.length)}
    </div>
    <p>${escapeHtml(structure.summary)}</p>
    <div class="chip-row">
      <span class="chip strong">${escapeHtml(structure.membraneClass)}</span>
      ${structure.alphaFold.available ? `<span class="chip">AlphaFold model available</span>` : `<span class="gap-chip">AlphaFold direct model not returned</span>`}
      ${structure.signalPeptides.length ? `<span class="chip">Signal peptide annotated</span>` : ""}
    </div>
    ${renderStructureLinks(structure)}
    ${renderFeatureSection("Transmembrane domains", structure.transmembraneDomains)}
    ${renderFeatureSection("Extracellular/topological domains", structure.extracellularDomains.length ? structure.extracellularDomains : structure.topologicalDomains)}
    ${renderFeatureSection("Intramembrane regions", structure.intramembraneRegions)}
    ${renderFeatureSection("Functional domains and regions", structure.functionalDomains)}
  `;
}

function renderStructureLinks(structure) {
  const links = [
    ...structure.links,
    ...(structure.alphaFold.pdbUrl ? [{ label: "AlphaFold PDB", url: structure.alphaFold.pdbUrl }] : []),
    ...(structure.alphaFold.cifUrl ? [{ label: "AlphaFold mmCIF", url: structure.alphaFold.cifUrl }] : []),
    ...(structure.alphaFold.paeImageUrl ? [{ label: "AlphaFold PAE", url: structure.alphaFold.paeImageUrl }] : []),
    ...structure.pdbLinks.map((item) => ({ label: `PDB ${item.id}`, url: item.url }))
  ];
  return `<div class="source-row">${links
    .filter((link) => link.url)
    .slice(0, 18)
    .map((link) => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`)
    .join("")}</div>`;
}

function renderFeatureSection(title, features) {
  if (!features.length) {
    return `<div class="feature-section"><h4>${escapeHtml(title)}</h4><p class="muted">No annotations collected.</p></div>`;
  }
  return `
    <div class="feature-section">
      <h4>${escapeHtml(title)}</h4>
      <div class="feature-grid">
        ${features
          .map(
            (feature) => `
              <div class="feature-row">
                <strong>${escapeHtml(feature.range)}</strong>
                <span>${escapeHtml(feature.description || feature.type)}</span>
              </div>
            `
          )
          .join("")}
      </div>
    </div>
  `;
}

function formatStructureForEvidence(structure) {
  return [
    `UniProt + AlphaFold structure search: ${structure.gene}`,
    `UniProt accession: ${structure.accession || "not returned"}`,
    `Protein: ${structure.proteinName}`,
    `Membrane classification: ${structure.membraneClass}`,
    `Summary: ${structure.summary}`,
    `Transmembrane domains: ${formatFeatureLine(structure.transmembraneDomains)}`,
    `Extracellular/topological domains: ${formatFeatureLine(structure.extracellularDomains.length ? structure.extracellularDomains : structure.topologicalDomains)}`,
    `Intramembrane regions: ${formatFeatureLine(structure.intramembraneRegions)}`,
    `AlphaFold: ${structure.alphaFold.available ? `available (${structure.alphaFold.entryUrl})` : "direct model not returned by adapter"}`,
    `PDB cross-references: ${structure.pdbLinks.length ? structure.pdbLinks.map((item) => item.id).join(", ") : "none collected"}`
  ].join("\n");
}

function formatFeatureLine(features) {
  return features.length
    ? features.map((feature) => `${feature.range} ${feature.description || feature.type}`).join("; ")
    : "none collected";
}

function appendBlock(existing, block) {
  return [existing.trim(), block.trim()].filter(Boolean).join("\n\n");
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function mergeUrlText(existing, urls) {
  return unique([...parseSourceUrls(existing), ...urls]).join(", ");
}

function getStructureLinks(gene, accession = "") {
  const geneQuery = encodeURIComponent(gene);
  return [
    { label: "UniProt", url: accession ? `https://www.uniprot.org/uniprotkb/${accession}/entry` : `https://www.uniprot.org/uniprotkb?query=${geneQuery}%20AND%20organism_id:9606` },
    { label: "AlphaFold", url: accession ? `https://alphafold.ebi.ac.uk/entry/${accession}` : `https://alphafold.ebi.ac.uk/search/text/${geneQuery}` },
    { label: "RCSB PDB", url: `https://www.rcsb.org/search?request=%7B%22query%22:%7B%22type%22:%22terminal%22,%22service%22:%22text%22,%22parameters%22:%7B%22attribute%22:%22rcsb_entity_source_organism.rcsb_gene_name.value%22,%22operator%22:%22exact_match%22,%22value%22:%22${geneQuery}%22%7D%7D,%22return_type%22:%22entry%22%7D` }
  ];
}

function structureMatchesRequest(structure) {
  if (!structure) return false;
  return structure.gene === requestGeneSymbol();
}

function productUseMatchesRequest(productUse) {
  if (!productUse) return false;
  return (
    productUse.gene === requestGeneSymbol() &&
    (!productUse.disease || normalize(productUse.disease) === normalize(els.requestDisease.value))
  );
}

function getSavableResearch() {
  return researchMatchesRequest(state.pendingResearch) ? state.pendingResearch : null;
}

function getSavableStructure() {
  const gene = requestGeneSymbol();
  if (structureMatchesRequest(state.pendingStructure)) return state.pendingStructure;
  return state.structureCache[gene] || null;
}

function getSavableProductUse() {
  return productUseMatchesRequest(state.pendingProductUse) ? state.pendingProductUse : null;
}

function opportunityToResearch(opportunity) {
  if (!opportunity?.researchSummary && !opportunity?.researchFindings?.length) return null;
  return {
    gene: opportunity.gene,
    disease: getDisease(opportunity.diseaseId)?.name || opportunity.diseaseName || opportunity.diseaseId,
    summary: opportunity.researchSummary || opportunity.evidenceDetails || "",
    findings: opportunity.researchFindings || [],
    links: [],
    sourceUrls: opportunity.sourceUrls || [],
    evidenceScore: opportunity.evidenceScore || opportunity.score || 70,
    opportunityScore: opportunity.score || 70,
    publicationTrend: opportunity.publicationTrend || 70,
    feasibility: opportunity.feasibility || 70,
    productGaps: [opportunity.productType].filter(Boolean),
    productCoverage: [],
    stage: opportunity.stage || "Requested",
    collectedAt: new Date().toISOString()
  };
}

function opportunityToProductUse(opportunity) {
  if (!opportunity?.productUsePublications?.length && !opportunity?.productUseSummary) return null;
  return {
    gene: opportunity.gene,
    disease: getDisease(opportunity.diseaseId)?.name || opportunity.diseaseName || opportunity.diseaseId,
    productType: opportunity.productType,
    queryUsed: "Saved opportunity product-use evidence",
    count: opportunity.productUsePublications?.length || 0,
    publications: opportunity.productUsePublications || [],
    sourceUrls: opportunity.sourceUrls || [],
    summary: opportunity.productUseSummary || "",
    status: "Selected from saved opportunity product-use evidence.",
    collectedAt: new Date().toISOString()
  };
}

async function runResearchEngine(geneSymbol, diseaseName, productType = "") {
  const links = getResearchLinks(geneSymbol, diseaseName);
  const [pubmed, ncbiGene, clinvar] = await Promise.all([
    fetchPubMedEvidence(geneSymbol, diseaseName),
    fetchNcbiGeneEvidence(geneSymbol),
    fetchClinVarEvidence(geneSymbol, diseaseName)
  ]);

  const localFindings = collectLocalEvidence(geneSymbol, diseaseName);
  const findings = [...localFindings, ...pubmed.findings, ...ncbiGene.findings, ...clinvar.findings];
  const sourceUrls = unique([...links.map((link) => link.url), ...findings.map((finding) => finding.url)]);
  const gene = getGene(geneSymbol);
  const knownDisease = findDiseaseByName(diseaseName);
  const matchedEvidence = knownDisease
    ? portalData.evidence.find((item) => item.gene === geneSymbol && item.disease === knownDisease.id)
    : null;
  const knownProducts = productsForGene(geneSymbol);
  const gaps = gene ? productGapsForGene(geneSymbol) : portalData.productTypesToDevelop;
  const selectedProductType = productType || els.requestProductType?.value || "All";
  const publicationTrend = Math.min(100, 55 + Math.min(pubmed.count, 45));
  const evidenceScore = Math.min(
    100,
    Math.round(Math.max(matchedEvidence?.score || 0, pubmed.count ? 72 : 0, clinvar.count ? 78 : 0, gene ? 62 : 48))
  );
  const feasibility = feasibilityFor(gene, selectedProductType);
  const opportunityScore = Math.round(
    evidenceScore * 0.42 +
      88 * 0.18 +
      publicationTrend * 0.16 +
      (isBroadProductType(selectedProductType) || gaps.includes(selectedProductType) ? 92 : 70) * 0.14 +
      feasibility * 0.1
  );

  const summary = synthesizeResearchSummary({
    geneSymbol,
    diseaseName,
    evidenceScore,
    opportunityScore,
    gene,
    knownDisease,
    matchedEvidence,
    pubmed,
    clinvar,
    knownProducts,
    gaps
  });

  return {
    gene: geneSymbol,
    disease: diseaseName,
    summary,
    findings,
    links,
    sourceUrls,
    evidenceScore,
    opportunityScore,
    publicationTrend,
    feasibility,
    productGaps: gaps,
    productCoverage: knownProducts.map((product) => `${product.catalog}: ${product.name}`),
    stage: opportunityScore >= 88 ? "Prioritize" : opportunityScore >= 78 ? "Evaluate" : "Requested",
    collectedAt: new Date().toISOString()
  };
}

function collectLocalEvidence(geneSymbol, diseaseName) {
  const findings = [];
  const gene = getGene(geneSymbol);
  const disease = findDiseaseByName(diseaseName);
  const evidence = disease
    ? portalData.evidence.find((item) => item.gene === geneSymbol && item.disease === disease.id)
    : null;

  if (gene) {
    findings.push({
      source: "Local gene database",
      title: `${gene.symbol} gene profile`,
      summary: `${gene.summary} Pathways: ${gene.pathways.join(", ")}. Aliases: ${gene.aliases.join(", ")}.`,
      url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "NCBI Gene")?.url,
      evidenceType: "Gene annotation"
    });
  }

  if (disease) {
    findings.push({
      source: "Local disease database",
      title: `${disease.name} disease profile`,
      summary: `${disease.description} Disease area: ${disease.area}.`,
      url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "Open Targets")?.url,
      evidenceType: "Disease annotation"
    });
  }

  if (evidence) {
    findings.push({
      source: "Seeded disease-gene evidence",
      title: `${geneSymbol} relevance to ${disease.name}`,
      summary: `Evidence score ${evidence.score}. ${evidence.notes} Evidence types: ${evidence.evidenceTypes.join(", ")}.`,
      url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "Open Targets")?.url,
      evidenceType: "Disease-gene association"
    });
  }

  return findings;
}

async function fetchPubMedEvidence(geneSymbol, diseaseName) {
  const term = `${geneSymbol} ${diseaseName}`;
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=5&term=${encodeURIComponent(term)}`;
  try {
    const search = await fetchJson(searchUrl);
    const ids = search?.esearchresult?.idlist || [];
    const count = Number(search?.esearchresult?.count || ids.length || 0);
    if (!ids.length) {
      return {
        count,
        findings: [
          {
            source: "PubMed",
            title: `PubMed search for ${term}`,
            summary: "No publication titles were returned by the live adapter. Use the PubMed link for manual review.",
            url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "PubMed")?.url,
            evidenceType: "Literature search"
          }
        ]
      };
    }

    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`;
    const summary = await fetchJson(summaryUrl);
    const findings = ids.slice(0, 3).map((id) => {
      const record = summary?.result?.[id] || {};
      return {
        source: "PubMed",
        title: record.title || `PubMed record ${id}`,
        summary: `Publication signal for ${geneSymbol} and ${diseaseName}. Journal: ${record.fulljournalname || "not returned"}.`,
        url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
        evidenceType: "Literature"
      };
    });
    return { count, findings };
  } catch {
    return {
      count: 0,
      findings: [
        {
          source: "PubMed",
          title: `PubMed live adapter unavailable`,
          summary: "The browser could not collect PubMed data directly. The generated PubMed link remains attached for manual review.",
          url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "PubMed")?.url,
          evidenceType: "Adapter fallback"
        }
      ]
    };
  }
}

async function fetchNcbiGeneEvidence(geneSymbol) {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=gene&retmode=json&retmax=1&term=${encodeURIComponent(`${geneSymbol}[Gene Name] AND Homo sapiens[Organism]`)}`;
  try {
    const search = await fetchJson(url);
    const id = search?.esearchresult?.idlist?.[0];
    if (!id) return { findings: [] };
    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=gene&retmode=json&id=${id}`;
    const summary = await fetchJson(summaryUrl);
    const record = summary?.result?.[id] || {};
    return {
      findings: [
        {
          source: "NCBI Gene",
          title: `${record.name || geneSymbol} gene record`,
          summary: record.description || `NCBI Gene record found for ${geneSymbol}.`,
          url: `https://www.ncbi.nlm.nih.gov/gene/${id}`,
          evidenceType: "Gene annotation"
        }
      ]
    };
  } catch {
    return {
      findings: [
        {
          source: "NCBI Gene",
          title: "NCBI Gene live adapter unavailable",
          summary: "The browser could not collect NCBI Gene data directly. Use the generated NCBI Gene link for manual review.",
          url: getResearchLinks(geneSymbol, "").find((link) => link.label === "NCBI Gene")?.url,
          evidenceType: "Adapter fallback"
        }
      ]
    };
  }
}

async function fetchClinVarEvidence(geneSymbol, diseaseName) {
  const term = `${geneSymbol} ${diseaseName}`;
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=clinvar&retmode=json&retmax=0&term=${encodeURIComponent(term)}`;
  try {
    const search = await fetchJson(url);
    const count = Number(search?.esearchresult?.count || 0);
    return {
      count,
      findings: [
        {
          source: "ClinVar",
          title: `${count} ClinVar records matched ${term}`,
          summary:
            count > 0
              ? "Clinical variant records exist for this gene-disease search and should be reviewed for variant-specific product opportunities."
              : "No ClinVar records were returned by the live search query.",
          url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "ClinVar")?.url,
          evidenceType: "Clinical variation"
        }
      ]
    };
  } catch {
    return {
      count: 0,
      findings: [
        {
          source: "ClinVar",
          title: "ClinVar live adapter unavailable",
          summary: "The browser could not collect ClinVar data directly. Use the generated ClinVar link for manual review.",
          url: getResearchLinks(geneSymbol, diseaseName).find((link) => link.label === "ClinVar")?.url,
          evidenceType: "Adapter fallback"
        }
      ]
    };
  }
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function synthesizeResearchSummary(context) {
  const coverage = context.knownProducts.length
    ? `${context.knownProducts.length} mapped product record(s) already exist.`
    : "No mapped product record exists yet.";
  const gapText = context.gaps.length ? `Missing product opportunities include ${context.gaps.slice(0, 3).join(", ")}.` : "No major seeded product gap remains.";
  const publicSignals = [
    context.pubmed.count ? `${context.pubmed.count} PubMed match(es)` : "limited live PubMed signal",
    context.clinvar.count ? `${context.clinvar.count} ClinVar match(es)` : "limited ClinVar signal"
  ].join(" and ");

  if (context.matchedEvidence) {
    return `${context.geneSymbol} is relevant to ${context.knownDisease.name} with seeded evidence score ${context.matchedEvidence.score}. ${context.matchedEvidence.notes} Public-source adapters found ${publicSignals}. ${coverage} ${gapText}`;
  }

  return `${context.geneSymbol} was researched for ${context.diseaseName}. ${context.gene ? context.gene.summary : "This gene is not yet in the local database."} Public-source adapters found ${publicSignals}. ${coverage} ${gapText}`;
}

function formatResearchForEvidence(research) {
  const findings = research.findings
    .slice(0, 6)
    .map((finding) => `- ${finding.source}: ${finding.title}. ${finding.summary}`)
    .join("\n");
  return [
    `AI evidence search: ${research.gene} in ${research.disease}`,
    `Disease relevance score: ${research.evidenceScore}`,
    `Development opportunity score: ${research.opportunityScore}`,
    `Summary: ${research.summary}`,
    `Product coverage: ${research.productCoverage.length ? research.productCoverage.join("; ") : "No mapped products yet."}`,
    `Product gaps: ${research.productGaps.join(", ")}`,
    "Collected findings:",
    findings
  ].join("\n");
}

function renderResearchSummary(research) {
  return `
    <div class="research-score-grid">
      ${detailStat("Disease relevance", research.evidenceScore)}
      ${detailStat("Opportunity", research.opportunityScore)}
      ${detailStat("Publication trend", research.publicationTrend)}
      ${detailStat("Feasibility", research.feasibility)}
    </div>
    <p>${escapeHtml(research.summary)}</p>
    ${renderFindingCards(research.findings)}
  `;
}

function renderFindingCards(findings) {
  return `
    <div class="finding-list">
      ${findings
        .slice(0, 8)
        .map(
          (finding) => `
            <article class="finding-card">
              <div>
                <strong>${escapeHtml(finding.source)}</strong>
                <span>${escapeHtml(finding.evidenceType || "Evidence")}</span>
              </div>
              <h4>${escapeHtml(finding.title)}</h4>
              <p>${escapeHtml(finding.summary)}</p>
              ${finding.url ? `<a href="${escapeHtml(finding.url)}" target="_blank" rel="noreferrer">Open source</a>` : ""}
            </article>
          `
        )
        .join("")}
    </div>
  `;
}

async function searchProductUsePublications() {
  const gene = requestGeneSymbol();
  const disease = els.requestDisease.value.trim();
  const productType = els.requestProductType.value;

  els.searchProductUse.disabled = true;
  els.productUseStatus.textContent = `Searching PubMed for papers citing "Genecopoeia, Inc."...`;
  els.productUseResults.innerHTML = "";

  try {
    const productUse = await runProductUsePublicationSearch({ gene, disease, productType });
    state.pendingProductUse = productUse;
    els.productUseStatus.textContent = productUse.status;
    els.productUseResults.innerHTML = renderPublicationSearchSummary(productUse);
    els.requestNotes.value = appendBlock(els.requestNotes.value, formatProductUseForNotes(productUse));
    els.requestSources.value = mergeUrlText(els.requestSources.value, productUse.sourceUrls);
  } catch (error) {
    els.productUseStatus.textContent = `PubMed product-use search failed: ${error.message}`;
  } finally {
    els.searchProductUse.disabled = false;
  }
}

async function runProductUsePublicationSearch(context) {
  const broadQuery = buildProductUseQuery();
  const contextTerms = [context.gene, context.disease, productTypeSearchTerm(context.productType)].filter(Boolean);
  const contextQuery = contextTerms.length
    ? `(${broadQuery}) AND (${contextTerms.map((term) => `"${term}"[All Fields]`).join(" OR ")})`
    : broadQuery;

  let queryUsed = contextQuery;
  let search = await fetchPubMedSearch(queryUsed, 8);
  if (!search.ids.length && queryUsed !== broadQuery) {
    queryUsed = broadQuery;
    search = await fetchPubMedSearch(queryUsed, 8);
  }

  const publications = search.ids.length ? await fetchPubMedSummaries(search.ids) : [];
  const searchUrl = `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(queryUsed)}`;
  const sourceUrls = unique([searchUrl, ...publications.map((publication) => publication.url)]);
  const summary = synthesizeProductUseSummary({
    ...context,
    count: search.count,
    queryUsed,
    publications
  });

  return {
    gene: context.gene,
    disease: context.disease,
    productType: context.productType,
    queryUsed,
    count: search.count,
    publications,
    sourceUrls,
    summary,
    status: publications.length
      ? `Found ${search.count} PubMed match(es) mentioning GeneCopoeia/Genecopoeia; showing ${publications.length}.`
      : `No PubMed records were returned for the GeneCopoeia product-use query. The PubMed search link was attached for manual review.`,
    collectedAt: new Date().toISOString()
  };
}

function buildProductUseQuery() {
  return [
    `"Genecopoeia, Inc."[All Fields]`,
    `"GeneCopoeia, Inc."[All Fields]`,
    `"Genecopoeia Inc"[All Fields]`,
    `"GeneCopoeia Inc"[All Fields]`,
    `"Genecopoeia"[All Fields]`,
    `"GeneCopoeia"[All Fields]`
  ].join(" OR ");
}

async function fetchPubMedSearch(term, retmax = 8) {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${retmax}&sort=relevance&term=${encodeURIComponent(term)}`;
  const data = await fetchJson(url);
  return {
    count: Number(data?.esearchresult?.count || 0),
    ids: data?.esearchresult?.idlist || []
  };
}

async function fetchPubMedSummaries(ids) {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`;
  const data = await fetchJson(url);
  return ids.map((id) => {
    const record = data?.result?.[id] || {};
    const authors = (record.authors || []).slice(0, 3).map((author) => author.name).filter(Boolean);
    return {
      pmid: id,
      title: record.title || `PubMed record ${id}`,
      journal: record.fulljournalname || record.source || "Journal not returned",
      pubdate: record.pubdate || "",
      authors,
      url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
      usageSignal:
        "PubMed record matched the GeneCopoeia/Genecopoeia company-name query. Review the article methods or supplier statement to confirm product and catalog details."
    };
  });
}

function synthesizeProductUseSummary(context) {
  const contextLabel = [context.gene, context.disease, productTypeSearchTerm(context.productType)].filter(Boolean).join(" / ");
  const targetText = contextLabel ? ` for ${contextLabel}` : "";
  if (!context.publications.length) {
    return `PubMed did not return indexed records mentioning GeneCopoeia/Genecopoeia${targetText}. This does not rule out product usage in full text; check PubMed Central, publisher full text, and internal citation lists.`;
  }
  return `PubMed returned ${context.count} record(s) mentioning GeneCopoeia/Genecopoeia${targetText}. These records can support product-usage evidence, but each article should be manually checked for the exact GeneCopoeia product, catalog number, and experimental application.`;
}

function renderPublicationSearchSummary(productUse) {
  return `
    <div class="research-score-grid">
      ${detailStat("PubMed matches", productUse.count)}
      ${detailStat("Shown", productUse.publications.length)}
      ${detailStat("Query", productUse.queryUsed.includes(" AND ") ? "Contextual" : "Company")}
      ${detailStat("Use status", productUse.publications.length ? "Review" : "No match")}
    </div>
    <p>${escapeHtml(productUse.summary)}</p>
    ${renderPublicationCards(productUse.publications, { removable: true })}
  `;
}

function renderPublicationCards(publications, options = {}) {
  if (!publications.length) {
    return `<div class="empty-state">No product-use publications were returned by PubMed for this query.</div>`;
  }
  return `
    <div class="finding-list">
      ${publications
        .map(
          (publication) => `
            <article class="finding-card publication-card">
              <div>
                <strong>PMID ${escapeHtml(publication.pmid)}</strong>
                <span>${escapeHtml([publication.journal, publication.pubdate].filter(Boolean).join(" | "))}</span>
              </div>
              <h4>${escapeHtml(publication.title)}</h4>
              <p>${escapeHtml(publication.usageSignal)}</p>
              ${
                publication.authors.length
                  ? `<p>${escapeHtml(publication.authors.join(", "))}${publication.authors.length >= 3 ? " et al." : ""}</p>`
                  : ""
              }
              <div class="publication-actions">
                <a href="${escapeHtml(publication.url)}" target="_blank" rel="noreferrer">Open PubMed</a>
                ${
                  options.removable
                    ? `<button class="danger-button small-button" data-delete-pmid="${escapeHtml(publication.pmid)}" type="button">Remove reference</button>`
                    : ""
                }
              </div>
            </article>
          `
        )
        .join("")}
    </div>
  `;
}

function formatProductUseForNotes(productUse) {
  const lines = [
    `GeneCopoeia product-use publication search (PubMed)`,
    `Query: ${productUse.queryUsed}`,
    `Summary: ${productUse.summary}`
  ];
  if (productUse.publications.length) {
    lines.push("Candidate usage publications:");
    productUse.publications.slice(0, 6).forEach((publication) => {
      lines.push(
        `- PMID ${publication.pmid}: ${publication.title} ${publication.journal ? `(${publication.journal}; ${publication.pubdate})` : ""} ${publication.url}`
      );
    });
  }
  lines.push("Note: confirm the exact GeneCopoeia product, catalog number, and application from the article methods/full text before using as validated product evidence.");
  return lines.join("\n");
}

function removeProductUsePublication(pmid) {
  const targetPmid = String(pmid || "");
  if (!targetPmid) return;

  let changedPending = false;
  if (state.pendingProductUse?.publications?.some((publication) => publication.pmid === targetPmid)) {
    state.pendingProductUse.publications = state.pendingProductUse.publications.filter((publication) => publication.pmid !== targetPmid);
    state.pendingProductUse.count = state.pendingProductUse.publications.length;
    state.pendingProductUse.sourceUrls = unique(
      state.pendingProductUse.sourceUrls.filter((url) => !url.includes(`/pubmed.ncbi.nlm.nih.gov/${targetPmid}`) && !url.includes(`/pubmed/${targetPmid}`))
    );
    state.pendingProductUse.summary = synthesizeProductUseSummary({
      ...state.pendingProductUse,
      count: state.pendingProductUse.count,
      publications: state.pendingProductUse.publications
    });
    state.pendingProductUse.status = state.pendingProductUse.publications.length
      ? `Reference PMID ${targetPmid} removed. ${state.pendingProductUse.publications.length} candidate publication(s) remain.`
      : `Reference PMID ${targetPmid} removed. No candidate product-use publications remain.`;
    changedPending = true;
  }

  let changedSaved = false;
  state.requests = state.requests.map((request) => {
    if (!request.productUseResearch?.publications?.some((publication) => publication.pmid === targetPmid)) return request;
    changedSaved = true;
    const publications = request.productUseResearch.publications.filter((publication) => publication.pmid !== targetPmid);
    const productUseResearch = {
      ...request.productUseResearch,
      publications,
      count: publications.length,
      sourceUrls: (request.productUseResearch.sourceUrls || []).filter(
        (url) => !url.includes(`/pubmed.ncbi.nlm.nih.gov/${targetPmid}`) && !url.includes(`/pubmed/${targetPmid}`)
      ),
      status: publications.length
        ? `Reference PMID ${targetPmid} removed. ${publications.length} candidate publication(s) remain.`
        : `Reference PMID ${targetPmid} removed. No candidate product-use publications remain.`
    };
    productUseResearch.summary = synthesizeProductUseSummary({
      ...productUseResearch,
      gene: request.gene,
      disease: request.disease,
      productType: request.productType,
      publications
    });
    return {
      ...request,
      sourceUrls: (request.sourceUrls || []).filter(
        (url) => !url.includes(`/pubmed.ncbi.nlm.nih.gov/${targetPmid}`) && !url.includes(`/pubmed/${targetPmid}`)
      ),
      productUseResearch,
      notes: stripPublicationFromNotes(request.notes || "", targetPmid)
    };
  });

  if (changedSaved) {
    localStorage.setItem("geneProductRequests", JSON.stringify(state.requests));
  }

  if (changedPending) {
    els.productUseStatus.textContent = state.pendingProductUse.status;
    els.productUseResults.innerHTML = renderPublicationSearchSummary(state.pendingProductUse);
    els.requestSources.value = mergeUrlText("", [
      ...parseSourceUrls(els.requestSources.value).filter(
        (url) => !url.includes(`/pubmed.ncbi.nlm.nih.gov/${targetPmid}`) && !url.includes(`/pubmed/${targetPmid}`)
      )
    ]);
    els.requestNotes.value = stripPublicationFromNotes(els.requestNotes.value, targetPmid);
    els.requestNotes.value = appendBlock(els.requestNotes.value, `Removed PubMed reference PMID ${targetPmid}: not confirmed as GeneCopoeia product-use evidence.`);
  }

  if (changedSaved && !changedPending) {
    render();
    renderAssistantAnswer();
  }
}

function stripPublicationFromNotes(notes, pmid) {
  return notes
    .split("\n")
    .filter((line) => !line.includes(`PMID ${pmid}`) && !line.includes(`/pubmed.ncbi.nlm.nih.gov/${pmid}`))
    .join("\n")
    .trim();
}

function requestGeneSymbol() {
  return canonicalGeneSymbol(els.requestGene.value);
}

function canonicalGeneSymbol(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return getGeneBySymbolOrAlias(raw)?.symbol || raw.toUpperCase();
}

function getResearchLinks(gene, disease, options = {}) {
  const geneSymbol = canonicalGeneSymbol(gene);
  const combined = [geneSymbol || gene, disease].filter(Boolean).join(" ");
  const query = encodeURIComponent(combined || gene || disease);
  const geneQuery = encodeURIComponent(geneSymbol || gene || combined || disease);
  return [
    ...getGeneCopoeiaRequestSearchLinks(gene, options.productQuery || "", options.productType || ""),
    { label: "Open Targets", url: `https://platform.opentargets.org/search?q=${query}` },
    { label: "PubMed", url: `https://pubmed.ncbi.nlm.nih.gov/?term=${query}` },
    { label: "NCBI Gene", url: `https://www.ncbi.nlm.nih.gov/gene/?term=${geneQuery}` },
    { label: "ClinVar", url: `https://www.ncbi.nlm.nih.gov/clinvar/?term=${query}` },
    { label: "Web search", url: `https://www.google.com/search?q=${query}` }
  ];
}

function catalogPages() {
  return portalData.catalogPages || [];
}

function getCatalogPage(pageId) {
  return catalogPages().find((page) => page.pageId === pageId);
}

function catalogPageType(page) {
  const text = normalize([page?.name, page?.url].join(" "));
  if (text.includes("search by gene")) return "Gene search";
  if (text.includes("crispr") || text.includes("cas9") || text.includes("sgrna") || text.includes("talen") || text.includes("genome editing") || text.includes("knock in")) {
    return "Genome editing catalog page";
  }
  if (text.includes("stable cell") || text.includes("cell line") || text.includes("cell lines")) return "Stable cell model catalog page";
  if (text.includes("lentiviral") || text.includes("lentivirus") || text.includes("aav") || text.includes("viral delivery") || text.includes("gene delivery")) {
    return "Delivery system catalog page";
  }
  if (text.includes("qpcr") || text.includes("pcr") || text.includes("cdna synthesis")) return "qPCR catalog page";
  if (text.includes("microarray") || text.includes("array")) return "Array catalog page";
  if (text.includes("mirna") || text.includes("rnai") || text.includes("shrna") || text.includes("sirna")) return "RNAi/miRNA catalog page";
  if (text.includes("reporter") || text.includes("luciferase") || text.includes("tre clone")) return "Reporter assay catalog page";
  if (text.includes("clone") || text.includes("orf") || text.includes("cdna") || text.includes("gateway") || text.includes("safe harbor")) return "Clone catalog page";
  if (text.includes("custom") || text.includes("service")) return "Custom service catalog page";
  if (text.includes("antibody") || text.includes("protein") || text.includes("enzyme") || text.includes("protease") || text.includes("ligase")) {
    return "Protein/reagent catalog page";
  }
  if (text.includes("reagent") || text.includes("kit") || text.includes("transfection") || text.includes("fish") || text.includes("reference standard")) {
    return "Reagent catalog page";
  }
  if (text.includes("application")) return "Application guide";
  if (text.includes("resource") || text.includes("manual") || text.includes("brochure") || text.includes("publication")) return "Documentation";
  return "Catalog page";
}

function catalogPageContext(page) {
  const text = normalize([page?.name, page?.url].join(" "));
  if (text.includes("resource") || text.includes("manual") || text.includes("brochure") || text.includes("publication")) return "Documentation";
  if (text.includes("application")) return "Application guide";
  if (text.includes("custom")) return "Custom service";
  return "Official catalog";
}

function getGeneCopoeiaCatalogUrl(product) {
  const type = normalize(product.type);
  if (type.includes("crispr")) return "https://www.genecopoeia.com/product/crispr-cas9/";
  if (type.includes("shrna")) return "https://www.genecopoeia.com/product/shrna-clones/";
  if (type.includes("qpcr")) return "https://www.genecopoeia.com/product/qpcr-products/";
  if (type.includes("reporter")) return "https://www.genecopoeia.com/product/gluc-on-promoter-reporter-clones/";
  if (type.includes("variant")) return "https://www.genecopoeia.com/eflyers/us/";
  if (type.includes("orf") || type.includes("drug target")) {
    return "https://www.genecopoeia.com/product/clone-sets/drug-target-genes/";
  }
  return "https://www.genecopoeia.com/product/products-and-services/";
}

function getGeneCopoeiaGeneSearchUrl(target) {
  const symbol = primaryGeneSearchTerm(target);
  return getGeneCopoeiaSearchUrl("1", symbol);
}

function getGeneCopoeiaSearchUrl(searchType, term = "") {
  const query = new URLSearchParams();
  if (term) query.set("s", term);
  query.set("search_type", searchType);
  return `https://www.genecopoeia.com/product/search3/?${query.toString()}`;
}

function getGeneCopoeiaSearchPageUrl() {
  return "https://www.genecopoeia.com/product/search3/#";
}

function getGeneCopoeiaCategorySearchUrl(target) {
  const term = typeof target === "string" ? target.trim() : primaryGeneSearchTerm(target);
  return getGeneCopoeiaSearchUrl("3", term);
}

function getGeneCopoeiaWebSearchUrl(target) {
  const term = typeof target === "string" ? target.trim() : primaryGeneSearchTerm(target);
  return getGeneCopoeiaSearchUrl("3", term);
}

function getGeneCopoeiaProductSearchUrl(target) {
  const symbol = primaryGeneSearchTerm(target);
  return getGeneCopoeiaSearchUrl("2", symbol);
}

function getGeneCopoeiaProductIdSearchUrl(productQuery) {
  return getGeneCopoeiaSearchUrl("2", String(productQuery || "").trim());
}

function getGeneCopoeiaGeneSearchLinks(target) {
  return geneSearchTermsForTarget(target).map((term, index) => ({
    term,
    label: index === 0 ? `GeneCopoeia Gene tab results: ${term}` : `GeneCopoeia Gene tab alias: ${term}`,
    url: getGeneCopoeiaGeneSearchUrl(term)
  }));
}

function getGeneCopoeiaProductSearchLinks(target) {
  return geneSearchTermsForTarget(target).map((term, index) => ({
    term,
    label: index === 0 ? `GeneCopoeia products: ${term}` : `GeneCopoeia products alias: ${term}`,
    url: getGeneCopoeiaProductSearchUrl(term)
  }));
}

function getGeneCopoeiaRequestSearchLinks(target, productQuery = "", productType = "") {
  const terms = geneSearchTermsForTarget(target);
  const primaryTerm = terms[0] || String(target || "").trim().toUpperCase();
  const productSearchTerm = String(productQuery || "").trim();
  const categorySearchTerm = productTypeSearchTerm(productType);
  const webSearchTerm = unique([productSearchTerm, primaryTerm, categorySearchTerm].filter(Boolean)).join(" ");
  const links = [];

  if (categorySearchTerm) {
    links.push({ label: `GeneCopoeia web/category: ${categorySearchTerm}`, url: getGeneCopoeiaCategorySearchUrl(categorySearchTerm) });
  }
  if (productSearchTerm) {
    links.push({ label: `GeneCopoeia products by ID/catalog: ${productSearchTerm}`, url: getGeneCopoeiaProductIdSearchUrl(productSearchTerm) });
  }
  if (webSearchTerm) {
    links.push({ label: `GeneCopoeia web: ${webSearchTerm}`, url: getGeneCopoeiaWebSearchUrl(webSearchTerm) });
  }
  links.push(...getGeneCopoeiaGeneSearchLinks(target));
  links.push({ label: "GeneCopoeia catalog", url: "https://www.genecopoeia.com/product/products-and-services/" });

  return uniqueLinks(links);
}

function geneCopoeiaRequestSearchUrls(target, productQuery = "", productType = "") {
  return getGeneCopoeiaRequestSearchLinks(target, productQuery, productType).map((link) => link.url);
}

function uniqueLinks(links) {
  const seen = new Set();
  return links.filter((link) => {
    const key = `${link.label}|${link.url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function primaryGeneSearchTerm(target) {
  if (typeof target === "string") return target.trim().toUpperCase();
  return geneSearchTermsForTarget(target)[0] || "";
}

function geneSearchTermsForTarget(target) {
  const raw = typeof target === "string" ? target : target?.symbol || target?.gene || "";
  const gene = getGeneBySymbolOrAlias(raw) || (target?.symbol ? target : null);
  return unique([gene?.symbol || raw, ...(gene?.aliases || target?.aliases || [])].map((term) => String(term || "").trim().toUpperCase()));
}

function getGeneCopoeiaCatalogLinks(product) {
  return [
    { label: "Product family page", url: getGeneCopoeiaCatalogUrl(product) },
    ...getGeneCopoeiaGeneSearchLinks(product),
    { label: "All products and services", url: "https://www.genecopoeia.com/product/products-and-services/" }
  ];
}

function geneCopoeiaExternalSearchLinks(symbol, externalCatalog = null) {
  const geneUrl = externalCatalog?.geneUrl || getGeneCopoeiaGeneSearchUrl(symbol);
  const productUrl = externalCatalog?.productUrl || getGeneCopoeiaProductIdSearchUrl(symbol);
  const webUrl = externalCatalog?.webUrl || getGeneCopoeiaWebSearchUrl(symbol);
  return [
    {
      tab: "gene",
      label: geneCopoeiaTabLabel("Gene tab", externalCatalog?.geneCount),
      hint: "Gene-symbol search results",
      url: geneUrl
    },
    {
      tab: "products",
      label: geneCopoeiaTabLabel("Products tab", externalCatalog?.productCount),
      hint: "Product ID or catalog-number search",
      url: productUrl
    },
    {
      tab: "web",
      label: geneCopoeiaTabLabel("Web tab", externalCatalog?.webCount),
      hint: "GeneCopoeia site search results",
      url: webUrl
    },
    {
      label: "All products and services",
      hint: "GeneCopoeia catalog index",
      url: "https://www.genecopoeia.com/product/products-and-services/"
    },
    {
      label: "Manual search page",
      hint: "Blank GeneCopoeia search page; enter the gene if a direct tab link does not hydrate",
      url: getGeneCopoeiaSearchPageUrl()
    }
  ];
}

function externalGeneCopoeiaRecords() {
  const symbols = unique([
    ...state.requests.map((request) => request.gene),
    ...Object.keys(geneCopoeiaSearchCountOverrides)
  ]);
  return symbols.map(geneCopoeiaExternalHitForGene).filter(Boolean);
}

function geneCopoeiaExternalHitForGene(symbol) {
  const gene = getGene(symbol);
  if (!gene) return null;
  const requests = requestsForGene(symbol);
  const requestCounts = requests.map(geneCopoeiaCountsFromRequest).filter(Boolean);
  const override = geneCopoeiaSearchCountOverrides[symbol] || null;
  const counts = mergeGeneCopoeiaCounts([override, ...requestCounts]);
  const savedGeneLinks = unique(
    requests
      .flatMap((request) => request.sourceUrls || [])
      .filter((url) => isGeneCopoeiaSearchUrl(url) && ["1", "4"].includes(searchUrlType(url)))
  );
  if (!counts && !savedGeneLinks.length) return null;
  return {
    symbol,
    geneCount: counts?.gene ?? null,
    productCount: counts?.products ?? null,
    webCount: counts?.web ?? null,
    note: counts?.note || (savedGeneLinks.length ? "Saved GeneCopoeia Gene-tab search link" : "GeneCopoeia search review"),
    updatedAt: counts?.updatedAt || "",
    resultNote: counts?.resultNote || "",
    productFamilies: counts?.productFamilies || [],
    geneUrl: savedGeneLinks[0] || getGeneCopoeiaGeneSearchUrl(symbol),
    webUrl: getGeneCopoeiaWebSearchUrl(symbol),
    productUrl: getGeneCopoeiaProductIdSearchUrl(symbol)
  };
}

function geneCopoeiaCountsFromRequest(request) {
  return parseGeneCopoeiaCounts([request.notes, request.evidenceDetails, request.aiResearch?.summary].filter(Boolean).join(" "));
}

function parseGeneCopoeiaCounts(text) {
  if (!text) return null;
  const gene = countFromText(text, "Gene");
  const products = countFromText(text, "Products") ?? countFromText(text, "Product");
  const web = countFromText(text, "Web");
  if (gene === null && products === null && web === null) return null;
  return { gene, products, web, note: "Saved GeneCopoeia search count", updatedAt: "" };
}

function countFromText(text, label) {
  const match = text.match(new RegExp(`${label}\\s*\\((\\d+)\\)`, "i"));
  return match ? Number(match[1]) : null;
}

function mergeGeneCopoeiaCounts(countSources) {
  return countSources.filter(Boolean).reduce((merged, counts) => {
    if (!merged) return { ...counts };
    return {
      gene: counts.gene ?? merged.gene ?? null,
      products: counts.products ?? merged.products ?? null,
      web: counts.web ?? merged.web ?? null,
      note: counts.note || merged.note,
      updatedAt: counts.updatedAt || merged.updatedAt,
      resultNote: counts.resultNote || merged.resultNote,
      productFamilies: uniqueProductFamilies([...(merged.productFamilies || []), ...(counts.productFamilies || [])])
    };
  }, null);
}

function uniqueProductFamilies(families) {
  const seen = new Set();
  return families.filter((family) => {
    const key = normalize([family.label, family.url].join(" "));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function geneCopoeiaCountLabel(externalCatalog) {
  const parts = [];
  if (externalCatalog.geneCount !== null) parts.push(`Gene tab ${externalCatalog.geneCount}`);
  if (externalCatalog.productCount !== null) parts.push(`Products tab ${externalCatalog.productCount}`);
  if (externalCatalog.webCount !== null) parts.push(`Web tab ${externalCatalog.webCount}`);
  return parts.length ? `GeneCopoeia ${parts.join(", ")}` : "GeneCopoeia Gene-tab search saved";
}

function geneCopoeiaTabLabel(label, count) {
  return count === null || count === undefined ? label : `${label} (${count})`;
}

function externalUrlLabel(url, index) {
  if (!isGeneCopoeiaSearchUrl(url)) return `Source ${index + 1}`;
  if (String(url || "").includes("/product/search3/#")) return "GeneCopoeia manual search page (enter gene)";
  try {
    const parsed = new URL(url);
    const term = parsed.searchParams.get("s") || "";
    const tabLabel =
      {
        "1": "Gene tab",
        "2": "Products tab",
        "3": "Web tab",
        "4": "Legacy gene tab"
      }[parsed.searchParams.get("search_type")] || "Search";
    return ["GeneCopoeia", tabLabel, term].filter(Boolean).join(": ");
  } catch {
    return `GeneCopoeia source ${index + 1}`;
  }
}

function isGeneCopoeiaSearchUrl(url) {
  return String(url || "").includes("genecopoeia.com/product/search3/");
}

function searchUrlType(url) {
  try {
    return new URL(url).searchParams.get("search_type");
  } catch {
    return "";
  }
}

function findDiseaseByName(name) {
  const normalizedName = normalize(name);
  return portalData.diseases.find((disease) =>
    [disease.name, ...disease.synonyms].some((candidate) => normalize(candidate) === normalizedName)
  );
}

function researchMatchesRequest(research) {
  if (!research) return false;
  return research.gene === requestGeneSymbol() && normalize(research.disease) === normalize(els.requestDisease.value);
}

function evidenceTemplate(geneSymbol, diseaseName) {
  if (!geneSymbol) return "";
  const gene = getGene(geneSymbol);
  const disease = portalData.diseases.find((candidate) => candidate.name === diseaseName);
  const evidence = portalData.evidence.find((item) => item.gene === geneSymbol && item.disease === disease?.id);
  if (evidence) {
    return `${geneSymbol} in ${diseaseName}: evidence score ${evidence.score}. ${evidence.notes}`;
  }
  if (gene) {
    return `${gene.symbol}: ${gene.summary}`;
  }
  return "";
}

function parseSourceUrls(value) {
  return value
    .split(/[\n,]+/)
    .map((url) => url.trim())
    .filter(Boolean);
}

function updateMetrics() {
  els.metricProducts.textContent =
    portalData.products.length + catalogPages().length + externalGeneCopoeiaRecords().length;
  els.metricEvidence.textContent = portalData.evidence.length;
  els.metricGaps.textContent = buildOpportunities().filter((item) => item.stage !== "Requested").length;
  els.metricRequests.textContent = state.requests.length;
}

function loadRequests() {
  try {
    return JSON.parse(localStorage.getItem("geneProductRequests")) || [];
  } catch {
    return [];
  }
}

function loadCustomDatabase() {
  const fallback = { genes: [], diseases: [], evidence: [] };
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem("geneProductCustomDatabase")) || {}) };
  } catch {
    return fallback;
  }
}

function saveCustomDatabase() {
  localStorage.setItem("geneProductCustomDatabase", JSON.stringify(state.customDb));
}

function loadStructureCache() {
  try {
    return JSON.parse(localStorage.getItem("geneProductStructureCache")) || {};
  } catch {
    return {};
  }
}

function saveStructureCache() {
  localStorage.setItem("geneProductStructureCache", JSON.stringify(state.structureCache));
}

function applyCustomDatabase() {
  state.customDb.genes.forEach((gene) => upsertByKey(portalData.genes, normalizeGeneRecord(gene), "symbol"));
  state.customDb.diseases.forEach((disease) => upsertByKey(portalData.diseases, normalizeDiseaseRecord(disease), "id"));
  state.customDb.evidence.forEach((evidence) => upsertEvidenceRecord(portalData.evidence, normalizeEvidenceRecord(evidence)));
}

function deleteCustomGene(symbol) {
  const geneSymbol = String(symbol || "").trim().toUpperCase();
  if (!geneSymbol || !isCustomGene(geneSymbol)) return;

  const confirmed =
    typeof window.confirm === "function"
      ? window.confirm(
          `Delete the custom gene entry ${geneSymbol}? This removes its saved requests, custom evidence, generated opportunities, and cached structure data from this browser.`
        )
      : true;
  if (!confirmed) return;

  const linkedDiseaseIds = state.customDb.evidence
    .filter((evidence) => evidence.gene === geneSymbol)
    .map((evidence) => evidence.disease);

  state.customDb.genes = state.customDb.genes.filter((gene) => gene.symbol !== geneSymbol);
  state.customDb.evidence = state.customDb.evidence.filter((evidence) => evidence.gene !== geneSymbol);
  state.customDb.diseases = state.customDb.diseases.filter((disease) => {
    if (!linkedDiseaseIds.includes(disease.id)) return true;
    return state.customDb.evidence.some((evidence) => evidence.disease === disease.id);
  });
  saveCustomDatabase();

  portalData.genes = portalData.genes.filter((gene) => gene.symbol !== geneSymbol || !gene.custom);
  portalData.evidence = portalData.evidence.filter((evidence) => evidence.gene !== geneSymbol || !evidence.custom);
  portalData.diseases = portalData.diseases.filter((disease) => {
    if (!disease.custom) return true;
    return portalData.evidence.some((evidence) => evidence.disease === disease.id);
  });

  state.requests = state.requests.filter((request) => request.gene !== geneSymbol);
  localStorage.setItem("geneProductRequests", JSON.stringify(state.requests));
  delete state.structureCache[geneSymbol];
  saveStructureCache();

  if (state.selected?.type === "gene" && state.selected.id === geneSymbol) {
    state.selected = null;
  }
  if (normalize(state.query).includes(normalize(geneSymbol))) {
    state.query = "";
    els.search.value = "";
  }
  render();
  renderProductTable();
}

function isCustomGene(symbol) {
  return state.customDb.genes.some((gene) => gene.symbol === symbol) || Boolean(getGene(symbol)?.custom);
}

function upsertCustomDatabaseFromRequest(request) {
  const gene = buildCustomGeneFromRequest(request);
  const disease = buildCustomDiseaseFromRequest(request);
  const evidence = buildCustomEvidenceFromRequest(request, disease.id);

  upsertByKey(state.customDb.genes, gene, "symbol");
  upsertByKey(state.customDb.diseases, disease, "id");
  upsertEvidenceRecord(state.customDb.evidence, evidence);
  saveCustomDatabase();

  upsertByKey(portalData.genes, gene, "symbol");
  upsertByKey(portalData.diseases, disease, "id");
  upsertEvidenceRecord(portalData.evidence, evidence);
  ensureSelectOption(els.areaFilter, disease.area);
  ensureSelectOption(els.productTypeFilter, "GeneCopoeia gene-search result");
}

function buildCustomGeneFromRequest(request) {
  const existing = getGene(request.gene);
  const structure = request.structureResearch;
  const research = request.aiResearch;
  const productUse = request.productUseResearch;
  const summary = [
    research?.summary,
    structure?.summary,
    productUse?.summary,
    request.evidenceDetails,
    request.notes
  ].filter(Boolean)[0] || `Customer-requested gene of interest for ${request.disease || "future product development"}.`;

  return normalizeGeneRecord({
    symbol: request.gene,
    name: existing?.name || structure?.proteinName || `${request.gene} target gene`,
    aliases: unique([...(existing?.aliases || []), ...(structure?.accession ? [structure.accession] : [])]),
    species: unique([...(existing?.species || []), "Human"]),
    identifiers: {
      hgnc: existing?.identifiers?.hgnc || "Pending curation",
      entrez: existing?.identifiers?.entrez || "Pending curation",
      ensembl: existing?.identifiers?.ensembl || "Pending curation"
    },
    pathways: unique([
      ...(existing?.pathways || []),
      request.productType,
      request.disease,
      ...(structure?.membraneClass ? [structure.membraneClass] : [])
    ]),
    summary,
    custom: true,
    updatedAt: new Date().toISOString()
  });
}

function buildCustomDiseaseFromRequest(request) {
  const existing = findDiseaseByName(request.disease);
  const diseaseId = existing?.id || slug(request.disease || "customer-requested-disease");
  return normalizeDiseaseRecord({
    id: diseaseId,
    name: existing?.name || request.disease,
    area: existing?.area || "Customer requested",
    synonyms: existing?.synonyms || [],
    description:
      existing?.description ||
      `Customer-requested indication linked to ${request.gene} for evidence review and product-development triage.`,
    custom: !existing,
    updatedAt: new Date().toISOString()
  });
}

function buildCustomEvidenceFromRequest(request, diseaseId) {
  const sourceIds = ["catalog"];
  if (request.aiResearch) sourceIds.push("open-targets", "pubmed");
  if (request.structureResearch) sourceIds.push("uniprot", "alphafold");
  if (request.productUseResearch) sourceIds.push("pubmed");
  const score = Math.max(
    request.aiResearch?.evidenceScore || 0,
    request.structureResearch ? 70 : 0,
    request.productUseResearch?.count ? 72 : 0,
    65
  );
  return normalizeEvidenceRecord({
    gene: request.gene,
    disease: diseaseId,
    score: Math.min(100, score),
    evidenceTypes: unique([
      "Customer request",
      request.productType,
      ...(request.aiResearch ? ["AI evidence search"] : []),
      ...(request.structureResearch ? ["UniProt/AlphaFold structure"] : []),
      ...(request.productUseResearch ? ["GeneCopoeia product-use publications"] : [])
    ]),
    direction: "Customer-submitted disease-gene interest for product development",
    sources: unique(sourceIds),
    publicationTrend: request.aiResearch?.publicationTrend || 70,
    customerDemand: 95,
    notes: [
      request.aiResearch?.summary,
      request.structureResearch?.summary,
      request.productUseResearch?.summary,
      request.evidenceDetails,
      request.notes
    ].filter(Boolean).join(" "),
    custom: true,
    updatedAt: new Date().toISOString()
  });
}

function normalizeGeneRecord(gene) {
  return {
    ...gene,
    symbol: String(gene.symbol || "").trim().toUpperCase(),
    name: gene.name || `${String(gene.symbol || "").trim().toUpperCase()} target gene`,
    aliases: gene.aliases || [],
    species: gene.species?.length ? gene.species : ["Human"],
    identifiers: {
      hgnc: gene.identifiers?.hgnc || "Pending curation",
      entrez: gene.identifiers?.entrez || "Pending curation",
      ensembl: gene.identifiers?.ensembl || "Pending curation"
    },
    pathways: gene.pathways || [],
    summary: gene.summary || "Customer-added gene of interest."
  };
}

function normalizeDiseaseRecord(disease) {
  return {
    ...disease,
    id: disease.id || slug(disease.name),
    name: disease.name || "Customer requested disease",
    area: disease.area || "Customer requested",
    synonyms: disease.synonyms || [],
    description: disease.description || "Customer-added disease or indication."
  };
}

function normalizeEvidenceRecord(evidence) {
  return {
    ...evidence,
    gene: String(evidence.gene || "").trim().toUpperCase(),
    disease: evidence.disease || slug(evidence.diseaseName || "customer-requested-disease"),
    score: Number(evidence.score || 65),
    evidenceTypes: evidence.evidenceTypes || ["Customer request"],
    direction: evidence.direction || "Customer-submitted disease-gene interest",
    sources: unique(evidence.sources || ["catalog"]),
    publicationTrend: Number(evidence.publicationTrend || 70),
    customerDemand: Number(evidence.customerDemand || 95),
    notes: evidence.notes || "Customer-added gene-disease evidence."
  };
}

function upsertByKey(records, record, key) {
  const index = records.findIndex((candidate) => candidate[key] === record[key]);
  if (index >= 0) {
    records[index] = { ...records[index], ...record };
  } else {
    records.push(record);
  }
}

function upsertEvidenceRecord(records, record) {
  const index = records.findIndex((candidate) => candidate.gene === record.gene && candidate.disease === record.disease);
  if (index >= 0) {
    records[index] = { ...records[index], ...record };
  } else {
    records.push(record);
  }
}

function exportCsv(filename, rows) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]).filter((key) => typeof rows[0][key] !== "object");
  const csv = [headers.join(","), ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function rankText(item, query) {
  if (!query) return 0;
  const text = normalize(JSON.stringify(item));
  if (text.includes(query)) return 80;
  return query.split(" ").filter((part) => text.includes(part)).length * 18;
}

function matchesQuery(text, query) {
  if (!query) return true;
  return query.split(" ").filter(Boolean).every((part) => text.includes(part));
}

function evidenceForGene(symbol) {
  return portalData.evidence.filter((item) => item.gene === symbol);
}

function evidenceForDisease(id) {
  return portalData.evidence.filter((item) => item.disease === id);
}

function productsForGene(symbol) {
  return portalData.products.filter((product) => product.gene === symbol);
}

function requestsForGene(symbol) {
  return state.requests.filter((request) => request.gene === symbol);
}

function maxEvidenceForGene(symbol) {
  return Math.max(0, ...evidenceForGene(symbol).map((item) => item.score));
}

function getGene(symbol) {
  return portalData.genes.find((gene) => gene.symbol === symbol);
}

function getGeneBySymbolOrAlias(value) {
  const normalized = normalize(value);
  if (!normalized) return null;
  return portalData.genes.find(
    (gene) => normalize(gene.symbol) === normalized || gene.aliases?.some((alias) => normalize(alias) === normalized)
  );
}

function getDisease(id) {
  return portalData.diseases.find((disease) => disease.id === id);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slug(value) {
  return normalize(value).replaceAll(" ", "-");
}

function classify(value) {
  return slug(value);
}

function labelForType(type) {
  return { gene: "Gene", disease: "Disease", product: "Product", catalogPage: "Catalog", opportunity: "Opportunity" }[type];
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
