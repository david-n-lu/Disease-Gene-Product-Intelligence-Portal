const GENECOPOEIA_PREFIX_CATALOG_STORAGE_KEY = "geneProductGeneCopoeiaPrefixCatalogs";
const GENECOPOEIA_PREFIX_CATALOG_VERSION_KEY = "geneProductGeneCopoeiaPrefixCatalogCrawlerVersion";
const GENECOPOEIA_PREFIX_CATALOG_STATUS_KEY = "geneProductGeneCopoeiaPrefixCatalogCrawlerStatus";
const GENECOPOEIA_SEARCH_PAGE_SNAPSHOT_STORAGE_KEY = "geneProductGeneCopoeiaSearchPageSnapshots";
const GENECOPOEIA_PREFIX_CATALOG_CRAWLER_VERSION = "bounded-reagent-page-walker-v4";
const PRODUCT_IN_PROGRESS_TYPES = [
  { label: "ORF cDNA", terms: ["orf cdna", "orf clone", "cdna clone", "drug target orf", "expression clone"] },
  { label: "CRISPR KO/a/i", terms: ["crispr", "crispr cas9", "crispr talen", "knockout", "sgrna", "ko", "crispr activation", "crispr interference"] },
  { label: "shRNA/siRNA", terms: ["shrna", "sirna", "rnai"] },
  { label: "miRNA", terms: ["mirna product", "mirna expression", "mirna inhibitor", "mirna"] },
  { label: "Gene qPCR Primers", terms: ["gene qpcr", "qpcr", "qpcr primer", "qpcr primers", "primer assay"] },
  { label: "miRNA target", terms: ["mirna target"] },
  { label: "Promoter", terms: ["promoter", "promoter clone", "promoter reporter"] },
  { label: "ORF Knock-in", terms: ["orf knock in", "orf knock-in", "orf knockin", "knock in clone", "knock-in clone"] },
  { label: "TALE-TF", terms: ["tale tf", "tale-tf", "tal effector", "tale transcription"] },
  { label: "Antibody", terms: ["antibody", "mab", "pab", "cgab"] },
  { label: "Proteins", terms: ["protein", "recombinant protein", "hrp", "lysate"] },
  { label: "Clones", terms: ["clone", "clones", "plasmid"] },
  { label: "Lentiviral Particles", terms: ["lentiviral particles", "lentivirus", "lentiviral"] },
  { label: "AAV Particles", terms: ["aav particles", "aav"] }
];
const geneCopoeiaCrawlerNetworkState = {
  usedLocalProxy: false,
  localProxyUnavailable: false,
  failures: 0,
  firstError: "",
  proxyEndpoint: "",
  mhtmlSaveEndpoint: ""
};
let geneCopoeiaCrawlerSavedTotal = 0;
let localSearchRefreshQueued = false;
let searchRenderTimer = null;

function queueLocalSearchRefresh(options = {}) {
  if (localSearchRefreshQueued) return;
  localSearchRefreshQueued = true;
  window.setTimeout(() => {
    localSearchRefreshQueued = false;
    if (options.resetResults) resetResultPage();
    render();
    renderProductTable();
  }, 0);
}

function renderSearchResultsAndProductTable() {
  resetResultPage();
  resetProductTablePage();
  render();
  renderProductTable();
}

function scheduleSearchRender() {
  if (searchRenderTimer) window.clearTimeout(searchRenderTimer);
  searchRenderTimer = window.setTimeout(() => {
    searchRenderTimer = null;
    renderSearchResultsAndProductTable();
  }, 180);
}

function flushSearchRender() {
  if (searchRenderTimer) {
    window.clearTimeout(searchRenderTimer);
    searchRenderTimer = null;
  }
  renderSearchResultsAndProductTable();
}

function setProductRecordSource(value) {
  state.productRecordSource = value;
  if (els?.productRecordSource) els.productRecordSource.value = value;
}

function focusProductTableOnGeneTabRows(symbol = "") {
  setProductRecordSource("geneTabRows");
  const geneSymbol = canonicalGeneSymbol(symbol);
  if (geneSymbol) {
    state.query = geneSymbol;
    if (els?.search) els.search.value = geneSymbol;
  }
  resetProductTablePage();
}

function primaryGeneTabSymbol(records, fallback = "") {
  const geneTabRecord = records.find((record) => record.prefix === "Gene tab" && record.gene);
  return canonicalGeneSymbol(geneTabRecord?.gene || fallback);
}

const initialUrlState = readUrlState();

const state = {
  query: initialUrlState.query ?? "",
  type: initialUrlState.type ?? "all",
  area: initialUrlState.area ?? "all",
  productType: initialUrlState.productType ?? "all",
  species: initialUrlState.species ?? "all",
  evidenceMin: initialUrlState.evidenceMin ?? 0,
  availability: initialUrlState.availability ?? "all",
  view: initialUrlState.view ?? "cards",
  selected: initialUrlState.selected ?? null,
  resultPage: initialUrlState.resultPage ?? 1,
  resultPageSize: initialUrlState.resultPageSize ?? 10,
  requests: loadRequests(),
  customDb: loadCustomDatabase(),
  pendingResearch: null,
  pendingStructure: null,
  pendingProductUse: null,
  detailResearchCache: {},
  structureCache: loadStructureCache(),
  geneCopoeiaSearches: loadGeneCopoeiaSearches(),
  prefixCatalogs: loadGeneCopoeiaPrefixCatalogs(),
  geneCopoeiaSearchPageSnapshots: loadGeneCopoeiaSearchPageSnapshots(),
  assistantAgentResult: null,
  sort: {
    key: initialUrlState.sort?.key ?? "catalog",
    direction: initialUrlState.sort?.direction ?? "asc"
  },
  productRecordSource: initialUrlState.productRecordSource ?? "all",
  productTablePage: initialUrlState.productTablePage ?? 1,
  productTablePageSize: initialUrlState.productTablePageSize ?? 25
};

const geneCopoeiaSearchCountOverrides = {
  FCGR2A: {
    gene: 222,
    products: 0,
    web: 4,
    note: "Saved GeneCopoeia MHTML review",
    updatedAt: "2026-05-22",
    resultNote:
      "A saved GeneCopoeia search snapshot for FCGR2A reported Gene(222), products(0), and Web(4). The saved page exposed the first visible Gene-tab rows, which this portal converts into reusable local product records.",
    productFamilies: [
      {
        label: "ORF cDNA clone records",
        evidence: "Saved GeneCopoeia Gene-tab rows include FCGR2A ORF cDNA clone records for multiple transcripts.",
        source: "GeneCopoeia saved MHTML",
        url: "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/h3902-fcgr2a-nm_001136219-orf-clone"
      },
      {
        label: "ORF cDNA lentiviral particles",
        evidence: "Saved GeneCopoeia Gene-tab rows include FCGR2A ORF cDNA lentiviral particle records.",
        source: "GeneCopoeia saved MHTML",
        url: "https://www.genecopoeia.com/search/cdna-clones/lentivirus/h3902-human-fcgr2a-nm_001136219-orf-lentiviral-particle"
      },
      {
        label: "ORF cDNA AAV particles",
        evidence: "Saved GeneCopoeia Gene-tab rows include FCGR2A ORF cDNA AAV particle records.",
        source: "GeneCopoeia saved MHTML",
        url: "https://www.genecopoeia.com/search/cdna-clones/aav/h3902-human-fcgr2a-nm_001136219-orf-aav-particle"
      }
    ]
  },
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
  downloadPrefixCatalogs: document.querySelector("#download-prefix-catalogs"),
  importMhtmlCatalog: document.querySelector("#import-mhtml-catalog"),
  prefixCatalogStatus: document.querySelector("#prefix-catalog-status"),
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
  requestGcGeneCount: document.querySelector("#request-gc-gene-count"),
  requestGcProductCount: document.querySelector("#request-gc-product-count"),
  requestGcWebCount: document.querySelector("#request-gc-web-count"),
  requestGcCountPreview: document.querySelector("#request-gc-count-preview"),
  requestGcSavedLinks: document.querySelector("#request-gc-saved-links"),
  refreshResearchLinks: document.querySelector("#refresh-research-links"),
  runGeneCopoeiaSearch: document.querySelector("#run-genecopoeia-search"),
  copyGeneCopoeiaCaptureHelper: document.querySelector("#copy-gc-capture-helper"),
  requestLoadSavedMhtmlCaptures: document.querySelector("#request-load-saved-mhtml-captures"),
  requestImportMhtmlCatalog: document.querySelector("#request-import-mhtml-catalog"),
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
  migrateReusableGeneCopoeiaSearches();
  applyCustomDatabase();
  applyGeneCopoeiaPrefixCatalogs();
  backfillGeneCopoeiaAvailabilityProductsFromSavedRequests();
  seedFilters();
  updatePrefixCatalogStatus();
  applyUrlStateToControls();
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

function migrateReusableGeneCopoeiaSearches() {
  let changed = false;
  state.requests.forEach((request) => {
    const symbol = canonicalGeneSymbol(request.gene || request.enteredGene || "");
    const urls = request.sourceUrls || [];
    const hasGeneCopoeiaSearch = urls.some(isGeneCopoeiaSearchUrl);
    if (!symbol || !hasGeneCopoeiaSearch) return;
    const productQuery = request.productQuery || "";
    const productType = request.productType || "All";
    const id = geneCopoeiaSearchKey(symbol, productQuery, productType);
    if (state.geneCopoeiaSearches.some((search) => search.id === id)) return;
    state.geneCopoeiaSearches.push(
      buildGeneCopoeiaSearchRecord({
        symbol,
        productQuery,
        productType,
        disease: request.disease,
        counts: geneCopoeiaCountsFromRequest(request)
      })
    );
    changed = true;
  });
  if (changed) saveGeneCopoeiaSearches();
}

function migrateLegacyGeneCopoeiaSearchUrl(url) {
  try {
    const parsed = new URL(url);
    const term = parsed.searchParams.get("s") || "";
    if (
      parsed.hostname.includes("genecopoeia.com") &&
      parsed.pathname.includes("/product/search3/") &&
      parsed.searchParams.get("search_type") === "1" &&
      isLikelyGeneSymbol(term)
    ) {
      parsed.searchParams.set("search_type", "4");
      return parsed.toString();
    }
  } catch {
    return url;
  }
  return url;
}

function readUrlState() {
  if (typeof window === "undefined") return {};
  let params = new URLSearchParams(window.location.search || "");
  if (!Array.from(params.keys()).length && window.location.hash?.startsWith("#?")) {
    params = new URLSearchParams(window.location.hash.slice(2));
  }

  const urlState = {};
  if (params.has("q")) urlState.query = params.get("q") || "";

  const type = urlOption(params.get("type"), ["all", "gene", "disease", "product", "catalogPage", "opportunity", "customGene"]);
  if (type) urlState.type = type;

  ["area", "productType", "species", "availability"].forEach((key) => {
    if (params.has(key)) urlState[key] = params.get(key) || "all";
  });

  const evidenceMin = urlNonNegativeNumber(params.get("evidenceMin"));
  if (evidenceMin !== null) urlState.evidenceMin = evidenceMin;

  const view = urlOption(params.get("view"), ["cards", "table"]);
  if (view) urlState.view = view;

  const resultPage = urlPositiveInteger(params.get("page"));
  if (resultPage) urlState.resultPage = resultPage;

  const resultPageSize = urlPageSize(params.get("pageSize"));
  if (resultPageSize !== null) urlState.resultPageSize = resultPageSize;

  const selectedType = urlOption(params.get("selectedType"), ["gene", "disease", "product", "catalogPage", "opportunity", "customGene"]);
  const selectedId = params.get("selectedId");
  if (selectedType && selectedId) urlState.selected = { type: selectedType, id: selectedId };

  const sortKey = urlOption(params.get("sortKey"), ["catalog", "name", "gene", "type", "species", "vector", "availability", "product", "format", "accession", "geneAliases", "description"]);
  if (sortKey) {
    urlState.sort = {
      key: sortKey,
      direction: urlOption(params.get("sortDir"), ["asc", "desc"]) || "asc"
    };
  }

  const productRecordSource = urlOption(params.get("records"), ["all", "products", "catalogPages", "externalGeneSearch", "prefixCatalogs", "geneTabRows"]);
  if (productRecordSource) urlState.productRecordSource = productRecordSource;

  const productTablePage = urlPositiveInteger(params.get("productPage"));
  if (productTablePage) urlState.productTablePage = productTablePage;

  const productTablePageSize = urlPageSize(params.get("productPageSize"));
  if (productTablePageSize !== null) urlState.productTablePageSize = productTablePageSize;

  return urlState;
}

function urlOption(value, allowed) {
  return allowed.includes(value) ? value : null;
}

function urlPositiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function urlNonNegativeNumber(value) {
  if (value === null) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function urlPageSize(value) {
  if (value === "all") return "all";
  return urlPositiveInteger(value);
}

function applyUrlStateToControls() {
  els.search.value = state.query;
  setSelectValue(els.typeFilter, state.type);
  setSelectValue(els.areaFilter, state.area);
  setSelectValue(els.productTypeFilter, state.productType);
  setSelectValue(els.speciesFilter, state.species);
  setSelectValue(els.evidenceFilter, state.evidenceMin);
  setSelectValue(els.availabilityFilter, state.availability);
  setSelectValue(els.resultPageSize, state.resultPageSize);
  setSelectValue(els.productRecordSource, state.productRecordSource);
  setSelectValue(els.productPageSize, state.productTablePageSize);
  document.querySelectorAll(".segment").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === state.view);
  });
}

function setSelectValue(select, value) {
  if (!select) return;
  const normalized = String(value ?? "");
  if (normalized && !Array.from(select.options).some((option) => option.value === normalized)) {
    ensureSelectOption(select, normalized);
  }
  select.value = normalized;
}

function syncUrlState() {
  if (typeof window === "undefined" || !window.history?.replaceState) return;
  const params = buildUrlStateParams();
  const queryString = params.toString();
  const nextUrl = `${window.location.pathname}${queryString ? `?${queryString}` : ""}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, "", nextUrl);
  }
}

function buildUrlStateParams() {
  const params = new URLSearchParams();
  setUrlParam(params, "q", state.query, "");
  setUrlParam(params, "type", state.type, "all");
  setUrlParam(params, "area", state.area, "all");
  setUrlParam(params, "productType", state.productType, "all");
  setUrlParam(params, "species", state.species, "all");
  setUrlParam(params, "evidenceMin", state.evidenceMin, 0);
  setUrlParam(params, "availability", state.availability, "all");
  setUrlParam(params, "view", state.view, "cards");
  setUrlParam(params, "page", state.resultPage, 1);
  setUrlParam(params, "pageSize", state.resultPageSize, 10);
  if (state.selected?.type && state.selected?.id) {
    params.set("selectedType", state.selected.type);
    params.set("selectedId", state.selected.id);
  }
  setUrlParam(params, "sortKey", state.sort.key, "catalog");
  setUrlParam(params, "sortDir", state.sort.direction, "asc");
  setUrlParam(params, "records", state.productRecordSource, "all");
  setUrlParam(params, "productPage", state.productTablePage, 1);
  setUrlParam(params, "productPageSize", state.productTablePageSize, 25);
  return params;
}

function setUrlParam(params, key, value, defaultValue) {
  if (value === undefined || value === null) return;
  if (String(value) !== String(defaultValue)) params.set(key, String(value));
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
    scheduleSearchRender();
  });
  els.runSearch.addEventListener("click", () => {
    flushSearchRender();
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
      flushSearchRender();
    });
  });

  els.evidenceFilter.addEventListener("change", () => {
    state.evidenceMin = Number(els.evidenceFilter.value);
    flushSearchRender();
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
  els.copyGeneCopoeiaCaptureHelper?.addEventListener("click", copyGeneCopoeiaCaptureHelperForRequest);
  els.requestLoadSavedMhtmlCaptures?.addEventListener("click", loadSavedGeneCopoeiaMhtmlCapturesForRequest);
  els.collectResearch.addEventListener("click", collectResearchEvidence);
  els.collectStructure.addEventListener("click", () => collectStructureEvidence("request"));
  els.searchProductUse.addEventListener("click", searchProductUsePublications);
  [els.requestGene, els.requestDisease, els.requestProductQuery].forEach((input) => input.addEventListener("input", updateResearchLinks));
  els.requestProductType.addEventListener("change", updateResearchLinks);
  [els.requestGcGeneCount, els.requestGcProductCount, els.requestGcWebCount].filter(Boolean).forEach((input) =>
    input.addEventListener("input", () => {
      updateGeneCopoeiaCountPreview();
      syncGeneCopoeiaSavedSearchCounts();
    })
  );
  els.exportProducts.addEventListener("click", () =>
    exportCsv("products.csv", productRecordsForTable({ paginate: false }).map(exportProductRecord))
  );
  els.downloadPrefixCatalogs?.addEventListener("click", downloadGeneCopoeiaPrefixCatalogs);
  els.importMhtmlCatalog?.addEventListener("change", importGeneCopoeiaMhtmlCatalogFile);
  els.requestImportMhtmlCatalog?.addEventListener("change", importGeneCopoeiaMhtmlForRequest);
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
  resetProductTablePage();
  render();
  renderProductTable();
}

function clearCustomFilter() {
  state.query = "";
  state.type = "all";
  els.search.value = "";
  els.typeFilter.value = "all";
  resetResultPage();
  resetProductTablePage();
  render();
  renderProductTable();
}

function handlePublicationDeleteClick(event) {
  const button = event.target.closest("[data-delete-pmid]");
  if (!button) return;
  removeProductUsePublication(button.dataset.deletePmid);
}

function render() {
  const renderContext = { products: allProductsForSearch() };
  renderContext.opportunities = buildOpportunities(renderContext.products);
  const items = getFilteredResults(renderContext);
  const pageItems = renderResultsPage(items);
  els.resultSummary.textContent =
    state.type === "customGene"
      ? `${items.length} newly added gene entries saved in this browser.`
      : `${items.length} ranked matches across genes, diseases, products, catalog pages, and development opportunities.`;

  renderOpportunities(renderContext.opportunities);
  updateMetrics(renderContext.opportunities, renderContext.products);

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
  syncUrlState();
}

function getFilteredResults(context = {}) {
  const query = normalize(state.query);
  const productSource = context.products || allProductsForSearch();
  const products = productSource.filter(productPassesFilters).map((product) => resultFromProduct(product, query));
  const pages = catalogPages().filter(catalogPagePassesFilters).map((page) => resultFromCatalogPage(page, query));
  const genes = portalData.genes.filter(genePassesFilters).map((gene) => resultFromGene(gene, query));
  const diseases = portalData.diseases.filter(diseasePassesFilters).map((disease) => resultFromDisease(disease, query));
  const opportunitySource = context.opportunities || buildOpportunities();
  const opportunities = opportunitySource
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
  const diseases = (product.diseaseTags || []).map(getDisease).filter(Boolean);
  const evidenceScore = product.downloadedPrefixCatalog ? 0 : maxEvidenceForGene(product.gene);
  const prefixCatalogContext = Boolean(product.downloadedPrefixCatalog);
  return (
    (state.area === "all" || diseases.some((disease) => disease.area === state.area) || prefixCatalogContext) &&
    (state.productType === "all" || product.type === state.productType) &&
    (state.species === "all" || product.species === state.species) &&
    (state.availability === "all" || product.availability === state.availability) &&
    (prefixCatalogContext || evidenceScore >= state.evidenceMin)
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
  const diseaseNames = (product.diseaseTags || []).map((id) => getDisease(id)?.name).filter(Boolean);
  const evidence = product.downloadedPrefixCatalog ? 0 : maxEvidenceForGene(product.gene);
  const geneTerms = geneSearchTermsForTarget(product);
  const geneTabRecord = product.downloadedPrefixCatalog && product.catalogPrefix === "Gene tab";
  const displayProduct = product.product || product.delivery || product.type;
  const displayFormat = product.format || product.vector;
  return {
    id: product.productId,
    type: "product",
    title: geneTabRecord ? [product.gene, displayProduct, displayFormat].filter(Boolean).join(" | ") : product.name,
    subtitle: geneTabRecord
      ? [product.catalog, product.accession, product.species].filter(Boolean).join(" | ")
      : `${product.catalog} | ${product.type} | ${product.gene}`,
    meta: geneTabRecord
      ? unique([product.availability, "Gene tab", product.type, displayProduct].filter(Boolean)).slice(0, 4)
      : [product.species, product.availability, product.downloadedPrefixCatalog ? product.catalogPrefix : `Evidence ${evidence}`],
    rank: rankText({ ...product, geneTerms }, query) + evidence + (product.availability === "In stock" ? 8 : 0) + (product.downloadedPrefixCatalog ? 4 : 0),
    matchText: normalize([
      product.catalog,
      product.productId,
      product.name,
      product.gene,
      product.accession,
      product.description,
      product.product,
      product.format,
      ...(product.geneAliases || []),
      ...(product.searchTerms || []),
      geneTerms.join(" "),
      product.type,
      product.species,
      product.vector,
      product.delivery,
      product.assay,
      product.availability,
      (product.docs || []).join(" "),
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
  if (state.type === "customGene" && type === "gene") {
    resetProductTablePage();
    renderProductTable();
  }
  syncUrlState();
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
  const detailDiseaseName = geneDetailDiseaseName(gene.symbol, evidence);
  els.detailTitle.textContent = `${gene.symbol}: ${gene.name}`;
  els.detailSubtitle.textContent = gene.summary;
  els.detailContent.innerHTML = `
    <div class="identity-grid">
      ${detailStat("HGNC", gene.identifiers.hgnc)}
      ${detailStat("NCBI Gene", gene.identifiers.entrez)}
      ${detailStat("Ensembl", gene.identifiers.ensembl)}
      ${detailStat("Aliases", gene.aliases.join(", "))}
    </div>
    ${renderGeneDetailActionBar(gene, customGene, detailDiseaseName)}
    ${renderGeneEvidenceCollectionPanel(gene, evidence, detailDiseaseName)}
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
    <div class="stack scrollable-result-panel local-product-list">${
      products.length ? products.map(renderProductMini).join("") : `<p>No mapped products yet.</p>`
    }</div>
    <h3>GeneCopoeia external catalog search</h3>
    ${renderGeneCopoeiaExternalCatalogPanel(gene.symbol)}
    <h3 id="${escapeHtml(productOpportunityAnchor(gene.symbol).slice(1))}">Product-in-Progress</h3>
    ${renderProductOpportunityChips(gene.symbol, gaps)}
  `;
  wireDetailActions();
  wireStructureActions();
  wireDeleteActions();
}

function renderGeneDetailActionBar(gene, customGene, diseaseName = "") {
  return `
    <div class="gene-detail-action-bar">
      <div>
        <strong>${escapeHtml(gene.symbol)} workspace</strong>
        <span>Collect evidence, review structures, request products, and ask the assistant from this scrollable gene panel.</span>
      </div>
      <div class="gene-detail-actions">
        <button class="secondary-button small-button" data-collect-evidence-gene="${escapeHtml(gene.symbol)}" data-evidence-disease="${escapeHtml(
          diseaseName
        )}" type="button">Collect evidence</button>
        <button class="secondary-button small-button" data-structure-gene="${escapeHtml(gene.symbol)}" type="button">Collect structure</button>
        <button class="primary-button small-button" data-request-gene="${escapeHtml(gene.symbol)}" data-request-disease="${escapeHtml(
          diseaseName
        )}" type="button">Request new product</button>
        <button class="secondary-button small-button" data-assistant-query="What should GeneCopoeia develop next for ${escapeHtml(
          gene.symbol
        )}?" type="button">Ask assistant</button>
        ${
          customGene
            ? `<button class="danger-button small-button" data-delete-gene="${escapeHtml(gene.symbol)}" type="button">Delete gene entry</button>`
            : `<button class="danger-button small-button" type="button" disabled title="Seed catalog genes are protected">Seed gene protected</button>`
        }
      </div>
    </div>
  `;
}

function renderGeneEvidenceCollectionPanel(gene, evidence, diseaseName = "") {
  const savedResearch = detailResearchForGene(gene.symbol);
  const status = savedResearch
    ? `Evidence collected for ${gene.symbol}${savedResearch.disease ? ` in ${savedResearch.disease}` : ""}.`
    : diseaseName
      ? `Ready to collect disease evidence for ${gene.symbol} in ${diseaseName}.`
      : `No disease context is selected yet. Use Request new product to add a disease, then collect evidence.`;
  return `
    <h3>Disease evidence intelligence</h3>
    <div class="structure-panel gene-evidence-panel">
      <div class="form-section-header">
        <span class="muted">Collect public disease-gene evidence and save it into a product-development request.</span>
        <button class="primary-button small-button" data-collect-evidence-gene="${escapeHtml(gene.symbol)}" data-evidence-disease="${escapeHtml(
          diseaseName
        )}" type="button">Collect evidence</button>
      </div>
      <div class="muted" data-detail-evidence-status="${escapeHtml(gene.symbol)}">${escapeHtml(status)}</div>
      <div class="research-results scrollable-result-panel collected-evidence-summary-panel" data-detail-evidence-results="${escapeHtml(
        gene.symbol
      )}">
        ${savedResearch ? renderResearchSummary(savedResearch) : ""}
      </div>
    </div>
  `;
}

function geneDetailDiseaseName(symbol, evidence = evidenceForGene(symbol)) {
  const savedRequest = requestsForGene(symbol).find((request) => request.disease);
  if (savedRequest?.disease) return savedRequest.disease;
  const topEvidence = [...evidence].sort((a, b) => b.score - a.score)[0];
  return topEvidence ? getDisease(topEvidence.disease)?.name || topEvidence.disease : "";
}

function detailResearchForGene(symbol) {
  const cached = state.detailResearchCache[symbol];
  if (cached) return cached;
  return requestsForGene(symbol).find((request) => request.aiResearch)?.aiResearch || null;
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
  if (!product) {
    renderEmptyDetail();
    return;
  }
  const diseaseNames = (product.diseaseTags || []).map((tag) => getDisease(tag)?.name).filter(Boolean);
  const evidence = product.downloadedPrefixCatalog ? [] : evidenceForGene(product.gene).sort((a, b) => b.score - a.score);
  const catalogLinks = getGeneCopoeiaCatalogLinks(product);
  const geneTerms = geneSearchTermsForTarget(product);
  els.detailTitle.textContent = product.name;
  els.detailSubtitle.textContent = `${product.catalog} | ${product.type}`;
  els.detailContent.innerHTML = `
    <div class="identity-grid">
      ${detailStat("Gene", product.gene)}
      ${detailStat("Symbol / alias", geneTerms.join(", "))}
      ${product.accession ? detailStat("Accession", product.accession) : ""}
      ${detailStat("Species", product.species)}
      ${detailStat("Vector", product.vector)}
      ${detailStat("Availability", product.availability)}
    </div>
    <h3>Product context</h3>
    <p>${escapeHtml(product.assay)} product using ${escapeHtml(product.delivery)} delivery. Disease tags: ${escapeHtml(diseaseNames.join(", ") || "none assigned")}. ${
      product.downloadedPrefixCatalog ? "This catalog record was downloaded into browser local storage from GeneCopoeia catalog crawler sources." : ""
    }</p>
    <h3>Documentation</h3>
    <div class="chip-row">${(product.docs || []).map((doc) => `<span class="chip">${escapeHtml(doc)}</span>`).join("")}</div>
    <h3>GeneCopoeia catalog</h3>
    ${renderCatalogLinks(catalogLinks)}
    <h3>Evidence linked to ${product.gene}</h3>
    <div class="stack scrollable-result-panel evidence-result-list">${
      evidence.length ? evidence.map(renderEvidenceCard).join("") : `<div class="empty-state">No disease evidence is assigned to this catalog-only record yet.</div>`
    }</div>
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
    ${opportunity.researchSummary ? `<h3>AI research summary</h3><p class="collected-summary-text">${escapeHtml(opportunity.researchSummary)}</p>` : ""}
    ${opportunity.researchFindings?.length ? `<h3>Collected findings</h3>${renderFindingCards(opportunity.researchFindings)}` : ""}
    ${opportunity.structureSummary ? `<h3>Structure summary</h3><p>${escapeHtml(opportunity.structureSummary)}</p>` : ""}
    ${opportunity.structureData ? renderStructureSummary(opportunity.structureData) : ""}
    ${opportunity.productUseSummary ? `<h3>GeneCopoeia product-use publications</h3><p>${escapeHtml(opportunity.productUseSummary)}</p>` : ""}
    ${opportunity.productUsePublications?.length ? renderPublicationCards(opportunity.productUsePublications, { removable: true }) : ""}
    ${opportunity.evidenceDetails ? `<h3>Added evidence details</h3><p class="collected-summary-text">${escapeHtml(opportunity.evidenceDetails)}</p>` : ""}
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
  const hasCounts = externalCatalog && [externalCatalog.geneCount, externalCatalog.productCount, externalCatalog.webCount].some((count) => count !== null && count !== undefined);
  const summary = externalCatalog
    ? hasCounts
      ? "Reported GeneCopoeia tab counts are treated as external catalog availability until exact product IDs are curated into the local database."
      : "Saved GeneCopoeia tab links are treated as product-family search candidates until tab counts or exact product rows are curated."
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
    ${externalCatalog ? `<p class="muted">${escapeHtml(geneCopoeiaManualCountStatus(externalCatalog))}</p>` : ""}
    ${externalCatalog?.reusableSearches?.length ? renderGeneCopoeiaSavedSearchBundleList(externalCatalog.reusableSearches) : ""}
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
  const capturedAnchor = productOpportunityAnchor(externalCatalog.symbol);
  return `
    <div class="external-tab-links">
      ${geneCopoeiaExternalSearchLinks(externalCatalog.symbol, externalCatalog)
        .filter((link) => link.tab)
        .map(
          (link) => `
            <a class="external-tab-link" href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">
              <strong>${escapeHtml(link.label)}</strong>
              <span>${escapeHtml(link.hint)}</span>
            </a>`
        )
        .join("")}
      ${
        hasCapturedData
          ? `<a class="external-tab-link captured-tab-link" href="${escapeHtml(capturedAnchor)}">
              <strong>Captured result data</strong>
              <span>Shown with product opportunities below</span>
            </a>`
          : ""
      }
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

function productOpportunityAnchor(symbol) {
  return `#product-opportunities-${slug(symbol)}`;
}

function renderProductOpportunityChips(symbol, gaps) {
  const rows = productInProgressRows(symbol, gaps);
  return `
    <div class="product-progress-grid">
      ${rows.map(renderProductInProgressItem).join("")}
    </div>
  `;
}

function productInProgressRows(symbol, gaps = []) {
  const geneTabGroups = geneCopoeiaGeneTabProductFormatCounts(symbol);
  if (geneTabGroups.length) {
    const missingRows = missingProductInProgressRowsFromGeneTabGroups(geneTabGroups, gaps);
    return [...geneTabGroups, ...missingRows];
  }

  const products = productsForGene(symbol);
  const capturedItems = geneCopoeiaCapturedOpportunityItems(symbol);
  const normalizedGaps = new Set(gaps.map(normalize));
  return PRODUCT_IN_PROGRESS_TYPES.map((type) => {
    const productMatches = products.filter((product) => productMatchesProductInProgressType(product, type));
    const capturedMatches = capturedItems.filter((item) => textMatchesProductInProgressType([item.label, item.evidence, item.source].join(" "), type));
    const count = productMatches.length + capturedMatches.length;
    const primaryProduct = productMatches[0] || null;
    const primaryCapture = capturedMatches[0] || null;
    const fallbackMissing = normalizedGaps.has(normalize(type.label));
    return {
      label: type.label,
      available: count > 0,
      count,
      url: primaryProduct ? productInProgressProductUrl(primaryProduct) : primaryCapture?.url || "",
      source: productInProgressSourceText(primaryProduct, primaryCapture, fallbackMissing)
    };
  });
}

function geneCopoeiaGeneTabProductFormatCounts(symbol) {
  const grouped = new Map();
  productsForGene(symbol)
    .filter((product) => product.downloadedPrefixCatalog && product.catalogPrefix === "Gene tab" && !product.virtualGeneCopoeiaExternalProduct)
    .forEach((product) => {
      const productName = normalizeWhitespace(product.product || product.delivery || product.type || "GeneCopoeia product");
      const formatName = normalizeWhitespace(product.format || product.vector || "catalog format");
      const label = [productName, formatName].filter(Boolean).join(" + ");
      const key = normalize(label);
      const existing = grouped.get(key) || {
        label,
        available: true,
        count: 0,
        url: "",
        source: "",
        catalogs: []
      };
      existing.count += 1;
      existing.url ||= productInProgressProductUrl(product);
      existing.catalogs.push(product.catalog || product.productId || "");
      grouped.set(key, existing);
    });

  return [...grouped.values()]
    .map((group) => ({
      ...group,
      countLabel: `${group.count} saved Gene-tab row${group.count === 1 ? "" : "s"}`,
      source: `${group.count} row${group.count === 1 ? "" : "s"} in saved Gene-tab table${
        group.catalogs.length ? `; examples: ${unique(group.catalogs).slice(0, 3).join(", ")}` : ""
      }`
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function missingProductInProgressRowsFromGeneTabGroups(geneTabGroups, gaps = []) {
  const groupedText = normalize(geneTabGroups.map((group) => group.label).join(" "));
  const normalizedGaps = new Set(gaps.map(normalize));
  return PRODUCT_IN_PROGRESS_TYPES.filter((type) => !textMatchesProductInProgressType(groupedText, type)).map((type) => ({
    label: type.label,
    available: false,
    count: 0,
    url: "",
    source: normalizedGaps.has(normalize(type.label)) ? "Current missing product opportunity" : "No saved Gene-tab Product + Format rows"
  }));
}

function renderProductInProgressItem(item) {
  const statusText = item.available
    ? item.countLabel || `${item.count} existing entr${item.count === 1 ? "y" : "ies"}`
    : "Not found in local catalog";
  const content = `
    <strong>${escapeHtml(item.label)}</strong>
    <span>${escapeHtml(statusText)}</span>
    <small>${escapeHtml(item.source)}</small>
  `;
  if (item.available && item.url) {
    return `<a class="product-progress-item available" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">${content}</a>`;
  }
  return `<div class="product-progress-item ${item.available ? "available" : "missing"}">${content}</div>`;
}

function productMatchesProductInProgressType(product, type) {
  const text = productInProgressSearchText(product);
  if (type.label === "miRNA" && textMatchesProductInProgressType(text, { terms: ["mirna target"] })) return false;
  return textMatchesProductInProgressType(text, type);
}

function productInProgressSearchText(product) {
  return normalize(
    [
      product.name,
      product.catalog,
      product.productId,
      product.type,
      product.product,
      product.format,
      product.vector,
      product.delivery,
      product.assay,
      product.description,
      product.catalogPrefix,
      product.sourceUrl,
      product.catalogUrl,
      ...(product.docs || []),
      ...(product.searchTerms || [])
    ].join(" ")
  );
}

function textMatchesProductInProgressType(text, type) {
  const normalizedText = normalize(text);
  return type.terms.some((term) => normalizedContainsTerm(normalizedText, term) || normalizedText.includes(normalize(term)));
}

function productInProgressProductUrl(product) {
  return product.productUrl || product.catalogUrl || product.sourceUrl || getGeneCopoeiaProductIdSearchUrl(product.catalog) || getGeneCopoeiaCatalogUrl(product);
}

function productInProgressSourceText(product, capturedItem, fallbackMissing) {
  if (product) {
    return [product.catalog, product.product || product.type, product.format || product.vector]
      .filter(Boolean)
      .join(" | ");
  }
  if (capturedItem) return capturedItem.source || capturedItem.evidence || "Captured GeneCopoeia availability evidence";
  return fallbackMissing ? "Current missing product opportunity" : "Product-in-progress candidate";
}

function geneCopoeiaCapturedOpportunityItems(symbol) {
  const externalCatalog = geneCopoeiaExternalHitForGene(symbol);
  if (!externalCatalog?.productFamilies?.length) return [];
  const items = externalCatalog.productFamilies.map((family) => ({
    label: family.label || "GeneCopoeia captured product evidence",
    evidence: family.evidence || "",
    source: family.source || externalCatalog.note || "GeneCopoeia captured evidence",
    url: family.url || externalCatalog.geneUrl || getGeneCopoeiaGeneSearchUrl(symbol)
  }));
  const seen = new Set();
  return items.filter((item) => {
    const key = normalize([item.label, item.url].join(" "));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function detailStat(label, value) {
  return `<div class="detail-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong></div>`;
}

function renderOpportunities(opportunitySource = buildOpportunities()) {
  const opportunities = opportunitySource.slice(0, 8);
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
    syncUrlState();
    return;
  }

  if (shouldRenderGeneCopoeiaGeneTabTable(records)) {
    renderGeneCopoeiaGeneTabTable(records);
    syncUrlState();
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
                <td>
                  <a class="catalog-link" href="${escapeHtml(record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.catalog)}</a>
                  ${
                    record.accession
                      ? `<a class="record-kind catalog-link" href="${escapeHtml(record.accessionUrl || record.url)}" target="_blank" rel="noreferrer">Accession: ${escapeHtml(record.accession)}</a>`
                      : ""
                  }
                </td>
                <td>
                  <a class="catalog-link strong-link" href="${escapeHtml(record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.name)}</a>
                  <span class="record-kind">${escapeHtml(record.recordLabel)}</span>
                  ${record.description ? `<span class="record-kind">${escapeHtml(record.description)}</span>` : ""}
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

  wireProductTableInteractions();
  syncUrlState();
}

function shouldRenderGeneCopoeiaGeneTabTable(records) {
  if (!records.length) return false;
  const geneTabRows = records.filter((record) => record.recordKind === "product" && record.catalogPrefix === "Gene tab");
  if (!geneTabRows.length) return false;
  return geneTabRows.length === records.length;
}

function renderGeneCopoeiaGeneTabTable(records) {
  els.productTable.innerHTML = `
    <table>
      <thead>
        <tr>
          ${[
            ["product", "Product"],
            ["format", "Format"],
            ["catalog", "Product ID"],
            ["accession", "Accession"],
            ["gene", "Symbol"],
            ["geneAliases", "Alias"],
            ["species", "Species"],
            ["description", "Description"]
          ]
            .map(([key, label]) => `<th><button data-sort="${key}" type="button">${label}</button></th>`)
            .join("")}
        </tr>
      </thead>
      <tbody>
        ${records
          .map(
            (record) => `
              <tr data-record-kind="${record.recordKind}" data-record-id="${record.rowId}" data-record-gene="${escapeHtml(record.gene || "")}">
                <td>${escapeHtml(record.product || record.delivery || "")}</td>
                <td>${escapeHtml(record.format || record.vector || "")}</td>
                <td><a class="catalog-link" href="${escapeHtml(record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.catalog)}</a></td>
                <td>${
                  record.accession
                    ? `<a class="catalog-link" href="${escapeHtml(record.accessionUrl || record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.accession)}</a>`
                    : ""
                }</td>
                <td><a class="catalog-link" href="${escapeHtml(record.geneSearchUrl)}" target="_blank" rel="noreferrer">${escapeHtml(record.gene)}</a></td>
                <td>${escapeHtml(record.geneAliases || "")}</td>
                <td>${escapeHtml(record.species)}</td>
                <td class="gene-tab-description-cell">${escapeHtml(record.description || record.assay || "")}</td>
              </tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;

  wireProductTableInteractions();
}

function wireProductTableInteractions() {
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
  const allProducts = allProductsForSearch();
  const seedProducts = allProducts.filter((product) => !product.downloadedPrefixCatalog || product.virtualGeneCopoeiaExternalProduct);
  const savedPrefixProducts = allProducts.filter((product) => product.downloadedPrefixCatalog && !product.virtualGeneCopoeiaExternalProduct);
  const savedGeneTabProducts = savedPrefixProducts.filter((product) => product.catalogPrefix === "Gene tab");
  const selectedProducts =
    state.productRecordSource === "all"
      ? allProducts
      : state.productRecordSource === "products"
        ? seedProducts
        : state.productRecordSource === "prefixCatalogs"
          ? savedPrefixProducts
          : state.productRecordSource === "geneTabRows"
            ? savedGeneTabProducts
            : [];
  const filterContext = productTableFilterContext();
  const records = [
    ...selectedProducts.map(productRecordFromProduct),
    ...(state.productRecordSource === "all" || state.productRecordSource === "catalogPages" ? catalogPages().map(productRecordFromCatalogPage) : []),
    ...(state.productRecordSource === "all" || state.productRecordSource === "externalGeneSearch"
      ? externalGeneCopoeiaRecords().map(productRecordFromExternalGeneCopoeia)
      : [])
  ]
    .filter((record) => productRecordPassesFilters(record, filterContext))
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
  const aliases = unique([...geneTerms.slice(1), ...(product.geneAliases || []), ...(product.aliases || [])]);
  const virtualExternalProduct = Boolean(product.virtualGeneCopoeiaExternalProduct);
  const diseaseNames = (product.diseaseTags || []).map((id) => getDisease(id)?.name).filter(Boolean);
  return {
    ...product,
    rowId: product.productId,
    recordKind: virtualExternalProduct ? "geneCopoeiaAvailabilityProduct" : "product",
    recordLabel: virtualExternalProduct
      ? "GeneCopoeia Gene-tab availability"
      : product.downloadedPrefixCatalog
        ? "Saved GeneCopoeia catalog"
        : "Seed product",
    url: virtualExternalProduct ? product.catalogUrl || product.sourceUrl || getGeneCopoeiaGeneSearchUrl(product.gene) : getGeneCopoeiaCatalogUrl(product),
    geneSearchUrl: virtualExternalProduct
      ? product.geneSearchUrl || getGeneCopoeiaGeneSearchUrl(product.gene)
      : product.downloadedPrefixCatalog
        ? getGeneCopoeiaProductIdSearchUrl(product.catalog)
        : getGeneCopoeiaGeneSearchUrl(product),
    geneSearchLabel: virtualExternalProduct ? "Gene tab" : product.downloadedPrefixCatalog ? "Product ID search" : `Search ${product.gene}`,
    geneSearchLinks: virtualExternalProduct
      ? geneCopoeiaExternalSearchLinks(product.gene, geneCopoeiaExternalHitForGene(product.gene))
      : product.downloadedPrefixCatalog
      ? [{ label: product.catalog, term: product.catalog, url: getGeneCopoeiaProductIdSearchUrl(product.catalog) }]
      : getGeneCopoeiaGeneSearchLinks(product),
    geneAliases: aliases.join(", "),
    matchText: normalize([
      product.catalog,
      product.productId,
      product.name,
      product.gene,
      product.product,
      product.format,
      product.accession,
      product.description,
      ...(product.geneAliases || []),
      ...(product.searchTerms || []),
      geneTerms.join(" "),
      product.type,
      product.species,
      product.vector,
      product.delivery,
      product.assay,
      product.availability,
      (product.docs || []).join(" "),
      diseaseNames.join(" ")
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

function productTableFilterContext() {
  const query = productRecordSearchQuery();
  return {
    query,
    showCompleteLocalInventory: productTableShowsCompleteLocalInventory(query)
  };
}

function productRecordPassesFilters(record, context = productTableFilterContext()) {
  if (context.showCompleteLocalInventory) return true;
  if (!matchesQuery(record.matchText, context.query)) return false;
  if (record.recordKind === "product" || record.recordKind === "geneCopoeiaAvailabilityProduct") return productPassesFilters(record.rawProduct);
  if (record.recordKind === "externalGeneSearch") return externalGeneCopoeiaRecordPassesFilters(record);
  return catalogPagePassesFilters(record.rawPage);
}

function productTableShowsCompleteLocalInventory(query = productRecordSearchQuery()) {
  return (
    state.productRecordSource === "all" &&
    !query &&
    state.area === "all" &&
    state.productType === "all" &&
    state.species === "all" &&
    state.availability === "all" &&
    Number(state.evidenceMin) === 0
  );
}

function productRecordSearchQuery() {
  const normalizedQuery = normalize(state.query);
  const geneSymbol = geneSymbolFromSearchQuery(state.query);
  if (geneSymbol) return normalize(geneSymbol);
  if (normalizedQuery) return normalizedQuery;
  if (state.type === "customGene" && state.selected?.type === "gene") return normalize(state.selected.id);
  return "";
}

function geneSymbolFromSearchQuery(query) {
  const normalized = normalize(query);
  if (!normalized) return "";
  const gene = portalData.genes.find(
    (candidate) =>
      normalizedContainsTerm(normalized, candidate.symbol) ||
      candidate.aliases?.some((alias) => normalizedContainsTerm(normalized, alias))
  );
  return gene?.symbol || "";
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
      ? [
          { label: "Catalog", url: record.url },
          ...(record.accessionUrl ? [{ label: record.accession || "Accession", url: record.accessionUrl }] : []),
          ...record.geneSearchLinks.map((link) => ({ label: link.term, url: link.url }))
        ]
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
    product: record.product || record.delivery || "",
    format: record.format || record.vector || "",
    productId: record.catalog,
    internalRecordId: record.productId || "",
    accession: record.accession || "",
    accessionUrl: record.accessionUrl || "",
    description: record.description || record.assay || "",
    type: record.type,
    species: record.species,
    context: record.vector,
    availability: record.availability,
    catalogUrl: record.url,
    geneSearchUrl: record.geneSearchUrl,
    symbolAliasSearchUrls: record.geneSearchLinks?.map((link) => `${link.term || link.label}: ${link.url}`).join(" | ") || ""
  };
}

function buildOpportunities(products = allProductsForSearch()) {
  const productsForOpportunityGene = (symbol) => {
    const terms = geneSearchTermsForTarget(symbol);
    return products.filter((product) => productMatchesGene(product, terms));
  };
  const evidenceOpportunities = portalData.evidence.flatMap((evidence) => {
    const existingTypes = unique(productsForOpportunityGene(evidence.gene).map((product) => product.type));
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
                  (product.docs || []).join(", ")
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
  els.assistantAgentStatus.textContent = `AI agent searching live literature and biomedical sources for ${gene.symbol}${liveDiseaseQuery ? ` / ${liveDiseaseQuery}` : ""}...`;

  try {
    const local = collectAssistantLocalContext(gene.symbol, liveDiseaseQuery);
    const [research, structure, productUse, questionEvidence] = await Promise.all([
      runResearchEngine(gene.symbol, liveDiseaseQuery, productType),
      runStructureEngine(gene.symbol),
      runProductUsePublicationSearch({ gene: gene.symbol, disease: liveDiseaseQuery, productType }).catch(() => null),
      runQuestionEvidenceEngine(context, query).catch((error) => questionEvidenceFallback(context, error))
    ]);

    state.structureCache[gene.symbol] = structure;
    saveStructureCache();
    const questionAnswer = synthesizeQuestionAnswer({ query, context, local, research, structure, productUse, questionEvidence });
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
      questionEvidence,
      questionAnswer,
      summary: synthesizeAssistantAgentSummary({
        gene,
        diseaseName: liveDiseaseQuery,
        local,
        research,
        structure,
        productUse,
        productType,
        contextSource,
        questionAnswer,
        questionEvidence
      })
    };
    els.assistantAgentStatus.textContent = `AI agent search complete for ${gene.symbol}. Results were synthesized from the typed question, local records, and live public literature/biomedical adapters.`;
    renderAssistantAnswer();
  } catch (error) {
    const local = collectAssistantLocalContext(gene.symbol, liveDiseaseQuery);
    const questionAnswer = synthesizeQuestionAnswer({
      query,
      context,
      local,
      research: null,
      structure: state.structureCache[gene.symbol] || null,
      productUse: null,
      questionEvidence: null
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
      questionEvidence: null,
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
        questionAnswer,
        questionEvidence: null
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

async function runQuestionEvidenceEngine(context, query) {
  const queries = buildLiveQuestionQueries(context, query);
  const links = queries.flatMap((queryInfo) => [
    { label: `PubMed: ${queryInfo.label}`, url: `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(queryInfo.term)}` },
    { label: `Europe PMC: ${queryInfo.label}`, url: `https://europepmc.org/search?query=${encodeURIComponent(queryInfo.term)}` },
    { label: `OpenAlex: ${queryInfo.label}`, url: `https://openalex.org/works?page=1&filter=&search=${encodeURIComponent(queryInfo.term)}` }
  ]);
  links.push({ label: "Google web review", url: `https://www.google.com/search?q=${encodeURIComponent(queries[0].term)}` });

  const queryResults = await Promise.all(queries.map((queryInfo) => fetchLiveQuestionEvidenceForQuery(queryInfo)));
  const findings = rankQuestionEvidenceFindings(
    dedupeEvidenceFindings(queryResults.flatMap((result) => result.findings)),
    context,
    query
  ).slice(0, 12);
  return {
    queryUsed: queries[0].term,
    queries,
    findings,
    links,
    sourceUrls: unique([...links.map((link) => link.url), ...findings.map((finding) => finding.url)]),
    summary: findings.length
      ? `AI-mode search decomposed the question into ${queries.length} live query path(s) and ranked ${findings.length} source-backed signal(s) by relevance.`
      : `AI-mode search did not return source text for "${queries[0].term}".`,
    collectedAt: new Date().toISOString()
  };
}

async function fetchLiveQuestionEvidenceForQuery(queryInfo) {
  const [pubmed, europePmc, openAlex] = await Promise.all([
    fetchPubMedQuestionEvidence(queryInfo).catch((error) =>
      evidenceAdapterFallback("PubMed", `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(queryInfo.term)}`, error, queryInfo)
    ),
    fetchEuropePmcQuestionEvidence(queryInfo).catch((error) =>
      evidenceAdapterFallback("Europe PMC", `https://europepmc.org/search?query=${encodeURIComponent(queryInfo.term)}`, error, queryInfo)
    ),
    fetchOpenAlexQuestionEvidence(queryInfo).catch((error) =>
      evidenceAdapterFallback("OpenAlex", `https://openalex.org/works?page=1&filter=&search=${encodeURIComponent(queryInfo.term)}`, error, queryInfo)
    )
  ]);
  return { findings: [...pubmed.findings, ...europePmc.findings, ...openAlex.findings] };
}

function buildLiveQuestionQueries(context, query) {
  const raw = String(query || "").replace(/\s+/g, " ").trim();
  const gene = context.gene.symbol;
  const searchText = context.searchText || "";
  const disease = context.diseaseName || "";
  const productType = productTypeSearchTerm(context.productType);
  const normalized = normalize(query);
  const antibodyTerms = /\b(antibody|antibodies|igg|fc|immune complex|immune complexes|fab)\b/.test(normalized)
    ? "IgG Fc antibody immune complex binding"
    : "";

  const queryCandidates =
    context.questionIntent === "mechanism"
      ? [
          { label: "direct question", term: [gene, raw.replace(new RegExp(`\\b${escapeRegExp(gene)}\\b`, "gi"), "")].join(" ") },
          { label: "mechanism", term: [gene, searchText || "protein mechanism binding"].join(" ") },
          antibodyTerms ? { label: "antibody binding", term: [gene, antibodyTerms, "extracellular domain receptor"].join(" ") } : null,
          { label: "review", term: [gene, searchText || "mechanism", "review"].join(" ") }
        ]
      : [
          { label: "gene disease", term: [gene, disease || searchText || "disease association", "mutation biomarker pathway therapy"].join(" ") },
          { label: "product opportunity", term: [gene, disease || searchText || "disease", "clone protein antibody assay reagent"].join(" ") },
          productType ? { label: "product use", term: [gene, productType, disease, "assay reagent"].join(" ") } : null,
          { label: "review", term: [gene, disease || searchText || "biology", "review"].join(" ") }
        ];

  const seen = new Set();
  return queryCandidates
    .filter(Boolean)
    .map((candidate) => ({ ...candidate, term: candidate.term.replace(/\b(what|how|why|does|do|is|are|please|could|would)\b/gi, " ").replace(/\s+/g, " ").trim() }))
    .filter((candidate) => {
      const key = normalize(candidate.term);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 4);
}

function buildLiveQuestionSearchTerm(context, query) {
  const raw = String(query || "").trim();
  const gene = context.gene.symbol;
  if (context.questionIntent === "mechanism") {
    const searchText = context.searchText || "protein binding mechanism";
    return unique([gene, searchText, raw.replace(new RegExp(`\\b${escapeRegExp(gene)}\\b`, "gi"), "")])
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return unique([gene, context.diseaseName, context.productType, context.searchText || raw])
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchPubMedQuestionEvidence(queryInfo) {
  const queryUsed = typeof queryInfo === "string" ? queryInfo : queryInfo.term;
  const queryLabel = typeof queryInfo === "string" ? "question" : queryInfo.label;
  const search = await fetchPubMedSearch(queryUsed, 4);
  const publications = search.ids.length ? await fetchPubMedSummaries(search.ids) : [];
  return {
    findings: publications.map((publication) => ({
      source: "PubMed",
      title: cleanEvidenceText(publication.title),
      summary: cleanEvidenceText([publication.journal, publication.pubdate, publication.authors?.join(", ")].filter(Boolean).join(". ")),
      url: publication.url,
      evidenceType: "Literature",
      queryUsed,
      queryLabel,
      rawCitationCount: 0
    }))
  };
}

async function fetchEuropePmcQuestionEvidence(queryInfo) {
  const queryUsed = typeof queryInfo === "string" ? queryInfo : queryInfo.term;
  const queryLabel = typeof queryInfo === "string" ? "question" : queryInfo.label;
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(queryUsed)}&format=json&pageSize=5`;
  const data = await fetchJson(url);
  const results = data?.resultList?.result || [];
  return {
    findings: results.map((record) => ({
      source: "Europe PMC",
      title: cleanEvidenceText(record.title || `Europe PMC record ${record.id || ""}`),
      summary: cleanEvidenceText(record.abstractText || [record.journalTitle, record.pubYear, record.authorString].filter(Boolean).join(". ")),
      url: record.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${record.pmid}/` : record.doi ? `https://doi.org/${record.doi}` : `https://europepmc.org/article/${record.source || "MED"}/${record.id}`,
      evidenceType: `Literature${record.citedByCount ? `, cited ${record.citedByCount}` : ""}`,
      queryUsed,
      queryLabel,
      rawCitationCount: Number(record.citedByCount || 0)
    }))
  };
}

async function fetchOpenAlexQuestionEvidence(queryInfo) {
  const queryUsed = typeof queryInfo === "string" ? queryInfo : queryInfo.term;
  const queryLabel = typeof queryInfo === "string" ? "question" : queryInfo.label;
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(queryUsed)}&per-page=5`;
  const data = await fetchJson(url);
  const results = data?.results || [];
  return {
    findings: results.map((record) => ({
      source: "OpenAlex",
      title: cleanEvidenceText(record.title || record.display_name || "OpenAlex work"),
      summary: cleanEvidenceText(
        abstractFromOpenAlex(record.abstract_inverted_index) ||
          [record.primary_location?.source?.display_name, record.publication_year, `${record.cited_by_count || 0} citations`].filter(Boolean).join(". ")
      ),
      url: record.doi || record.primary_location?.landing_page_url || record.id,
      evidenceType: `Literature graph${record.cited_by_count ? `, cited ${record.cited_by_count}` : ""}`,
      queryUsed,
      queryLabel,
      rawCitationCount: Number(record.cited_by_count || 0)
    }))
  };
}

function abstractFromOpenAlex(invertedIndex) {
  if (!invertedIndex) return "";
  const words = [];
  Object.entries(invertedIndex).forEach(([word, positions]) => {
    positions.forEach((position) => {
      words[position] = word;
    });
  });
  return words.filter(Boolean).join(" ");
}

function evidenceAdapterFallback(source, url, error, queryInfo = null) {
  return {
    findings: [
      {
        source,
        title: `${source} live adapter unavailable`,
        summary: `The browser could not collect ${source} results directly${error?.message ? ` (${error.message})` : ""}. Use the source link for manual review.`,
        url,
        evidenceType: "Adapter fallback",
        queryUsed: queryInfo?.term || "",
        queryLabel: queryInfo?.label || "question",
        rawCitationCount: 0
      }
    ]
  };
}

function questionEvidenceFallback(context, error) {
  const queryUsed = buildLiveQuestionSearchTerm(context, context.searchText || context.gene.symbol);
  const url = `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(queryUsed)}`;
  return {
    queryUsed,
    findings: [
      {
        source: "Live question search",
        title: "Live question evidence unavailable",
        summary: `The app could not complete live question retrieval${error?.message ? ` (${error.message})` : ""}. Local records and other adapters may still be shown.`,
        url,
        evidenceType: "Adapter fallback"
      }
    ],
    links: [{ label: "PubMed question search", url }],
    sourceUrls: [url],
    summary: "Live question evidence was incomplete.",
    collectedAt: new Date().toISOString()
  };
}

function dedupeEvidenceFindings(findings) {
  const seen = new Set();
  return findings.filter((finding) => {
    const key = normalize(finding.url || finding.title);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function rankQuestionEvidenceFindings(findings, context, query) {
  const terms = questionRelevanceTerms(context, query);
  return findings
    .map((finding) => ({
      ...finding,
      relevanceScore: evidenceFindingScore(finding, terms, context)
    }))
    .sort((a, b) => b.relevanceScore - a.relevanceScore || (b.rawCitationCount || 0) - (a.rawCitationCount || 0));
}

function evidenceFindingScore(finding, terms, context) {
  const text = normalize([finding.title, finding.summary, finding.queryLabel].join(" "));
  const termScore = terms.reduce((score, term) => score + (text.includes(normalize(term)) ? 8 : 0), 0);
  const geneScore = text.includes(normalize(context.gene.symbol)) ? 22 : 0;
  const diseaseScore = context.diseaseName && text.includes(normalize(context.diseaseName)) ? 12 : 0;
  const intentScore = context.questionIntent === "mechanism" && /\b(mechanism|bind|binding|receptor|ligand|domain|complex|signal|pathway)\b/.test(text) ? 14 : 0;
  const sourceScore = finding.source === "PubMed" ? 10 : finding.source === "Europe PMC" ? 8 : finding.source === "OpenAlex" ? 5 : 2;
  const citationScore = Math.min(12, Math.log10((finding.rawCitationCount || 0) + 1) * 4);
  const fallbackPenalty = /adapter fallback|unavailable|no publication titles|no clinvar records/i.test(`${finding.evidenceType || ""} ${finding.title || ""}`) ? -80 : 0;
  return termScore + geneScore + diseaseScore + intentScore + sourceScore + citationScore + fallbackPenalty;
}

function questionRelevanceTerms(context, query) {
  const stopWords = new Set([
    "what",
    "which",
    "could",
    "should",
    "please",
    "search",
    "find",
    "show",
    "does",
    "how",
    "why",
    "the",
    "and",
    "or",
    "for",
    "with",
    "about",
    "from",
    "into",
    "that",
    "this",
    "gene",
    "product",
    "products",
    "available",
    "availability"
  ]);
  const rawTerms = [
    context.gene.symbol,
    context.diseaseName,
    context.searchText,
    context.productType,
    ...String(query || "")
      .split(/[^A-Za-z0-9-]+/)
      .map((term) => term.trim())
  ];
  return unique(
    rawTerms
      .filter((term) => term && term.length > 2)
      .filter((term) => !stopWords.has(normalize(term)))
  ).slice(0, 12);
}

function collectLiveQuestionSignals(questionEvidence, research) {
  return dedupeEvidenceFindings([...(questionEvidence?.findings || []), ...(research?.findings || [])])
    .filter((finding) => !/adapter fallback|unavailable|no publication titles|no clinvar records/i.test(`${finding.evidenceType || ""} ${finding.title || ""}`))
    .slice(0, 6)
    .map((finding) => {
      const title = truncateText(cleanEvidenceText(finding.title), 120);
      const summary = truncateText(cleanEvidenceText(finding.summary), 180);
      return `${finding.source}: ${title}${summary ? `. ${summary}` : ""}`;
    });
}

function cleanEvidenceText(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function truncateText(value, limit = 180) {
  const text = String(value || "").trim();
  return text.length > limit ? `${text.slice(0, limit - 1).trim()}...` : text;
}

function buildAiModeSynthesis({ query, context, local, research, structure, productUse, questionEvidence }) {
  const rankedFindings = (questionEvidence?.findings || [])
    .filter((finding) => !/adapter fallback|unavailable/i.test(`${finding.evidenceType || ""} ${finding.title || ""}`))
    .slice(0, 6);
  const topEvidence = rankedFindings.slice(0, 4).map((finding) => evidenceFindingTakeaway(finding));
  const gene = context.gene.symbol;
  const focus = context.diseaseName || context.searchText || context.productType || "the customer question";
  const structureClause = structure
    ? ` Structure data classify the target as ${structure.membraneClass.toLowerCase()}${structure.transmembraneDomains?.length ? ` with ${structure.transmembraneDomains.length} transmembrane region(s)` : ""}.`
    : "";
  const localClause = local.products.length
    ? ` Local GeneCopoeia coverage already includes ${local.products.length} mapped product record(s).`
    : local.externalCatalog
      ? ` Local product IDs are not fully curated, but GeneCopoeia tab availability is recorded.`
      : ` Local catalog coverage is still a gap.`;

  const answer =
    context.questionIntent === "mechanism"
      ? `${gene} was interpreted as a mechanism question about ${focus}. The most relevant live sources are ranked by overlap with the question, then combined with structure and product coverage. ${topEvidence[0] || "Live literature text was limited, so the generated source links should be reviewed manually."}${structureClause} ${localClause}`
      : `For ${gene}${context.diseaseName ? ` in ${context.diseaseName}` : ""}, the live evidence points to ${focus} as the main decision context. ${topEvidence[0] || "Live literature text was limited, so the generated source links should be reviewed manually."} ${localClause}${structureClause}`;

  return {
    answer: answer.replace(/\s+/g, " ").trim(),
    keyPoints: unique([
      ...topEvidence,
      research ? `Disease/product intelligence score: evidence ${research.evidenceScore}, opportunity ${research.opportunityScore}, stage ${research.stage}.` : "",
      structure ? `Structure intelligence: ${structure.membraneClass}; UniProt/AlphaFold links are included for domain-level review.` : "",
      productUse?.publications?.length ? `${productUse.publications.length} GeneCopoeia product-use publication candidate(s) were found and need methods-section confirmation.` : ""
    ]).filter(Boolean).slice(0, 6),
    evidenceInterpretation: buildEvidenceInterpretation(rankedFindings, context, research),
    productImplications: buildAiModeProductImplications(context, local, structure, research),
    nextChecks: buildAiModeNextChecks(context, rankedFindings, local)
  };
}

function evidenceFindingTakeaway(finding) {
  const title = truncateText(cleanEvidenceText(finding.title), 130);
  const summary = truncateText(cleanEvidenceText(finding.summary), 210);
  const query = finding.queryLabel ? ` [${finding.queryLabel}]` : "";
  return `${finding.source}${query}: ${title}${summary ? `. ${summary}` : ""}`;
}

function buildEvidenceInterpretation(findings, context, research) {
  if (!findings.length) {
    return [
      "The live adapters did not expose enough ranked source text for a confident interpretation; use the generated PubMed, Europe PMC, OpenAlex, and database links for manual review."
    ];
  }
  const sourceMix = unique(findings.map((finding) => finding.source)).join(", ");
  const queryMix = unique(findings.map((finding) => finding.queryLabel).filter(Boolean)).join(", ");
  return [
    `The answer is based on ${findings.length} ranked live finding(s) from ${sourceMix}${queryMix ? ` across ${queryMix} query paths` : ""}.`,
    context.questionIntent === "mechanism"
      ? "Mechanism questions are weighted toward titles/abstracts mentioning binding, receptor/ligand biology, domains, signaling, and pathway terms."
      : "Disease/product questions are weighted toward gene, disease, biomarker, pathway, assay, and review terms.",
    research ? `The separate disease-gene adapter returned evidence score ${research.evidenceScore} and ${research.findings.length} public/local finding(s).` : ""
  ].filter(Boolean);
}

function buildAiModeProductImplications(context, local, structure, research) {
  const implications = [];
  if (local.products.length) {
    implications.push(...local.products.slice(0, 3).map((product) => `${product.catalog}: keep as immediately searchable catalog coverage for ${product.type}.`));
  } else {
    implications.push(`Prioritize a curated GeneCopoeia catalog check for ${context.gene.symbol}; no exact local product record is mapped yet.`);
  }
  if (structure?.extracellularDomains?.length || structure?.transmembraneDomains?.length) {
    implications.push("Use UniProt/AlphaFold topology to decide whether clone, protein, antibody, extracellular-domain, or cell-model products are feasible.");
  }
  if (research?.productGaps?.length) {
    implications.push(`Product-gap candidates: ${research.productGaps.slice(0, 4).join(", ")}.`);
  }
  return implications.slice(0, 5);
}

function buildAiModeNextChecks(context, findings, local) {
  return [
    `Open the top PubMed/Europe PMC/OpenAlex sources and confirm the exact claim for ${context.gene.symbol}.`,
    local.products.length
      ? "Match the source-backed claim to existing GeneCopoeia catalog IDs, datasheets, and product pages."
      : "If no product exists, capture customer demand and exact assay format before adding a development request.",
    context.questionIntent === "mechanism"
      ? "Confirm ligand, domain, species, isoform, and assay system before using the mechanism as a product claim."
      : "Confirm disease context, sample type, species, and experimental application before ranking the opportunity.",
    findings.length ? `Prioritize the ${findings[0].source} source ranked highest by question relevance.` : ""
  ].filter(Boolean);
}

function synthesizeQuestionAnswer({ query, context, local, research, structure, productUse, questionEvidence }) {
  const normalized = normalize(query);
  const isAntibodyBindingQuestion =
    context.questionIntent === "mechanism" && /\b(antibody|igg|fc)\b/.test(normalized);

  if (context.gene.symbol === "FCGR2B" && isAntibodyBindingQuestion) {
    return buildFcgr2bAntibodyBindingAnswer({ query, context, research, structure, productUse, questionEvidence });
  }

  const liveSignals = collectLiveQuestionSignals(questionEvidence, research);
  const aiMode = buildAiModeSynthesis({ query, context, local, research, structure, productUse, questionEvidence });

  if (context.questionIntent === "mechanism") {
    return {
      title: `AI-mode mechanism answer for ${context.gene.symbol}`,
      answer: aiMode.answer,
      keyPoints: liveSignals.length
        ? aiMode.keyPoints
        : [
            "Use the live PubMed and NCBI Gene results to confirm the ligand, receptor domain, and cellular context.",
            "Use UniProt and AlphaFold results to confirm extracellular, transmembrane, and intracellular regions.",
            "Convert the mechanism into product requirements only after the binding format and assay system are clear."
          ],
      evidenceInterpretation: aiMode.evidenceInterpretation,
      productImplications: aiMode.productImplications.length ? aiMode.productImplications : mechanismProductImplications(context.gene.symbol, local, structure),
      nextChecks: aiMode.nextChecks,
      sources: questionAnswerSources(context, research, structure, productUse, [], questionEvidence)
    };
  }

  return {
    title: `AI-mode answer for ${context.gene.symbol}`,
    answer: aiMode.answer,
    keyPoints: aiMode.keyPoints.length
      ? aiMode.keyPoints
      : [
          local.products.length
            ? `${local.products.length} local product record(s) are mapped to ${context.gene.symbol}.`
            : "No local product record is mapped yet for this gene.",
          research ? `Live disease/evidence score: ${research.evidenceScore}.` : "No live evidence score was returned.",
          structure ? `Structure result: ${structure.membraneClass}.` : "No structure result was returned."
        ],
    evidenceInterpretation: aiMode.evidenceInterpretation,
    productImplications: aiMode.productImplications,
    nextChecks: aiMode.nextChecks,
    sources: questionAnswerSources(context, research, structure, productUse, [], questionEvidence)
  };
}

function buildFcgr2bAntibodyBindingAnswer({ context, research, structure, productUse, questionEvidence }) {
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
    evidenceInterpretation: buildEvidenceInterpretation(questionEvidence?.findings || [], context, research),
    productImplications: [
      "An anti-FCGR2B antibody detects or blocks the receptor; it is different from IgG Fc acting as the ligand for FCGR2B.",
      "Binding-assay products should pair FCGR2B extracellular-domain protein or FCGR2B-expressing cells with IgG Fc or immune-complex ligand formats.",
      "Good catalog opportunities include FCGR2B ORF/lentiviral/AAV expression clones, extracellular-domain protein, receptor-detection antibodies, and Fc/immune-complex assay support reagents.",
      "For product claims, curate the IgG subclass, species, receptor isoform, and assay format because Fc gamma receptor binding is context dependent."
    ],
    nextChecks: [
      "Confirm the IgG subclass, species, and immune-complex format used in the binding source.",
      "Match Fc-region binding claims to FCGR2B extracellular-domain reagents or FCGR2B-expressing cells.",
      "Separate receptor-detection antibody products from IgG Fc ligand/immune-complex assay products."
    ],
    sources: questionAnswerSources(context, research, structure, productUse, [
      { label: "NCBI Gene FCGR2B", url: "https://www.ncbi.nlm.nih.gov/gene/2213" },
      { label: "PubMed Fc gamma receptor binding", url: "https://pubmed.ncbi.nlm.nih.gov/?term=FCGR2B%20IgG%20Fc%20antibody%20binding" },
      { label: "GeneCopoeia FCGR2B gene search", url: getGeneCopoeiaGeneSearchUrl("FCGR2B") }
    ], questionEvidence)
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

function questionAnswerSources(context, research, structure, productUse, extraSources = [], questionEvidence = null) {
  const sourceObjects = [
    ...extraSources,
    ...(questionEvidence?.links || []).map((link) => ({ label: link.label, url: link.url })),
    ...(questionEvidence?.findings || []).map((finding) => ({ label: finding.source, url: finding.url })),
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
      ${renderAnswerList("Evidence interpretation", questionAnswer.evidenceInterpretation)}
      ${renderAnswerList("Product implications", questionAnswer.productImplications)}
      ${renderAnswerList("What to verify next", questionAnswer.nextChecks)}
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

function synthesizeAssistantAgentSummary({ gene, diseaseName, local, research, structure, productUse, productType, contextSource, questionAnswer, questionEvidence }) {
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
  const questionEvidenceText = questionEvidence?.findings?.length
    ? `${questionEvidence.findings.length} live question-matched literature/web evidence item(s) were retrieved.`
    : "No separate question-matched literature/web evidence was retrieved.";
  const productTypeText = productType ? ` Product type focus: ${productType}.` : "";
  const sourceText = contextSource ? ` Search context: ${contextSource}.` : "";
  const directAnswerText = questionAnswer?.title ? ` Direct answer generated: ${questionAnswer.title}.` : "";
  return `${gene.symbol}${diseaseName ? ` / ${diseaseName}` : ""}: ${productText} ${evidenceText} ${structureText} ${publicationText} ${questionEvidenceText}${productTypeText}${sourceText}${directAnswerText}`;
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
        <span class="chip">Question sources: ${agent.questionEvidence?.findings?.length || 0}</span>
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
      agent.questionEvidence?.findings?.length
        ? `<h3>Live question-matched literature</h3><p>${escapeHtml(agent.questionEvidence.summary || "")}</p>${renderFindingCards(agent.questionEvidence.findings)}`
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
        ...(agent.questionEvidence?.sourceUrls || []),
        ...(agent.research?.sourceUrls || []),
        ...(agent.structure?.sourceUrls || []),
        ...(agent.productUse?.sourceUrls || [])
      ])
    )}
  `;
}

function wireDetailActions() {
  els.detailContent.querySelectorAll("[data-collect-evidence-gene]").forEach((button) => {
    button.addEventListener("click", () => collectEvidenceFromGeneDetail(button.dataset.collectEvidenceGene, button.dataset.evidenceDisease));
  });
  els.detailContent.querySelectorAll("[data-request-gene], [data-request-disease]").forEach((button) => {
    button.addEventListener("click", () => {
      const opportunity = button.dataset.opportunityId
        ? buildOpportunities().find((candidate) => candidate.id === button.dataset.opportunityId)
        : null;
      const geneSymbol = button.dataset.requestGene || "";
      const detailResearch = geneSymbol ? detailResearchForGene(geneSymbol) : null;
      openRequestDialog({
        gene: geneSymbol,
        disease: button.dataset.requestDisease || "",
        productType: button.dataset.requestProduct || "All",
        evidenceDetails: opportunity?.evidenceDetails || opportunity?.researchSummary || (detailResearch ? formatResearchForEvidence(detailResearch) : ""),
        sourceUrls: opportunity?.sourceUrls || detailResearch?.sourceUrls || [],
        aiResearch: opportunityToResearch(opportunity) || detailResearch,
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

async function collectEvidenceFromGeneDetail(symbol, diseaseName = "") {
  const gene = canonicalGeneSymbol(symbol);
  const disease = diseaseName || geneDetailDiseaseName(gene);
  const statusEl = document.querySelector(`[data-detail-evidence-status="${CSS.escape(gene)}"]`);
  const resultsEl = document.querySelector(`[data-detail-evidence-results="${CSS.escape(gene)}"]`);
  const buttons = els.detailContent.querySelectorAll(`[data-collect-evidence-gene="${CSS.escape(gene)}"]`);

  if (!gene) return;
  if (!disease) {
    openRequestDialog({ gene });
    if (els.requestResearchStatus) {
      els.requestResearchStatus.textContent = "Add a disease or indication, then click Collect evidence.";
    }
    return;
  }

  buttons.forEach((button) => {
    button.disabled = true;
  });
  if (statusEl) statusEl.textContent = `Collecting disease relevance for ${gene} in ${disease}...`;
  if (resultsEl) resultsEl.innerHTML = "";

  try {
    const research = await runResearchEngine(gene, disease);
    state.detailResearchCache[gene] = research;
    if (statusEl) statusEl.textContent = `Evidence collected. Relevance score ${research.evidenceScore}; opportunity score ${research.opportunityScore}.`;
    if (resultsEl) resultsEl.innerHTML = renderResearchSummary(research);
  } catch (error) {
    if (statusEl) statusEl.textContent = `Evidence collection failed: ${error.message}`;
  } finally {
    buttons.forEach((button) => {
      button.disabled = false;
    });
  }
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
  const defaultCounts =
    defaults.geneCopoeiaCounts ||
    parseGeneCopoeiaCounts([defaults.notes, defaults.evidenceDetails, defaults.aiResearch?.summary].filter(Boolean).join(" "));
  setGeneCopoeiaCountInputs(defaultCounts);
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
  updateGeneCopoeiaCountPreview();
  updateResearchLinks({ preservePending: true });
  els.requestDialog.showModal();
}

async function saveRequest() {
  if (!els.requestForm.reportValidity()) return;
  const enteredGene = els.requestGene.value.trim();
  const geneSymbol = requestGeneSymbol();
  const productQuery = els.requestProductQuery.value.trim();
  const hasExistingProductRows = hasExactProductRecordsForGene(geneSymbol);
  if (!hasExistingProductRows) {
    els.requestResearchStatus.textContent = `Checking All Product Records and GeneCopoeia Gene-tab rows for ${geneSymbol} before saving...`;
    await collectGeneCopoeiaSearchForRequest({ silent: true });
  } else if (!geneCopoeiaCountsFromInputs() && !defaultGeneCopoeiaCountsForGene(geneSymbol)) {
    els.requestResearchStatus.textContent = `Checking GeneCopoeia tab counts for ${geneSymbol} before saving...`;
    await collectGeneCopoeiaSearchForRequest({ silent: true });
  }
  const aliasResolutionNote =
    enteredGene && geneSymbol !== enteredGene.toUpperCase()
      ? `Entered gene/alias: ${enteredGene}; resolved GeneCopoeia catalog search symbol: ${geneSymbol}.`
      : "";
  const productQueryNote = productQuery ? `GeneCopoeia product search term: ${productQuery}.` : "";
  const geneCopoeiaCounts = geneCopoeiaCountsFromInputs();
  const geneCopoeiaCountNote = geneCopoeiaCountNoteFromInputs();
  saveGeneCopoeiaSearchBundle({
    symbol: geneSymbol,
    enteredGene,
    disease: els.requestDisease.value.trim(),
    productQuery,
    productType: els.requestProductType.value,
    counts: geneCopoeiaCounts
  });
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
    geneCopoeiaCounts,
    notes: appendBlock(
      appendBlock(appendBlock(els.requestNotes.value.trim(), aliasResolutionNote), productQueryNote),
      geneCopoeiaCountNote
    ),
    createdAt: new Date().toISOString()
  };
  upsertCustomDatabaseFromRequest(request);
  state.requests = [request, ...state.requests];
  localStorage.setItem("geneProductRequests", JSON.stringify(state.requests));
  focusNewGeneRequest(geneSymbol);
  els.requestDialog.close();
  render();
  renderProductTable();
  renderAssistantAnswer();
}

function focusNewGeneRequest(geneSymbol) {
  if (!geneSymbol) return;
  state.query = geneSymbol;
  state.type = "customGene";
  state.selected = { type: "gene", id: geneSymbol };
  els.search.value = geneSymbol;
  els.typeFilter.value = "customGene";
  setProductRecordSource(hasSavedGeneCopoeiaGeneTabRowsForGene(geneSymbol) ? "geneTabRows" : "all");
  resetResultPage();
  resetProductTablePage();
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
    updateGeneCopoeiaCountPreview();
    renderGeneCopoeiaSavedSearches();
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
  prefillGeneCopoeiaCountInputs(geneSymbol || gene, { preserveEnteredCounts: true });
  updateGeneCopoeiaCountPreview();
  renderGeneCopoeiaSavedSearches(geneSymbol || gene);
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
  prefillGeneCopoeiaCountInputs(searchGene);
  const savedSearch = saveGeneCopoeiaSearchBundle({
    symbol: searchGene,
    enteredGene,
    disease: els.requestDisease.value.trim(),
    productQuery,
    productType,
    counts: geneCopoeiaCountsFromInputs()
  });
  const opened = window.open(geneUrl, "_blank");
  if (opened) opened.opener = null;
  els.requestSources.value = mergeUrlText(
    els.requestSources.value,
    links.map((link) => link.url)
  );
  renderGeneCopoeiaSavedSearches(searchGene);

  const liveResult = await collectGeneCopoeiaSearchForRequest({ silent: true });
  const copied = await copyTextToClipboard(searchGene);
  const fallback = copied
    ? `${searchGene} was copied for paste/search fallback.`
    : `If rows do not load, paste ${searchGene} into GeneCopoeia and click Search by Gene.`;
  const liveInstruction = liveResult?.counts || liveResult?.records?.length
    ? ` Live GeneCopoeia evidence was collected: ${liveResult.counts ? formatGeneCopoeiaCounts(liveResult.counts) : "counts pending"}; ${liveResult.records.length} row occurrence(s) parsed.`
    : " Live GeneCopoeia auto-collection did not return tab rows in this environment.";
  const countInstruction = `Saved reusable Gene/Product/Web tab links for ${savedSearch.symbol}.${liveInstruction} Enter tab counts above if the manual page shows more complete results.`;
  els.requestResearchStatus.textContent = opened
    ? `Opened GeneCopoeia Gene search for ${searchGene}. ${fallback} ${countInstruction}`
    : `Browser blocked the popup. Use the GeneCopoeia Gene tab link below. ${fallback} ${countInstruction}`;
}

async function collectGeneCopoeiaSearchForRequest(options = {}) {
  const enteredGene = els.requestGene.value.trim();
  const geneSymbol = requestGeneSymbol();
  const searchGene = geneSymbol || enteredGene.toUpperCase();
  if (!searchGene) return null;

  const productQuery = els.requestProductQuery.value.trim();
  const productType = els.requestProductType.value;
  const disease = els.requestDisease.value.trim();
  if (!options.silent) {
    els.requestResearchStatus.textContent = `Searching GeneCopoeia tabs for ${searchGene}...`;
  }

  try {
    const liveCapture = { savedRecords: 0, rowOccurrences: 0, pages: 0 };
    const result = await fetchGeneCopoeiaSearchSnapshot(searchGene, {
      productQuery,
      productType,
      onProgress: ({ tab, page, records, total }) => {
        if (options.silent) return;
        const totalText = total ? ` of ${total}` : "";
        els.requestResearchStatus.textContent = `Searching GeneCopoeia ${tab} for ${searchGene}: page ${page}, ${records}${totalText} captured so far...`;
      },
      onPageCaptured: ({ parsed, snapshot, capturedRecords, expectedTotal }) => {
        liveCapture.pages += 1;
        liveCapture.rowOccurrences += parsed.records.length;
        const currentCounts = mergeGeneCopoeiaCounts([geneCopoeiaCountsFromInputs(), parsed.counts].filter(Boolean));
        if (currentCounts) {
          setGeneCopoeiaCountInputs(currentCounts);
          updateGeneCopoeiaCountPreview();
          saveGeneCopoeiaSearchBundle({
            symbol: searchGene,
            enteredGene,
            disease,
            productQuery,
            productType,
            counts: currentCounts
          });
        }
        const taggedRecords = tagRequestGeneCopoeiaMhtmlRecords(parsed.records, {
          requestSymbol: searchGene,
          importSymbol: parsed.symbol || searchGene
        }).filter((record) => geneCopoeiaImportedRecordMatchesSymbol(record, searchGene));
        if (taggedRecords.length) {
          const before = state.prefixCatalogs.length;
          state.prefixCatalogs = mergeGeneCopoeiaPrefixCatalogRecords(state.prefixCatalogs, taggedRecords);
          saveGeneCopoeiaPrefixCatalogs({ complete: isGeneCopoeiaCatalogCacheMarkedComplete() });
          applyGeneCopoeiaPrefixCatalogs({ persist: false });
          ensureGeneCopoeiaCatalogProductTypeOptions();
          liveCapture.savedRecords += Math.max(0, state.prefixCatalogs.length - before);
          focusProductTableOnGeneTabRows(searchGene);
          queueLocalSearchRefresh();
        }
        if (!options.silent) {
          const totalText = expectedTotal ? ` of ${expectedTotal}` : "";
          const mhtmlText = snapshot?.savedMhtmlFile ? ` Saved ${snapshot.savedMhtmlFile}.` : " Snapshot metadata saved in localStorage.";
          els.requestResearchStatus.textContent = `Captured ${snapshot?.tab || "GeneCopoeia page"} ${snapshot?.page || ""}: ${capturedRecords}${totalText} unique ${searchGene} row(s), ${liveCapture.savedRecords} merged into All Product Records.${mhtmlText}`;
        }
      }
    });
    const counts = result.counts || null;
    if (counts) {
      setGeneCopoeiaCountInputs(counts);
      updateGeneCopoeiaCountPreview();
    }

    saveGeneCopoeiaSearchBundle({
      symbol: searchGene,
      enteredGene,
      disease,
      productQuery,
      productType,
      counts
    });

    if (result.records.length) {
      const before = state.prefixCatalogs.length;
      const taggedRecords = tagRequestGeneCopoeiaMhtmlRecords(result.records, {
        requestSymbol: searchGene,
        importSymbol: result.symbol || searchGene
      });
      state.prefixCatalogs = mergeGeneCopoeiaPrefixCatalogRecords(state.prefixCatalogs, taggedRecords);
      saveGeneCopoeiaPrefixCatalogs({ complete: isGeneCopoeiaCatalogCacheMarkedComplete() });
      applyGeneCopoeiaPrefixCatalogs({ persist: false });
      ensureGeneCopoeiaCatalogProductTypeOptions();
      focusProductTableOnGeneTabRows(searchGene);
      result.savedRecords = Math.max(liveCapture.savedRecords, Math.max(0, state.prefixCatalogs.length - before));
    }

    els.requestSources.value = mergeUrlText(
      els.requestSources.value,
      unique([result.sourceUrl, ...getGeneCopoeiaRequestSearchLinks(searchGene, productQuery, productType).map((link) => link.url)].filter(Boolean))
    );
    renderGeneCopoeiaSavedSearches(searchGene);
    render();
    renderProductTable();
    if (!options.silent) {
      const countText = counts ? ` Counts: ${formatGeneCopoeiaCounts(counts)}.` : " Counts pending.";
      const savedText = result.savedRecords ? ` ${result.savedRecords} new local product/catalog record(s) were merged.` : "";
      const rowGapText = mhtmlVisibleRowGapText(counts, result.records.length, "live GeneCopoeia capture");
      const snapshotText = liveCapture.pages
        ? ` ${geneCopoeiaSearchPageSnapshotCount(searchGene)} captured page snapshot(s) are saved for reuse.`
        : "";
      const tableText = result.records.length ? " All Product Records is showing the saved Gene-tab table columns." : "";
      els.requestResearchStatus.textContent = `GeneCopoeia search saved for ${searchGene}.${countText} Parsed ${result.records.length} row occurrence(s).${savedText}${snapshotText}${rowGapText}${tableText}`;
    }
    return result;
  } catch (error) {
    if (!options.silent) {
      els.requestResearchStatus.textContent = `GeneCopoeia live collection did not complete for ${searchGene}: ${error.message}. Reusable tab links are still saved.`;
    }
    return null;
  }
}

function updateGeneCopoeiaCountPreview() {
  if (!els.requestGcCountPreview) return;
  const counts = geneCopoeiaCountsFromInputs();
  if (!counts) {
    els.requestGcCountPreview.textContent =
      "After manual GeneCopoeia search, enter the three tab counts here so the portal can report the same Gene / Products / Web results.";
    return;
  }
  els.requestGcCountPreview.textContent = `Saved GeneCopoeia manual tab counts: ${formatGeneCopoeiaCounts(
    counts
  )}. These counts will appear in gene results, All Product Records, and Source-Backed Assistant answers.`;
}

function geneCopoeiaCountsFromInputs() {
  const gene = numberOrNull(els.requestGcGeneCount?.value);
  const products = numberOrNull(els.requestGcProductCount?.value);
  const web = numberOrNull(els.requestGcWebCount?.value);
  if (gene === null && products === null && web === null) return null;
  return { gene, products, web, note: "Manual GeneCopoeia tab-count entry", updatedAt: todayIsoDate() };
}

function geneCopoeiaCountNoteFromInputs() {
  const counts = geneCopoeiaCountsFromInputs();
  return counts ? `GeneCopoeia manual tab counts: ${formatGeneCopoeiaCounts(counts)}.` : "";
}

function setGeneCopoeiaCountInputs(counts) {
  if (!els.requestGcGeneCount || !els.requestGcProductCount || !els.requestGcWebCount) return;
  els.requestGcGeneCount.value = counts?.gene ?? "";
  els.requestGcProductCount.value = counts?.products ?? "";
  els.requestGcWebCount.value = counts?.web ?? "";
}

function prefillGeneCopoeiaCountInputs(symbol, options = {}) {
  if (options.preserveEnteredCounts && geneCopoeiaCountsFromInputs()) return;
  const counts = defaultGeneCopoeiaCountsForGene(symbol);
  if (!counts) return;
  setGeneCopoeiaCountInputs(counts);
  updateGeneCopoeiaCountPreview();
}

function defaultGeneCopoeiaCountsForGene(symbol) {
  const geneSymbol = canonicalGeneSymbol(symbol);
  if (!geneSymbol) return null;
  return mergeGeneCopoeiaCounts([
    ...savedGeneCopoeiaSearchesForGene(geneSymbol).map((search) => search.counts).filter(Boolean),
    geneCopoeiaSearchCountOverrides[geneSymbol],
    ...requestsForGene(geneSymbol).map(geneCopoeiaCountsFromRequest).filter(Boolean)
  ]);
}

function syncGeneCopoeiaSavedSearchCounts() {
  const symbol = requestGeneSymbol();
  const counts = geneCopoeiaCountsFromInputs();
  if (!symbol || !counts) return;
  const existing = latestGeneCopoeiaSearchForGene(symbol);
  if (!existing) return;
  saveGeneCopoeiaSearchBundle({
    ...existing,
    symbol,
    counts,
    preserveCreatedAt: true
  });
  renderGeneCopoeiaSavedSearches(symbol);
}

function saveGeneCopoeiaSearchBundle(input) {
  const symbol = canonicalGeneSymbol(input.symbol || input.enteredGene || "");
  if (!symbol) return null;
  const productQuery = String(input.productQuery || "").trim();
  const productType = input.productType || "All";
  const disease = String(input.disease || "").trim();
  const id = geneCopoeiaSearchKey(symbol, productQuery, productType);
  const existing = state.geneCopoeiaSearches.find((search) => search.id === id);
  const counts = normalizeGeneCopoeiaCounts(input.counts) || existing?.counts || defaultGeneCopoeiaCountsForGene(symbol) || null;
  const record = buildGeneCopoeiaSearchRecord({ symbol, productQuery, productType, disease, counts });
  if (existing && input.preserveCreatedAt) record.createdAt = existing.createdAt || record.createdAt;
  state.geneCopoeiaSearches = [
    record,
    ...state.geneCopoeiaSearches.filter((search) => search.id !== record.id)
  ].slice(0, 75);
  saveGeneCopoeiaSearches();
  return record;
}

function buildGeneCopoeiaSearchRecord({ symbol, productQuery = "", productType = "All", disease = "", counts = null }) {
  const createdAt = new Date().toISOString();
  const productSearchTerm = productQuery || symbol;
  const categorySearchTerm = productTypeSearchTerm(productType);
  const webSearchTerm = unique([productQuery, symbol, categorySearchTerm].filter(Boolean)).join(" ");
  return {
    id: geneCopoeiaSearchKey(symbol, productQuery, productType),
    symbol,
    disease,
    productQuery,
    productType,
    counts,
    links: {
      gene: getGeneCopoeiaGeneSearchUrl(symbol),
      products: getGeneCopoeiaProductIdSearchUrl(productSearchTerm),
      web: getGeneCopoeiaWebSearchUrl(webSearchTerm || symbol),
      manual: getGeneCopoeiaSearchPageUrl(),
      catalog: "https://www.genecopoeia.com/product/products-and-services/"
    },
    createdAt,
    updatedAt: createdAt
  };
}

function geneCopoeiaSearchKey(symbol, productQuery = "", productType = "All") {
  return [symbol, normalize(productQuery || symbol), normalize(productType || "All")].join("|");
}

function renderGeneCopoeiaSavedSearches(symbol = requestGeneSymbol()) {
  if (!els.requestGcSavedLinks) return;
  const searchSymbol = canonicalGeneSymbol(symbol);
  if (!searchSymbol) {
    els.requestGcSavedLinks.innerHTML = `<span class="muted">Reusable GeneCopoeia tab links will appear here after a search.</span>`;
    return;
  }
  const searches = savedGeneCopoeiaSearchesForGene(searchSymbol);
  els.requestGcSavedLinks.innerHTML = searches.length
    ? searches.map(renderGeneCopoeiaSavedSearchCard).join("")
    : `<span class="muted">No saved GeneCopoeia tab search yet for ${escapeHtml(searchSymbol)}.</span>`;
}

function renderGeneCopoeiaSavedSearchCard(search) {
  const counts = search.counts ? formatGeneCopoeiaCounts(search.counts) : "counts pending";
  const links = geneCopoeiaSearchLinksForRecord(search);
  const snapshotCount = geneCopoeiaSearchPageSnapshotCount(search.symbol);
  return `
    <article class="saved-search-card">
      <div>
        <strong>${escapeHtml(search.symbol)} GeneCopoeia tab search</strong>
        <span>${escapeHtml(counts)} | saved ${escapeHtml(formatSavedDate(search.updatedAt))}${
          snapshotCount ? ` | ${snapshotCount} page snapshot(s)` : ""
        }</span>
      </div>
      <div class="source-row">
        <a href="${escapeHtml(links.gene)}" target="_blank" rel="noreferrer">${escapeHtml(
          geneCopoeiaTabLabel("Gene tab", search.counts?.gene)
        )}</a>
        <a href="${escapeHtml(links.products)}" target="_blank" rel="noreferrer">${escapeHtml(
          geneCopoeiaTabLabel("Products tab", search.counts?.products)
        )}</a>
        <a href="${escapeHtml(links.web)}" target="_blank" rel="noreferrer">${escapeHtml(
          geneCopoeiaTabLabel("Web tab", search.counts?.web)
        )}</a>
        <a href="${escapeHtml(links.manual)}" target="_blank" rel="noreferrer">Manual page</a>
      </div>
    </article>
  `;
}

function renderGeneCopoeiaSavedSearchBundleList(searches) {
  if (!searches.length) return "";
  return `
    <div class="saved-search-list">
      ${searches.slice(0, 3).map(renderGeneCopoeiaSavedSearchCard).join("")}
    </div>
  `;
}

function savedGeneCopoeiaSearchesForGene(symbol) {
  const geneSymbol = canonicalGeneSymbol(symbol);
  if (!geneSymbol) return [];
  return state.geneCopoeiaSearches
    .filter((search) => canonicalGeneSymbol(search.symbol) === geneSymbol)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

function latestGeneCopoeiaSearchForGene(symbol) {
  return savedGeneCopoeiaSearchesForGene(symbol)[0] || null;
}

function geneCopoeiaSearchLinksForRecord(search) {
  const generated = buildGeneCopoeiaSearchRecord({
    symbol: search.symbol,
    productQuery: search.productQuery,
    productType: search.productType,
    disease: search.disease,
    counts: search.counts
  }).links;
  if (!search.links?.gene && !search.links?.products && !search.links?.web) return generated;
  return {
    ...generated,
    ...search.links,
    gene: migrateLegacyGeneCopoeiaSearchUrl(search.links.gene || generated.gene),
    products: search.links.products || generated.products,
    web: search.links.web || generated.web,
    manual: search.links.manual || generated.manual,
    catalog: search.links.catalog || generated.catalog
  };
}

function normalizeGeneCopoeiaCounts(counts) {
  if (!counts) return null;
  const gene = numberOrNull(counts.gene ?? counts.geneCount);
  const products = numberOrNull(counts.products ?? counts.productCount);
  const web = numberOrNull(counts.web ?? counts.webCount);
  if (gene === null && products === null && web === null) return null;
  return {
    gene,
    products,
    web,
    note: counts.note || "Saved GeneCopoeia reusable search",
    updatedAt: counts.updatedAt || todayIsoDate(),
    resultNote: counts.resultNote || "",
    productFamilies: counts.productFamilies || []
  };
}

function formatGeneCopoeiaCounts(counts) {
  return [
    counts.gene !== null && counts.gene !== undefined ? `Gene (${counts.gene})` : "",
    counts.products !== null && counts.products !== undefined ? `Products (${counts.products})` : "",
    counts.web !== null && counts.web !== undefined ? `Web (${counts.web})` : ""
  ]
    .filter(Boolean)
    .join(", ");
}

function numberOrNull(value) {
  const trimmed = String(value ?? "").trim().replace(/,/g, "");
  if (!trimmed) return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : null;
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function formatSavedDate(value) {
  if (!value) return "recently";
  return String(value).slice(0, 10);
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
  const publicSignals = [
    context.pubmed.count ? `${context.pubmed.count} PubMed match(es)` : "",
    context.clinvar.count ? `${context.clinvar.count} ClinVar match(es)` : ""
  ].filter(Boolean);
  const publicText = publicSignals.length
    ? `Public-source adapters found ${publicSignals.join(" and ")}.`
    : "Public-source review links were generated for manual source review.";
  const localGeneText = context.gene ? `${context.gene.summary}` : "";

  if (context.matchedEvidence) {
    return `${context.geneSymbol} is relevant to ${context.knownDisease.name} with seeded evidence score ${context.matchedEvidence.score}. ${context.matchedEvidence.notes} ${publicText}`;
  }

  return [`${context.geneSymbol} was researched for ${context.diseaseName}.`, localGeneText, publicText].filter(Boolean).join(" ");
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
    research.productCoverage.length ? `Product coverage: ${research.productCoverage.join("; ")}` : "",
    "Collected findings:",
    findings
  ]
    .filter(Boolean)
    .join("\n");
}

function renderResearchSummary(research) {
  return `
    <div class="research-score-grid">
      ${detailStat("Disease relevance", research.evidenceScore)}
      ${detailStat("Opportunity", research.opportunityScore)}
      ${detailStat("Publication trend", research.publicationTrend)}
      ${detailStat("Feasibility", research.feasibility)}
    </div>
    <p class="collected-summary-text">${escapeHtml(research.summary)}</p>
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
    { label: "Europe PMC", url: `https://europepmc.org/search?query=${query}` },
    { label: "OpenAlex", url: `https://openalex.org/works?page=1&filter=&search=${query}` },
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
  if (text.includes("promotion") || text.includes("bundle sale")) return "Promotion page";
  if (text.includes("order") || text.includes("support") || text.includes("warranty") || text.includes("contact")) return "Support page";
  if (text.includes("about") || text.includes("career") || text.includes("distributor") || text.includes("overview")) return "Company page";
  if (text.includes("technology") || text.includes("technologies")) return "Technology guide";
  if (text.includes("application")) return "Application guide";
  if (text.includes("resource") || text.includes("manual") || text.includes("brochure") || text.includes("publication") || text.includes("webinar")) return "Documentation";
  return "Catalog page";
}

function catalogPageContext(page) {
  const text = normalize([page?.name, page?.url].join(" "));
  if (text.includes("promotion") || text.includes("bundle sale")) return "Promotion";
  if (text.includes("order") || text.includes("support") || text.includes("warranty") || text.includes("contact")) return "Support";
  if (text.includes("about") || text.includes("career") || text.includes("distributor") || text.includes("overview")) return "Company";
  if (text.includes("technology") || text.includes("technologies")) return "Technology";
  if (text.includes("resource") || text.includes("manual") || text.includes("brochure") || text.includes("publication") || text.includes("webinar")) return "Documentation";
  if (text.includes("application")) return "Application guide";
  if (text.includes("custom")) return "Custom service";
  return "Official catalog";
}

function getGeneCopoeiaCatalogUrl(product) {
  if (product.catalogUrl) return product.catalogUrl;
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
  return getGeneCopoeiaSearchUrl("4", symbol);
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
  return getGeneCopoeiaSearchUrl("1", term);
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
  if (primaryTerm) {
    links.push({ label: `GeneCopoeia Products tab: ${primaryTerm}`, url: getGeneCopoeiaProductIdSearchUrl(primaryTerm) });
  }
  if (productSearchTerm && normalize(productSearchTerm) !== normalize(primaryTerm)) {
    links.push({
      label: `GeneCopoeia products by alternate ID/catalog: ${productSearchTerm}`,
      url: getGeneCopoeiaProductIdSearchUrl(productSearchTerm)
    });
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
  if (product.downloadedPrefixCatalog) {
    return [
      { label: "GeneCopoeia product search", url: getGeneCopoeiaProductIdSearchUrl(product.catalog) },
      ...(product.accessionUrl ? [{ label: `Accession ${product.accession || ""}`.trim(), url: product.accessionUrl }] : []),
      { label: "Source catalog page", url: product.catalogUrl || product.sourceUrl || "https://www.genecopoeia.com/product/products-and-services/" },
      { label: "All products and services", url: "https://www.genecopoeia.com/product/products-and-services/" }
    ];
  }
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
    ...state.geneCopoeiaSearches.map((search) => search.symbol),
    ...Object.keys(geneCopoeiaSearchCountOverrides)
  ]);
  return symbols.map(geneCopoeiaExternalHitForGene).filter(Boolean);
}

function geneCopoeiaExternalHitForGene(symbol) {
  const gene = getGene(symbol);
  if (!gene) return null;
  const savedSearches = savedGeneCopoeiaSearchesForGene(symbol);
  const requests = requestsForGene(symbol);
  const requestCounts = requests.map(geneCopoeiaCountsFromRequest).filter(Boolean);
  const override = geneCopoeiaSearchCountOverrides[symbol] || null;
  const counts = mergeGeneCopoeiaCounts([...savedSearches.map((search) => search.counts).filter(Boolean), override, ...requestCounts]);
  const savedGeneLinks = unique(
    [
      ...savedSearches.map((search) => geneCopoeiaSearchLinksForRecord(search).gene),
      ...requests
        .flatMap((request) => request.sourceUrls || [])
        .filter((url) => isGeneCopoeiaSearchUrl(url) && ["1", "4"].includes(searchUrlType(url)))
    ].filter(Boolean)
  );
  const latestSearch = savedSearches[0] || null;
  const latestLinks = latestSearch ? geneCopoeiaSearchLinksForRecord(latestSearch) : null;
  if (!counts && !savedGeneLinks.length && !latestSearch) return null;
  return {
    symbol,
    geneCount: counts?.gene ?? null,
    productCount: counts?.products ?? null,
    webCount: counts?.web ?? null,
    note: counts?.note || (latestSearch ? "Saved reusable GeneCopoeia tab search" : "GeneCopoeia search review"),
    updatedAt: counts?.updatedAt || latestSearch?.updatedAt || "",
    resultNote: counts?.resultNote || "",
    productFamilies: counts?.productFamilies || [],
    reusableSearches: savedSearches,
    geneUrl: savedGeneLinks[0] || getGeneCopoeiaGeneSearchUrl(symbol),
    webUrl: latestLinks?.web || getGeneCopoeiaWebSearchUrl(symbol),
    productUrl: latestLinks?.products || getGeneCopoeiaProductIdSearchUrl(symbol)
  };
}

function geneCopoeiaCountsFromRequest(request) {
  return (
    request.geneCopoeiaCounts ||
    parseGeneCopoeiaCounts([request.notes, request.evidenceDetails, request.aiResearch?.summary].filter(Boolean).join(" "))
  );
}

function parseGeneCopoeiaCounts(text) {
  if (!text) return null;
  const normalizedText = normalizeWhitespace(text);
  const gene = countFromText(normalizedText, "Gene") ?? emptyParenCountFromText(normalizedText, "Gene");
  const products =
    countFromText(normalizedText, "Products") ??
    countFromText(normalizedText, "Product") ??
    emptyParenCountFromText(normalizedText, "Products") ??
    emptyParenCountFromText(normalizedText, "Product");
  const web = countFromText(normalizedText, "Web") ?? emptyParenCountFromText(normalizedText, "Web");
  if (gene === null && products === null && web === null) return null;
  return { gene, products, web, note: "Saved GeneCopoeia search count", updatedAt: todayIsoDate() };
}

function countFromText(text, label) {
  const escaped = escapeRegExp(label);
  const matches = Array.from(
    String(text || "").matchAll(new RegExp(`\\b${escaped}(?:\\s+tab|s)?\\s*(?:\\(|:|=)?\\s*([\\d,]+)\\)?`, "gi"))
  );
  const values = matches
    .map((match) => Number(match[1].replace(/,/g, "")))
    .filter(Number.isFinite);
  return values.length ? Math.max(...values) : null;
}

function emptyParenCountFromText(text, label) {
  const escaped = escapeRegExp(label);
  return new RegExp(`\\b${escaped}(?:\\s+tab|s)?\\s*\\(\\s*\\)`, "i").test(String(text || "")) ? 0 : null;
}

function parseGeneCopoeiaCountsFromDocument(doc, geneTabRecords = []) {
  const text = normalizeWhitespace(doc.body?.textContent || "");
  const explicitCounts = parseGeneCopoeiaCounts(text);
  const tableTotal = countFromShowingEntries(text);
  const inferredGeneCount = geneTabRecords.length ? maxGeneCopoeiaCount(tableTotal, geneTabRecords.length) : null;
  return normalizeGeneCopoeiaCounts({
    gene: maxGeneCopoeiaCount(explicitCounts?.gene, inferredGeneCount),
    products: explicitCounts?.products ?? null,
    web: explicitCounts?.web ?? null,
    note: explicitCounts?.note || "Saved GeneCopoeia MHT/search-page count",
    updatedAt: explicitCounts?.updatedAt || todayIsoDate()
  });
}

function parseShowingEntries(text) {
  const match = String(text || "").match(
    /\bShowing\s+([\d,]+)\s+to\s+([\d,]+)\s+of\s+([\d,]+)\s+entries\b/i
  );
  if (!match) return null;
  const start = Number(match[1].replace(/,/g, ""));
  const end = Number(match[2].replace(/,/g, ""));
  const total = Number(match[3].replace(/,/g, ""));
  if (![start, end, total].every(Number.isFinite)) return null;
  return {
    start,
    end,
    total,
    pageSize: Math.max(0, end - start + 1)
  };
}

function countFromShowingEntries(text) {
  return parseShowingEntries(text)?.total ?? null;
}

function mergeGeneCopoeiaCounts(countSources) {
  return countSources.filter(Boolean).reduce((merged, counts) => {
    if (!merged) return { ...counts };
    return {
      gene: maxGeneCopoeiaCount(merged.gene, counts.gene),
      products: maxGeneCopoeiaCount(merged.products, counts.products),
      web: maxGeneCopoeiaCount(merged.web, counts.web),
      note: counts.note || merged.note,
      updatedAt: counts.updatedAt || merged.updatedAt,
      resultNote: counts.resultNote || merged.resultNote,
      productFamilies: uniqueProductFamilies([...(merged.productFamilies || []), ...(counts.productFamilies || [])])
    };
  }, null);
}

function maxGeneCopoeiaCount(...values) {
  const counts = values.map(numberOrNull).filter((value) => value !== null);
  return counts.length ? Math.max(...counts) : null;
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
  return parts.length ? `GeneCopoeia ${parts.join(", ")}` : "GeneCopoeia reusable tab links saved";
}

function geneCopoeiaManualCountStatus(externalCatalog) {
  const counts = formatGeneCopoeiaCounts({
    gene: externalCatalog.geneCount,
    products: externalCatalog.productCount,
    web: externalCatalog.webCount
  });
  return counts
    ? `Reported from GeneCopoeia tabs: ${counts}.`
    : "GeneCopoeia tab links are saved, but tab counts have not been entered yet.";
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
        "1": "Category tab",
        "2": "Products tab",
        "3": "Web tab",
        "4": "Gene tab"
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

function updateMetrics(opportunitySource = buildOpportunities(), productSource = allProductsForSearch()) {
  els.metricProducts.textContent =
    productSource.length + catalogPages().length + externalGeneCopoeiaRecords().length;
  els.metricEvidence.textContent = portalData.evidence.length;
  els.metricGaps.textContent = opportunitySource.filter((item) => item.stage !== "Requested").length;
  els.metricRequests.textContent = state.requests.length;
}

function loadRequests() {
  try {
    return JSON.parse(localStorage.getItem("geneProductRequests")) || [];
  } catch {
    return [];
  }
}

function loadGeneCopoeiaSearches() {
  try {
    return JSON.parse(localStorage.getItem("geneProductGeneCopoeiaSearches")) || [];
  } catch {
    return [];
  }
}

function saveGeneCopoeiaSearches() {
  localStorage.setItem("geneProductGeneCopoeiaSearches", JSON.stringify(state.geneCopoeiaSearches));
}

function loadGeneCopoeiaSearchPageSnapshots() {
  try {
    return JSON.parse(localStorage.getItem(GENECOPOEIA_SEARCH_PAGE_SNAPSHOT_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveGeneCopoeiaSearchPageSnapshots() {
  try {
    localStorage.setItem(
      GENECOPOEIA_SEARCH_PAGE_SNAPSHOT_STORAGE_KEY,
      JSON.stringify(state.geneCopoeiaSearchPageSnapshots.slice(0, 200))
    );
  } catch {
    const compactSnapshots = state.geneCopoeiaSearchPageSnapshots
      .map(({ sampleRows, ...snapshot }) => snapshot)
      .slice(0, 100);
    state.geneCopoeiaSearchPageSnapshots = compactSnapshots;
    localStorage.setItem(GENECOPOEIA_SEARCH_PAGE_SNAPSHOT_STORAGE_KEY, JSON.stringify(compactSnapshots));
  }
}

function geneCopoeiaSearchPageSnapshotCount(symbol) {
  const searchSymbol = canonicalGeneSymbol(symbol);
  if (!searchSymbol) return 0;
  return state.geneCopoeiaSearchPageSnapshots.filter((snapshot) => canonicalGeneSymbol(snapshot.symbol) === searchSymbol).length;
}

function loadGeneCopoeiaPrefixCatalogs() {
  try {
    return JSON.parse(localStorage.getItem(GENECOPOEIA_PREFIX_CATALOG_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveGeneCopoeiaPrefixCatalogs(options = {}) {
  const complete = options.complete !== false;
  const compactRecords = state.prefixCatalogs.map(compactGeneCopoeiaPrefixCatalogRecord);
  try {
    localStorage.setItem(GENECOPOEIA_PREFIX_CATALOG_STORAGE_KEY, JSON.stringify(compactRecords));
    localStorage.setItem(GENECOPOEIA_PREFIX_CATALOG_STATUS_KEY, complete ? "complete" : "partial");
    if (complete) localStorage.setItem(GENECOPOEIA_PREFIX_CATALOG_VERSION_KEY, GENECOPOEIA_PREFIX_CATALOG_CRAWLER_VERSION);
  } catch (error) {
    throw new Error(
      `Browser localStorage quota was reached after ${state.prefixCatalogs.length} GeneCopoeia catalog records. For the full GeneCopoeia catalog, move this dataset into IndexedDB or a backend database.`
    );
  }
}

function compactGeneCopoeiaPrefixCatalogRecord(record) {
  const normalizedRecord = normalizeGeneCopoeiaPrefixCatalog(record);
  if (!normalizedRecord) return record;
  const defaults = prefixCatalogDefaults(normalizedRecord.catalog);
  const compact = {
    catalog: normalizedRecord.catalog,
    prefix: normalizedRecord.prefix,
    name: normalizedRecord.name,
    gene: normalizedRecord.gene,
    capturedAt: normalizedRecord.capturedAt
  };
  if (normalizedRecord.geneAliases?.length) compact.geneAliases = normalizedRecord.geneAliases;
  if (normalizedRecord.searchTerms?.length) compact.searchTerms = normalizedRecord.searchTerms.slice(0, 8);
  if (normalizedRecord.recordKey && normalizedRecord.recordKey !== normalizedRecord.catalog) compact.recordKey = normalizedRecord.recordKey;
  if (normalizedRecord.product) compact.product = normalizedRecord.product;
  if (normalizedRecord.format) compact.format = normalizedRecord.format;
  if (normalizedRecord.productId && normalizedRecord.productId !== normalizedRecord.catalog) compact.productId = normalizedRecord.productId;
  if (normalizedRecord.accession) compact.accession = normalizedRecord.accession;
  if (normalizedRecord.accessionUrl) compact.accessionUrl = normalizedRecord.accessionUrl;
  if (normalizedRecord.productUrl && normalizedRecord.productUrl !== normalizedRecord.url) compact.productUrl = normalizedRecord.productUrl;
  if (normalizedRecord.description && normalizedRecord.description !== normalizedRecord.assay) compact.description = normalizedRecord.description;
  if (normalizedRecord.type && normalizedRecord.type !== defaults.type) compact.type = normalizedRecord.type;
  if (normalizedRecord.species && normalizedRecord.species !== defaults.species) compact.species = normalizedRecord.species;
  if (normalizedRecord.vector && normalizedRecord.vector !== defaults.vector) compact.vector = normalizedRecord.vector;
  if (normalizedRecord.delivery && normalizedRecord.delivery !== defaults.delivery) compact.delivery = normalizedRecord.delivery;
  if (normalizedRecord.assay && normalizedRecord.assay !== defaults.assay) compact.assay = normalizedRecord.assay;
  if (normalizedRecord.price && normalizedRecord.price !== defaults.price) compact.price = normalizedRecord.price;
  if (normalizedRecord.url && normalizedRecord.url !== defaults.url) compact.url = normalizedRecord.url;
  if (normalizedRecord.sourceName && normalizedRecord.sourceName !== defaults.sourceName) compact.sourceName = normalizedRecord.sourceName;
  if (normalizedRecord.sourceUrl && normalizedRecord.sourceUrl !== defaults.sourceUrl) compact.sourceUrl = normalizedRecord.sourceUrl;
  return compact;
}

async function downloadGeneCopoeiaPrefixCatalogs() {
  if (!els.downloadPrefixCatalogs) return;
  if (hasCurrentGeneCopoeiaCatalogCache()) {
    applyGeneCopoeiaPrefixCatalogs();
    ensureGeneCopoeiaCatalogProductTypeOptions();
    state.productRecordSource = "all";
    els.productRecordSource.value = "all";
    resetProductTablePage();
    render();
    renderProductTable();
    updatePrefixCatalogStatus(`${geneCopoeiaPrefixCatalogCountLabel()} loaded from localStorage and merged into All Product Records. No crawl needed.`);
    return;
  }
  els.downloadPrefixCatalogs.disabled = true;
  resetGeneCopoeiaCrawlerNetworkState();
  updatePrefixCatalogStatus("Downloading GeneCopoeia reagent catalogs page by page from Reagents, qPCR, antibody, recombinant-protein, and related product pages...");
  try {
    const download = await fetchGeneCopoeiaPrefixCatalogs({
      onProgress: ({ prefix, pagesVisited, recordsFound, savedTotal, savedAdded, pageLimit, sourceIndex, sourceTotal }) => {
        const currentSavedTotal = savedTotal ?? geneCopoeiaCrawlerSavedTotal ?? state.prefixCatalogs.length;
        const savedPhrase =
          savedAdded === undefined
            ? `${currentSavedTotal} unique saved so far`
            : `${currentSavedTotal} unique saved so far (+${savedAdded} new from this page)`;
        updatePrefixCatalogStatus(
          `Scanning GeneCopoeia ${prefix} source ${sourceIndex || "?"}/${sourceTotal || "?"}: ${pagesVisited}/${pageLimit || "?"} page(s), ${recordsFound} catalog record(s) found in this source; ${savedPhrase}...`
        );
      }
    });
    const liveRecords = download.records;
    const seedRecords = geneCopoeiaPrefixCatalogSeedRecords();
    state.prefixCatalogs = mergeGeneCopoeiaPrefixCatalogRecords(state.prefixCatalogs, [...seedRecords, ...liveRecords]);
    saveGeneCopoeiaPrefixCatalogs();
    applyGeneCopoeiaPrefixCatalogs();
    ensureGeneCopoeiaCatalogProductTypeOptions();
    state.productRecordSource = "all";
    els.productRecordSource.value = "all";
    resetProductTablePage();
    resetResultPage();
    render();
    renderProductTable();
    const liveText = liveRecords.length
      ? ` Checked ${download.pagesVisited} GeneCopoeia page(s); parsed ${liveRecords.length} row occurrence(s) before dedupe.`
      : ` Checked ${download.pagesVisited} GeneCopoeia page(s), but no extra readable rows were exposed; official page snapshots were used.`;
    updatePrefixCatalogStatus(`${geneCopoeiaPrefixCatalogCountLabel()} saved to localStorage and merged into All Product Records.${liveText}${geneCopoeiaCrawlerNetworkStatusNote(download)}`);
  } catch (error) {
    updatePrefixCatalogStatus(`Could not save GeneCopoeia catalog records: ${error.message}`);
  } finally {
    els.downloadPrefixCatalogs.disabled = false;
  }
}

async function importGeneCopoeiaMhtmlCatalogFile(event) {
  const files = Array.from(event.target?.files || []);
  if (!files.length) return;
  const importedRecords = [];
  const importedCounts = [];
  const failedFiles = [];
  const emptyFiles = [];
  updatePrefixCatalogStatus(`Importing ${files.length} saved GeneCopoeia MHT/HTML page(s)...`);
  try {
    for (const [index, file] of files.entries()) {
      updatePrefixCatalogStatus(`Importing saved GeneCopoeia page ${index + 1}/${files.length}: ${file.name}...`);
      try {
        const text = await file.text();
        const importResult = parseGeneCopoeiaMhtmlCatalogRecords(text, file.name);
        if (importResult.counts) importedCounts.push(importResult.counts);
        if (importResult.counts && importResult.symbol) {
          saveGeneCopoeiaSearchBundle({
            symbol: importResult.symbol,
            productType: "All",
            counts: importResult.counts
          });
        }
        if (importResult.records.length) {
          importedRecords.push(...importResult.records);
        } else {
          emptyFiles.push(file.name);
        }
      } catch (error) {
        failedFiles.push(`${file.name}: ${error.message}`);
      }
    }
    if (!importedRecords.length) {
      const failureText = failedFiles.length ? ` ${failedFiles.length} file(s) could not be read.` : "";
      const emptyText = emptyFiles.length ? ` ${emptyFiles.length} file(s) had no readable GeneCopoeia rows.` : "";
      updatePrefixCatalogStatus(`No GeneCopoeia catalog or Gene-tab rows were found in the selected page(s).${emptyText}${failureText}`);
      return;
    }
    const before = state.prefixCatalogs.length;
    state.prefixCatalogs = mergeGeneCopoeiaPrefixCatalogRecords(state.prefixCatalogs, importedRecords);
    saveGeneCopoeiaPrefixCatalogs({ complete: isGeneCopoeiaCatalogCacheMarkedComplete() });
    applyGeneCopoeiaPrefixCatalogs({ persist: false });
    ensureGeneCopoeiaCatalogProductTypeOptions();
    ensureSelectOption(els.productTypeFilter, "GeneCopoeia gene-tab product");
    if (importedRecords.some((record) => record.prefix === "Gene tab")) {
      focusProductTableOnGeneTabRows(primaryGeneTabSymbol(importedRecords));
    } else {
      setProductRecordSource("all");
      resetProductTablePage();
    }
    render();
    renderProductTable();
    const added = Math.max(0, state.prefixCatalogs.length - before);
    const counts = mergeGeneCopoeiaCounts(importedCounts);
    const countText = counts ? ` Search counts seen in saved page(s): Gene tab ${counts.gene ?? "?"}, Products tab ${counts.products ?? "?"}, Web tab ${counts.web ?? "?"}.` : "";
    const rowGapText = mhtmlVisibleRowGapText(counts, importedRecords.length);
    const emptyText = emptyFiles.length ? ` ${emptyFiles.length} selected file(s) had no table rows.` : "";
    const failureText = failedFiles.length ? ` ${failedFiles.length} selected file(s) could not be read.` : "";
    const tableText = importedRecords.some((record) => record.prefix === "Gene tab")
      ? " All Product Records is now showing the saved Gene-tab table columns."
      : "";
    updatePrefixCatalogStatus(
      `Imported ${importedRecords.length} row occurrence(s) from ${files.length} saved page(s); ${added} new unique record(s) saved and merged into All Product Records.${countText}${rowGapText}${tableText}${emptyText}${failureText}`
    );
  } catch (error) {
    updatePrefixCatalogStatus(`Could not import saved GeneCopoeia page(s): ${error.message}`);
  } finally {
    event.target.value = "";
  }
}

async function copyGeneCopoeiaCaptureHelperForRequest() {
  const enteredGene = els.requestGene.value.trim();
  const requestSymbol = requestGeneSymbol() || canonicalGeneSymbol(enteredGene);
  if (!requestSymbol) {
    els.requestResearchStatus.textContent = "Enter a gene symbol before copying the GeneCopoeia capture helper.";
    return;
  }
  const helper = buildGeneCopoeiaCaptureHelperScript(requestSymbol);
  const copied = await copyTextToClipboard(helper);
  els.requestResearchStatus.textContent = copied
    ? `GeneCopoeia capture helper copied for ${requestSymbol}. Open each Gene-tab result page, run the helper there, then click Load saved captures here.`
    : "Clipboard access was blocked. Use Import MHT rows after saving GeneCopoeia pages manually.";
}

function buildGeneCopoeiaCaptureHelperScript(symbol) {
  const helperCode = `(async()=>{const symbol=${JSON.stringify(symbol)}||prompt('Gene symbol')||'';const page=(document.querySelector('#lenti_search_detail_paginate .current')||document.querySelector('.paginate_button.current')||{}).textContent||'1';const html='<!DOCTYPE html>\\n'+document.documentElement.outerHTML;const payload={html,symbol,tab:'Gene tab',page,sourceUrl:location.href};const endpoints=${JSON.stringify(geneCopoeiaMhtmlSaveEndpoints())};let saved=false,last='';for(const endpoint of endpoints){try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(response.ok){const data=await response.json();alert('Saved GeneCopoeia '+symbol+' page '+page+' as '+(data.fileName||'MHTML capture'));saved=true;break;}last='HTTP '+response.status;}catch(error){last=error.message;}}if(!saved)alert('GeneCopoeia capture failed: '+last);})();`;
  return `javascript:${helperCode}`;
}

async function importGeneCopoeiaMhtmlForRequest(event) {
  const files = Array.from(event.target?.files || []);
  if (!files.length) return;

  try {
    const items = [];
    for (const [index, file] of files.entries()) {
      els.requestResearchStatus.textContent = `Reading saved GeneCopoeia page ${index + 1}/${files.length}: ${file.name}...`;
      items.push({ name: file.name, text: await file.text() });
    }
    await importGeneCopoeiaMhtmlTextItemsForRequest(items, { sourceLabel: "selected MHT file" });
  } catch (error) {
    els.requestResearchStatus.textContent = `Could not import saved GeneCopoeia page(s): ${error.message}`;
  } finally {
    event.target.value = "";
  }
}

async function loadSavedGeneCopoeiaMhtmlCapturesForRequest() {
  const enteredGene = els.requestGene.value.trim();
  const requestSymbol = requestGeneSymbol() || canonicalGeneSymbol(enteredGene);
  if (!requestSymbol) {
    els.requestResearchStatus.textContent = "Enter a gene symbol before loading saved GeneCopoeia captures.";
    return;
  }

  els.requestResearchStatus.textContent = `Loading saved GeneCopoeia MHTML captures for ${requestSymbol}...`;
  try {
    const captureBundle = await fetchSavedGeneCopoeiaMhtmlCaptures(requestSymbol);
    const items = (captureBundle.files || [])
      .filter((file) => file.content)
      .map((file) => ({
        name: file.fileName || file.name,
        text: file.content,
        sourcePath: file.path,
        size: file.size,
        modifiedAt: file.modifiedAt
      }));
    if (!items.length) {
      els.requestResearchStatus.textContent = `No saved MHTML captures for ${requestSymbol} were found in ${captureBundle.captureDir || "the local capture folder"}. Use Import MHT rows for files saved elsewhere.`;
      return;
    }
    await importGeneCopoeiaMhtmlTextItemsForRequest(items, {
      sourceLabel: "saved capture",
      captureDir: captureBundle.captureDir
    });
  } catch (error) {
    els.requestResearchStatus.textContent = `Could not load saved GeneCopoeia captures: ${error.message}`;
  }
}

async function importGeneCopoeiaMhtmlTextItemsForRequest(items, options = {}) {
  const enteredGene = els.requestGene.value.trim();
  const requestSymbol = requestGeneSymbol() || canonicalGeneSymbol(enteredGene);
  if (!requestSymbol) {
    els.requestResearchStatus.textContent = "Enter a gene symbol before importing saved GeneCopoeia MHT rows.";
    return;
  }

  const importedRecords = [];
  const importedCounts = [];
  const importedSourceUrls = [];
  const savedSymbols = new Set();
  const failedFiles = [];
  const emptyFiles = [];
  const mismatchFiles = [];
  const productQuery = els.requestProductQuery.value.trim();
  const productType = els.requestProductType.value;
  const disease = els.requestDisease.value.trim();
  const sourceLabel = options.sourceLabel || "saved page";

  els.requestResearchStatus.textContent = `Importing ${items.length} GeneCopoeia ${sourceLabel}(s) for ${requestSymbol}...`;

  try {
    for (const [index, item] of items.entries()) {
      const itemName = item.name || `GeneCopoeia page ${index + 1}`;
      els.requestResearchStatus.textContent = `Importing GeneCopoeia ${sourceLabel} ${index + 1}/${items.length}: ${itemName}...`;
      try {
        const importResult = parseGeneCopoeiaMhtmlCatalogRecords(item.text, itemName);
        const importSymbol = canonicalGeneSymbol(importResult.symbol || "");
        const saveSymbol = importSymbol || requestSymbol;
        if (importSymbol && importSymbol !== requestSymbol) mismatchFiles.push(`${itemName} (${importSymbol})`);
        if (importResult.counts) {
          importedCounts.push(importResult.counts);
          const currentCounts = mergeGeneCopoeiaCounts(importedCounts);
          setGeneCopoeiaCountInputs(currentCounts);
          updateGeneCopoeiaCountPreview();
          els.requestResearchStatus.textContent = `Imported tab counts from ${itemName}: ${formatGeneCopoeiaCounts(currentCounts)}. Extracting product/catalog rows...`;
        }
        if (importResult.sourceUrl) importedSourceUrls.push(importResult.sourceUrl);
        if (saveSymbol) {
          saveGeneCopoeiaSearchBundle({
            symbol: saveSymbol,
            enteredGene,
            disease,
            productQuery,
            productType,
            counts: importResult.counts || defaultGeneCopoeiaCountsForGene(saveSymbol)
          });
          savedSymbols.add(saveSymbol);
        }
        if (importResult.records.length) {
          const taggedRecords = tagRequestGeneCopoeiaMhtmlRecords(importResult.records, {
            requestSymbol,
            importSymbol
          });
          const requestRecords = taggedRecords.filter((record) => geneCopoeiaImportedRecordMatchesSymbol(record, requestSymbol));
          importedRecords.push(...requestRecords);
          if (!requestRecords.length) emptyFiles.push(`${itemName} (no ${requestSymbol} rows)`);
        } else {
          emptyFiles.push(itemName);
        }
      } catch (error) {
        failedFiles.push(`${itemName}: ${error.message}`);
      }
    }

    const counts = mergeGeneCopoeiaCounts(importedCounts);
    if (counts) {
      setGeneCopoeiaCountInputs(counts);
      saveGeneCopoeiaSearchBundle({
        symbol: requestSymbol,
        enteredGene,
        disease,
        productQuery,
        productType,
        counts
      });
      savedSymbols.add(requestSymbol);
    }

    let added = 0;
    if (importedRecords.length) {
      const before = state.prefixCatalogs.length;
      state.prefixCatalogs = mergeGeneCopoeiaPrefixCatalogRecords(state.prefixCatalogs, importedRecords);
      saveGeneCopoeiaPrefixCatalogs({ complete: isGeneCopoeiaCatalogCacheMarkedComplete() });
      applyGeneCopoeiaPrefixCatalogs({ persist: false });
      ensureGeneCopoeiaCatalogProductTypeOptions();
      ensureSelectOption(els.productTypeFilter, "GeneCopoeia gene-tab product");
      if (importedRecords.some((record) => record.prefix === "Gene tab")) {
        focusProductTableOnGeneTabRows(primaryGeneTabSymbol(importedRecords, requestSymbol));
      } else {
        setProductRecordSource("all");
        resetProductTablePage();
      }
      added = Math.max(0, state.prefixCatalogs.length - before);
    }

    const sourceUrls = unique([
      ...importedSourceUrls,
      ...getGeneCopoeiaRequestSearchLinks(requestSymbol, productQuery, productType).map((link) => link.url)
    ]);
    els.requestSources.value = mergeUrlText(els.requestSources.value, sourceUrls);
    updateGeneCopoeiaCountPreview();
    renderGeneCopoeiaSavedSearches(requestSymbol);
    render();
    renderProductTable();

    const countText = counts ? ` Saved counts: ${formatGeneCopoeiaCounts(counts)}.` : "";
    const recordText = importedRecords.length
      ? ` Imported ${importedRecords.length} row occurrence(s); ${added} new unique catalog/product record(s) saved locally.`
      : " No readable GeneCopoeia table rows were found.";
    const rowGapText = mhtmlVisibleRowGapText(counts, importedRecords.length);
    const emptyText = emptyFiles.length ? ` ${emptyFiles.length} selected file(s) had no table rows.` : "";
    const mismatchText = mismatchFiles.length
      ? ` Note: ${mismatchFiles.length} file(s) looked like a different gene and were saved under their detected symbol too.`
      : "";
    const failureText = failedFiles.length ? ` ${failedFiles.length} file(s) could not be read.` : "";
    const linkText = savedSymbols.size
      ? ` Reusable tab links are saved for ${Array.from(savedSymbols).join(", ")}.`
      : "";
    const tableText = importedRecords.some((record) => record.prefix === "Gene tab")
      ? " All Product Records is now showing the saved Gene-tab table columns."
      : "";
    const captureText = options.captureDir ? ` Loaded from ${options.captureDir}.` : "";
    els.requestResearchStatus.textContent = `${recordText}${countText}${rowGapText}${linkText}${tableText}${captureText}${emptyText}${mismatchText}${failureText} Click Add to queue to save the gene-of-interest entry.`;
  } catch (error) {
    els.requestResearchStatus.textContent = `Could not import saved GeneCopoeia page(s): ${error.message}`;
  }
}

async function fetchSavedGeneCopoeiaMhtmlCaptures(symbol) {
  const errors = [];
  for (const endpoint of geneCopoeiaMhtmlCaptureListEndpoints(symbol)) {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (response.status === 404) continue;
      if (!response.ok) throw new Error(`saved capture endpoint returned ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      errors.push(error.message);
    }
  }
  throw new Error(errors[0] || "The local saved-capture endpoint is not available. Start the app with `node server.js` or import MHT rows manually.");
}

function geneCopoeiaMhtmlCaptureListEndpoints(symbol) {
  const query = new URLSearchParams({ symbol: canonicalGeneSymbol(symbol) }).toString();
  return unique([
    `${window.location.origin}/api/genecopoeia-mhtml-captures?${query}`,
    `http://127.0.0.1:8767/api/genecopoeia-mhtml-captures?${query}`,
    `http://localhost:8767/api/genecopoeia-mhtml-captures?${query}`,
    `http://127.0.0.1:8766/api/genecopoeia-mhtml-captures?${query}`,
    `http://localhost:8766/api/genecopoeia-mhtml-captures?${query}`,
    `http://127.0.0.1:8765/api/genecopoeia-mhtml-captures?${query}`,
    `http://localhost:8765/api/genecopoeia-mhtml-captures?${query}`
  ]);
}

function mhtmlVisibleRowGapText(counts, importedRowCount, sourceLabel = "saved page") {
  const geneCount = numberOrNull(counts?.gene);
  if (!geneCount || !importedRowCount || importedRowCount >= geneCount) return "";
  const captureLabel = sourceLabel === "saved page" ? "this file contains" : `${sourceLabel} captured`;
  return ` The ${sourceLabel} reports ${geneCount} Gene-tab entries, but ${captureLabel} ${importedRowCount} visible row occurrence(s). To capture the rest, choose Show 100 before saving, import the next GeneCopoeia result page, or rerun live collection with the local crawler proxy enabled.`;
}

function tagRequestGeneCopoeiaMhtmlRecords(records, { requestSymbol, importSymbol }) {
  const symbol = canonicalGeneSymbol(requestSymbol);
  const parsedSymbol = canonicalGeneSymbol(importSymbol);
  return records.map((record) => {
    if (!symbol || record.prefix !== "Gene tab") return record;
    const requestMatchesRecord = geneCopoeiaImportedRecordMatchesSymbol(record, symbol);
    const canAttachRequestGene = !parsedSymbol || parsedSymbol === symbol || requestMatchesRecord;
    if (!canAttachRequestGene) return record;
    const searchTerms = unique([...(record.searchTerms || []), symbol]);
    const geneAliases = unique([
      ...(record.geneAliases || []),
      ...(normalize(record.gene) && normalize(record.gene) !== normalize(symbol) ? [symbol] : [])
    ]);
    if (!isGenericPrefixCatalogGene(record.gene)) {
      return { ...record, geneAliases, searchTerms };
    }
    const name = normalize(record.name).includes(normalize(symbol)) ? record.name : `${symbol} ${record.name}`;
    return {
      ...record,
      gene: symbol,
      name,
      geneAliases,
      searchTerms
    };
  });
}

function geneCopoeiaImportedRecordMatchesSymbol(record, symbol) {
  const normalizedSymbol = normalize(symbol);
  if (!normalizedSymbol) return false;
  return [record.gene, ...(record.geneAliases || []), ...(record.searchTerms || [])]
    .map(normalize)
    .some((term) => term === normalizedSymbol);
}

function resetGeneCopoeiaCrawlerNetworkState() {
  geneCopoeiaCrawlerNetworkState.usedLocalProxy = false;
  geneCopoeiaCrawlerNetworkState.localProxyUnavailable = false;
  geneCopoeiaCrawlerNetworkState.failures = 0;
  geneCopoeiaCrawlerNetworkState.firstError = "";
  geneCopoeiaCrawlerSavedTotal = state.prefixCatalogs.length;
}

async function fetchGeneCopoeiaSearchSnapshot(symbol, options = {}) {
  const searchSymbol = canonicalGeneSymbol(symbol);
  if (!searchSymbol) return { records: [], counts: null, symbol: "", sourceUrl: "" };
  const productQuery = String(options.productQuery || "").trim();
  const productType = options.productType || "All";
  const categorySearchTerm = productTypeSearchTerm(productType);
  const webSearchTerm = unique([productQuery, searchSymbol, categorySearchTerm].filter(Boolean)).join(" ");
  const source = {
    prefix: "Gene tab",
    sourceName: `GeneCopoeia ${searchSymbol} search`,
    sourceUrl: "https://www.genecopoeia.com/product/search3/"
  };
  const serviceSource = {
    ...source,
    sourceName: `GeneCopoeia ${searchSymbol} live Gene-tab service`,
    sourceUrl: "https://www.genecopoeia.com/product/search3/services.php?"
  };
  const requests = [
    {
      method: "POST",
      url: serviceSource.sourceUrl,
      term: searchSymbol,
      searchType: "4",
      action: "get_content",
      page: 1,
      length: 1000,
      start: 0,
      source: serviceSource
    },
    { method: "POST", url: source.sourceUrl, term: searchSymbol, searchType: "4", page: 1, length: 100, start: 0, source },
    { method: "POST", url: source.sourceUrl, term: searchSymbol, searchType: "1", page: 1, source },
    { method: "POST", url: source.sourceUrl, term: productQuery || searchSymbol, searchType: "2", page: 1, source },
    { method: "POST", url: source.sourceUrl, term: webSearchTerm || searchSymbol, searchType: "3", page: 1, source }
  ];

  const parsedPages = [];
  const followedUrls = new Set();
  for (const request of requests) {
    try {
      const searchPages = await collectGeneCopoeiaSearchRequestPages(request, searchSymbol, options);
      parsedPages.push(...searchPages.map((page) => page.parsed));
      for (const pageResult of searchPages) {
        const followUps = extractGeneCopoeiaSearchResultPageRequests(pageResult.html, pageResult.request, searchSymbol).slice(0, 5);
        for (const followRequest of followUps) {
          const followKey = geneCopoeiaPageRequestKey(followRequest);
          if (followedUrls.has(followKey)) continue;
          followedUrls.add(followKey);
          try {
            const linkedHtml = await fetchGeneCopoeiaCatalogPageHtml(followRequest);
            parsedPages.push(
              parseGeneCopoeiaCatalogHtmlRecords(linkedHtml, {
                sourceName: `GeneCopoeia ${searchSymbol} linked catalog page`,
                sourceUrl: followRequest.url,
                fileName: `${searchSymbol} linked GeneCopoeia page`
              })
            );
          } catch (error) {
            geneCopoeiaCrawlerNetworkState.failures += 1;
            geneCopoeiaCrawlerNetworkState.firstError ||= error.message || "GeneCopoeia linked page failed";
          }
        }
      }
    } catch (error) {
      geneCopoeiaCrawlerNetworkState.failures += 1;
      geneCopoeiaCrawlerNetworkState.firstError ||= error.message || "GeneCopoeia search failed";
    }
  }

  if (!parsedPages.length) {
    throw new Error(geneCopoeiaCrawlerNetworkState.firstError || "No GeneCopoeia search page could be fetched");
  }

  const records = mergeGeneCopoeiaPrefixCatalogRecords([], parsedPages.flatMap((page) => page.records)).filter((record) =>
    geneCopoeiaImportedRecordMatchesSymbol(record, searchSymbol)
  );
  const counts = mergeGeneCopoeiaCounts(parsedPages.map((page) => page.counts).filter(Boolean));
  const parsedSymbol = parsedPages.map((page) => page.symbol).find(Boolean) || searchSymbol;
  const sourceUrl = parsedPages.map((page) => page.sourceUrl).find((url) => /^https?:/i.test(url)) || getGeneCopoeiaGeneSearchUrl(searchSymbol);
  return { records, counts, symbol: parsedSymbol, sourceUrl };
}

async function collectGeneCopoeiaSearchRequestPages(request, searchSymbol, options = {}) {
  const results = [];
  const seenPageRequests = new Set();
  const seenRecordKeys = new Set();
  const maxPages = geneCopoeiaSearchRequestPageLimit(request);
  let page = Math.max(1, Number(request.page) || 1);
  let pageSize = Math.max(1, Number(request.length) || 100);
  let expectedTotal = null;
  let duplicatePages = 0;

  while (page <= maxPages) {
    const pageRequest = geneCopoeiaSearchPagedRequest(request, page, pageSize);
    const pageKey = geneCopoeiaPageRequestKey(pageRequest);
    if (seenPageRequests.has(pageKey)) break;
    seenPageRequests.add(pageKey);
    if (typeof options.onProgress === "function") {
      options.onProgress({
        tab: geneCopoeiaSearchTypeLabel(pageRequest.searchType),
        page,
        records: seenRecordKeys.size,
        total: expectedTotal
      });
    }

    const html = await fetchGeneCopoeiaCatalogPageHtml(pageRequest);
    const sourceUrl =
      pageRequest.method === "POST" ? getGeneCopoeiaSearchUrl(pageRequest.searchType, pageRequest.term) : pageRequest.url;
    const parsed = parseGeneCopoeiaCatalogHtmlRecords(html, {
      sourceName: pageRequest.source.sourceName,
      sourceUrl,
      fileName: `${searchSymbol} ${geneCopoeiaSearchTypeLabel(pageRequest.searchType)} page ${page}`,
      searchSymbol,
      searchType: pageRequest.searchType,
      request: pageRequest
    });
    const snapshot = await saveGeneCopoeiaSearchPageSnapshot({
      html: parsed.snapshotHtml || html,
      request: pageRequest,
      parsed,
      searchSymbol,
      sourceUrl
    });
    results.push({ parsed, html, request: pageRequest, snapshot });

    const newRecords = addGeneCopoeiaSearchRecordKeys(parsed.records, seenRecordKeys, searchSymbol);
    const pageInfo = parsed.pageInfo || null;
    const inferredPageSize = pageInfo?.pageSize || parsed.records.length || pageSize;
    if (inferredPageSize > 0) pageSize = inferredPageSize;
    expectedTotal = geneCopoeiaSearchExpectedTotal(expectedTotal, parsed, pageRequest);
    if (typeof options.onPageCaptured === "function") {
      options.onPageCaptured({
        parsed,
        request: pageRequest,
        snapshot,
        page,
        newRecords,
        capturedRecords: seenRecordKeys.size,
        expectedTotal
      });
    }

    if (!shouldContinueGeneCopoeiaSearchPagination(pageRequest, parsed, searchSymbol, {
      expectedTotal,
      capturedRecords: seenRecordKeys.size,
      newRecords,
      page
    })) {
      break;
    }
    duplicatePages = newRecords ? 0 : duplicatePages + 1;
    if (duplicatePages > 0) break;
    page += 1;
  }

  return results;
}

function geneCopoeiaSearchPagedRequest(request, page, pageSize) {
  const start = Math.max(0, (page - 1) * pageSize);
  return {
    ...request,
    page,
    start,
    length: pageSize
  };
}

function geneCopoeiaSearchExpectedTotal(currentTotal, parsed, request) {
  const totals = [currentTotal, parsed.pageInfo?.total];
  if (request.searchType === "4") totals.push(parsed.counts?.gene);
  if (request.searchType === "2") totals.push(parsed.counts?.products);
  if (request.searchType === "3") totals.push(parsed.counts?.web);
  return Math.max(0, ...totals.map((value) => numberOrNull(value) || 0)) || null;
}

function shouldContinueGeneCopoeiaSearchPagination(request, parsed, searchSymbol, status) {
  if (request.method !== "POST" || request.searchType !== "4") return false;
  const total = numberOrNull(status.expectedTotal);
  if (!total) return false;
  const pageInfo = parsed.pageInfo || null;
  const visibleEnd = numberOrNull(pageInfo?.end);
  const rowCount = addGeneCopoeiaSearchRecordKeys(parsed.records, new Set(), searchSymbol);
  if (status.capturedRecords >= total) return false;
  if (visibleEnd && visibleEnd >= total) return false;
  if (!rowCount) return false;
  if (status.page > 1 && !status.newRecords) return false;
  return true;
}

function addGeneCopoeiaSearchRecordKeys(records, seenRecordKeys, searchSymbol) {
  let added = 0;
  records.forEach((record) => {
    if (!geneCopoeiaImportedRecordMatchesSymbol(record, searchSymbol)) return;
    const key = geneCopoeiaSearchRecordKey(record);
    if (!key || seenRecordKeys.has(key)) return;
    seenRecordKeys.add(key);
    added += 1;
  });
  return added;
}

function geneCopoeiaSearchRecordKey(record) {
  const normalized = normalizeGeneCopoeiaPrefixCatalog(record);
  return normalized?.recordKey || normalize([record.catalog, record.gene, record.type, record.vector, record.url].join("|"));
}

function geneCopoeiaSearchRequestPageLimit(request) {
  if (request.searchType === "4") return 50;
  return 1;
}

function geneCopoeiaSearchTypeLabel(searchType) {
  return (
    {
      "1": "Category tab",
      "2": "Products tab",
      "3": "Web tab",
      "4": "Gene tab"
    }[searchType] || "Search tab"
  );
}

async function saveGeneCopoeiaSearchPageSnapshot({ html, request, parsed, searchSymbol, sourceUrl }) {
  const tab = geneCopoeiaSearchTypeLabel(request.searchType);
  const savedMhtml = await saveGeneCopoeiaMhtmlSnapshotViaLocalServer({
    html,
    symbol: searchSymbol,
    tab,
    page: request.page || 1,
    sourceUrl
  });
  const snapshot = {
    id: geneCopoeiaSearchPageSnapshotId({ symbol: searchSymbol, tab, page: request.page || 1, sourceUrl }),
    symbol: searchSymbol,
    tab,
    searchType: request.searchType || "",
    term: request.term || "",
    page: request.page || 1,
    start: request.start || 0,
    length: request.length || parsed.pageInfo?.pageSize || parsed.records.length || "",
    sourceUrl,
    savedMhtmlPath: savedMhtml?.path || "",
    savedMhtmlFile: savedMhtml?.fileName || "",
    counts: parsed.counts || null,
    pageInfo: parsed.pageInfo || null,
    rowCount: parsed.records.length,
    sampleRows: parsed.records
      .filter((record) => !searchSymbol || geneCopoeiaImportedRecordMatchesSymbol(record, searchSymbol))
      .slice(0, 10)
      .map(compactGeneCopoeiaSearchRow),
    capturedAt: new Date().toISOString()
  };
  persistGeneCopoeiaSearchPageSnapshot(snapshot);
  return snapshot;
}

function geneCopoeiaSearchPageSnapshotId({ symbol, tab, page, sourceUrl }) {
  return [canonicalGeneSymbol(symbol), normalize(tab), page || 1, sourceUrl].join("|");
}

function persistGeneCopoeiaSearchPageSnapshot(snapshot) {
  state.geneCopoeiaSearchPageSnapshots = [
    snapshot,
    ...state.geneCopoeiaSearchPageSnapshots.filter((item) => item.id !== snapshot.id)
  ].slice(0, 200);
  saveGeneCopoeiaSearchPageSnapshots();
}

function compactGeneCopoeiaSearchRow(record) {
  return {
    product: record.product || record.delivery || "",
    format: record.format || record.vector || "",
    productId: record.productId || record.catalog || "",
    accession: record.accession || "",
    accessionUrl: record.accessionUrl || "",
    symbol: record.gene || "",
    alias: (record.geneAliases || []).join(", "),
    species: record.species || "",
    description: record.description || record.assay || "",
    productUrl: record.productUrl || record.url || ""
  };
}

async function saveGeneCopoeiaMhtmlSnapshotViaLocalServer({ html, symbol, tab, page, sourceUrl }) {
  if (!isLocalPortalServer() || !html) return null;
  const payload = JSON.stringify({ html, symbol, tab, page, sourceUrl });
  for (const endpoint of geneCopoeiaMhtmlSaveEndpoints()) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      });
      if (response.status === 404) continue;
      if (!response.ok) throw new Error(`MHTML save endpoint returned ${response.status}`);
      geneCopoeiaCrawlerNetworkState.mhtmlSaveEndpoint = endpoint;
      return response.json();
    } catch (error) {
      geneCopoeiaCrawlerNetworkState.firstError ||= error.message;
    }
  }
  return null;
}

function geneCopoeiaMhtmlSaveEndpoints() {
  if (geneCopoeiaCrawlerNetworkState.mhtmlSaveEndpoint) return [geneCopoeiaCrawlerNetworkState.mhtmlSaveEndpoint];
  return unique([
    `${window.location.origin}/api/save-genecopoeia-mhtml`,
    "http://127.0.0.1:8767/api/save-genecopoeia-mhtml",
    "http://localhost:8767/api/save-genecopoeia-mhtml",
    "http://127.0.0.1:8766/api/save-genecopoeia-mhtml",
    "http://localhost:8766/api/save-genecopoeia-mhtml",
    "http://127.0.0.1:8765/api/save-genecopoeia-mhtml",
    "http://localhost:8765/api/save-genecopoeia-mhtml"
  ]);
}

function geneCopoeiaCrawlerNetworkStatusNote(download = {}) {
  if (download.usedLocalProxy || geneCopoeiaCrawlerNetworkState.usedLocalProxy) {
    return " Local crawler proxy was used, so browser CORS did not limit the download.";
  }
  if (download.localProxyUnavailable || geneCopoeiaCrawlerNetworkState.localProxyUnavailable) {
    return " Local crawler proxy was not available; if live rows are still missing, start the app with `node server.js` and run the download again.";
  }
  if (download.fetchFailures || geneCopoeiaCrawlerNetworkState.failures) {
    return ` ${download.fetchFailures || geneCopoeiaCrawlerNetworkState.failures} live page request(s) failed${geneCopoeiaCrawlerNetworkState.firstError ? ` (${geneCopoeiaCrawlerNetworkState.firstError})` : ""}.`;
  }
  return "";
}

function hasCurrentGeneCopoeiaCatalogCache() {
  return state.prefixCatalogs.length > 0 && !prefixCatalogCacheNeedsRefresh();
}

function ensureGeneCopoeiaCatalogProductTypeOptions() {
  ensureSelectOption(els.productTypeFilter, "ORF/control vector catalog");
  ensureSelectOption(els.productTypeFilter, "Antibody product");
  ensureSelectOption(els.productTypeFilter, "Recombinant protein");
  ensureSelectOption(els.productTypeFilter, "qPCR primers");
  ensureSelectOption(els.productTypeFilter, "miRNA products");
  ensureSelectOption(els.productTypeFilter, "GeneCopoeia gene-tab product");
}

function checkpointGeneCopoeiaCatalogDownload(records, options = {}) {
  if (!records?.length) return { savedTotal: state.prefixCatalogs.length, added: 0 };
  const before = state.prefixCatalogs.length;
  state.prefixCatalogs = mergeGeneCopoeiaPrefixCatalogRecords(state.prefixCatalogs, records);
  saveGeneCopoeiaPrefixCatalogs({ complete: Boolean(options.complete) });
  applyGeneCopoeiaPrefixCatalogs({ persist: false });
  const added = Math.max(0, state.prefixCatalogs.length - before);
  geneCopoeiaCrawlerSavedTotal = state.prefixCatalogs.length;
  queueLocalSearchRefresh();
  return { savedTotal: state.prefixCatalogs.length, added };
}

function parseGeneCopoeiaMhtmlCatalogRecords(rawText, fileName = "GeneCopoeia MHTML") {
  const sourceUrl = extractMhtmlContentLocation(rawText) || "https://www.genecopoeia.com/product/search3/";
  const html = extractHtmlFromMhtml(rawText);
  return parseGeneCopoeiaCatalogHtmlRecords(html, { sourceName: fileName, sourceUrl, fileName });
}

function parseGeneCopoeiaCatalogHtmlRecords(
  html,
  {
    sourceName = "GeneCopoeia search",
    sourceUrl = "https://www.genecopoeia.com/product/search3/",
    fileName = "GeneCopoeia search",
    searchSymbol = "",
    searchType = "",
    request = null
  } = {}
) {
  const serviceResult = parseGeneCopoeiaSearchServiceJsonRecords(html, {
    sourceName,
    sourceUrl,
    fileName,
    searchSymbol,
    searchType,
    request
  });
  if (serviceResult) return serviceResult;

  const doc = new DOMParser().parseFromString(html, "text/html");
  const title = normalizeWhitespace(doc.querySelector("title")?.textContent || sourceName || fileName);
  const geneTabRecords = parseGeneCopoeiaGeneTabTableRows(doc, { sourceName: title, sourceUrl, fileName });
  const counts = parseGeneCopoeiaCountsFromDocument(doc, geneTabRecords);
  const pageInfo = parseGeneCopoeiaPageInfoFromDocument(doc, geneTabRecords);
  const symbol = extractGeneCopoeiaMhtmlSearchSymbol(doc, geneTabRecords);
  const records = [
    ...geneTabRecords,
    ...parseGeneCopoeiaTextTableRows(html, { sourceName: title, sourceUrl, fileName }),
    ...parseGeneCopoeiaPrefixCatalogHtml(html, { prefix: "Reagents", sourceName: title, sourceUrl })
  ];
  return { records: mergeGeneCopoeiaPrefixCatalogRecords([], records), counts, pageInfo, title, sourceUrl, symbol };
}

function parseGeneCopoeiaSearchServiceJsonRecords(rawContent, source = {}) {
  const payload = parseGeneCopoeiaSearchServiceJson(rawContent);
  if (!payload) return null;

  const rows = Array.isArray(payload.data) ? payload.data : [];
  const sourceUrl = source.sourceUrl || getGeneCopoeiaGeneSearchUrl(source.searchSymbol || "");
  const baseUrl = source.request?.url || sourceUrl || "https://www.genecopoeia.com/product/search3/";
  const title = normalizeWhitespace(source.sourceName || source.fileName || "GeneCopoeia live Gene-tab service");
  const records = rows
    .map((row, index) => geneCopoeiaSearchServiceRowRecord(row, { ...source, sourceName: title, sourceUrl, baseUrl, index }))
    .filter(Boolean);
  const symbol = primaryGeneTabSymbol(records, source.searchSymbol) || canonicalGeneSymbol(source.searchSymbol);
  const total = maxGeneCopoeiaCount(payload.cou, payload.recordsTotal, payload.iTotalRecords, payload.recordsFiltered, records.length);
  const counts = normalizeGeneCopoeiaCounts({
    gene: total,
    products: null,
    web: null,
    note: "Live GeneCopoeia services.php Gene-tab count",
    updatedAt: todayIsoDate()
  });
  const rowCount = records.length;
  const startOffset = numberOrNull(source.request?.start) || 0;
  const pageInfo = rowCount || total
    ? {
        start: rowCount ? startOffset + 1 : 0,
        end: startOffset + rowCount,
        total: total || rowCount,
        pageSize: rowCount,
        rowCount
      }
    : null;
  const snapshotHtml = geneCopoeiaServiceRecordsSnapshotHtml({
    title,
    symbol,
    sourceUrl,
    records,
    total: total || rowCount
  });

  return {
    records: mergeGeneCopoeiaPrefixCatalogRecords([], records),
    counts,
    pageInfo,
    title,
    sourceUrl,
    symbol,
    snapshotHtml
  };
}

function parseGeneCopoeiaSearchServiceJson(rawContent) {
  const text = String(rawContent || "").trim();
  if (!/^\{[\s\S]*\}$/.test(text)) return null;
  try {
    const payload = JSON.parse(text);
    if (!payload || !Array.isArray(payload.data)) return null;
    return payload;
  } catch {
    return null;
  }
}

function geneCopoeiaSearchServiceRowRecord(row, source) {
  if (!Array.isArray(row) || row.length < 7) return null;
  const family = normalizeWhitespace(row[0]);
  const category = normalizeWhitespace(row[1]);
  const catalogCell = geneCopoeiaServiceCellInfo(row[2], source.baseUrl);
  const accessionCell = geneCopoeiaServiceCellInfo(row[3], source.baseUrl);
  const catalog = normalizeGeneCopoeiaCatalogNumber(catalogCell.text);
  const accession = accessionCell.text;
  const gene = canonicalGeneSymbol(row[4]);
  const aliases = normalizeWhitespace(row[5]);
  const species = normalizeWhitespace(row[6]);
  const description = normalizeWhitespace(row[7]);
  const url = catalogCell.url || getGeneCopoeiaProductIdSearchUrl(catalog);
  if (!looksLikeGeneCopoeiaGeneTabRow({ family, category, catalog, accession, gene, species, description, url })) return null;
  return {
    catalog,
    prefix: "Gene tab",
    name: [gene, family, category, accession].filter(Boolean).join(" "),
    gene: gene || canonicalGeneSymbol(source.searchSymbol) || "Gene target",
    product: family,
    format: category,
    productId: catalog,
    accession,
    accessionUrl: accessionCell.url || url,
    productUrl: url,
    description,
    geneAliases: aliases
      .split(",")
      .map((alias) => alias.trim())
      .filter(Boolean),
    type: geneCopoeiaGeneTabProductType(family, category),
    species: species || "All",
    vector: category || family || "GeneCopoeia gene-tab result",
    delivery: family || "GeneCopoeia catalog",
    assay: description || accession || "GeneCopoeia live Gene-tab result",
    price: "See GeneCopoeia",
    url,
    sourceName: source.sourceName,
    sourceUrl: source.sourceUrl,
    searchTerms: [catalog, accession, gene, aliases, species, description, family, category, source.fileName],
    capturedAt: todayIsoDate()
  };
}

function geneCopoeiaServiceCellInfo(value, baseUrl) {
  const html = String(value ?? "");
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const link = doc.querySelector("a[href]");
  return {
    text: normalizeWhitespace(doc.body?.textContent || html),
    url: link ? absoluteGeneCopoeiaUrl(link.getAttribute("href"), baseUrl) : ""
  };
}

function absoluteGeneCopoeiaUrl(href, baseUrl = "https://www.genecopoeia.com/") {
  try {
    return new URL(href || "", baseUrl || "https://www.genecopoeia.com/").toString();
  } catch {
    return "";
  }
}

function geneCopoeiaServiceRecordsSnapshotHtml({ title, symbol, sourceUrl, records, total }) {
  const headers = ["Product", "Format", "Product ID", "Accession", "Symbol", "Alias", "Species", "Description"];
  const rowsHtml = records
    .map((record) => {
      const cells = [
        { text: record.product },
        { text: record.format },
        record.productUrl
          ? { html: `<a href="${escapeHtml(record.productUrl)}" target="_blank">${escapeHtml(record.productId || record.catalog)}</a>` }
          : { text: record.productId || record.catalog },
        record.accessionUrl
          ? { html: `<a href="${escapeHtml(record.accessionUrl)}" target="_blank">${escapeHtml(record.accession)}</a>` }
          : { text: record.accession },
        { text: record.gene },
        { text: (record.geneAliases || []).join(", ") },
        { text: record.species },
        { text: record.description }
      ];
      return `<tr>${cells.map((cell) => `<td>${cell.html || escapeHtml(cell.text)}</td>`).join("")}</tr>`;
    })
    .join("");
  const end = records.length;
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
</head>
<body>
  <h1>GeneCopoeia Gene-tab service results for ${escapeHtml(symbol)}</h1>
  <p>Source: <a href="${escapeHtml(sourceUrl)}">${escapeHtml(sourceUrl)}</a></p>
  <p>Showing ${end ? 1 : 0} to ${end} of ${escapeHtml(total || end)} entries</p>
  <table id="lenti_search_detail">
    <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
}

function parseGeneCopoeiaPageInfoFromDocument(doc, records = []) {
  const text = normalizeWhitespace(doc.body?.textContent || "");
  const showing = parseShowingEntries(text);
  const rowCount = records.length;
  if (showing) return { ...showing, rowCount };
  if (!rowCount) return null;
  return {
    start: 1,
    end: rowCount,
    total: rowCount,
    pageSize: rowCount,
    rowCount
  };
}

function extractGeneCopoeiaMhtmlSearchSymbol(doc, records = []) {
  const countsByGene = records.reduce((counts, record) => {
    const gene = canonicalGeneSymbol(record.gene);
    if (!gene) return counts;
    counts.set(gene, (counts.get(gene) || 0) + 1);
    return counts;
  }, new Map());
  const dominantGene = [...countsByGene.entries()].sort((a, b) => b[1] - a[1])[0];
  if (dominantGene?.[0] && dominantGene[1] >= 2) return dominantGene[0];

  const text = doc.body?.textContent || "";
  const resultMatch = text.match(/Results\s+for\s+["']([^"']+)["']/i);
  const fromHeading = canonicalGeneSymbol(resultMatch?.[1] || "");
  return dominantGene?.[0] || fromHeading || "";
}

function extractHtmlFromMhtml(rawText) {
  const raw = String(rawText || "");
  const htmlHeader = raw.match(/Content-Type:\s*text\/html([\s\S]*?)\r?\n\r?\n/i)?.[1] || "";
  const htmlPart =
    raw.match(/Content-Type:\s*text\/html[\s\S]*?\r?\n\r?\n([\s\S]*?)(?:\r?\n------[^\r\n]+|$)/i)?.[1] ||
    raw.match(/<!DOCTYPE html[\s\S]*/i)?.[0] ||
    raw;
  if (/Content-Transfer-Encoding:\s*base64/i.test(htmlHeader)) return decodeBase64Text(htmlPart);
  return decodeQuotedPrintableText(htmlPart);
}

function decodeQuotedPrintableText(text) {
  return String(text || "")
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function decodeBase64Text(text) {
  const cleaned = String(text || "").replace(/\s+/g, "");
  if (!cleaned) return "";
  try {
    const binary = atob(cleaned);
    if (typeof TextDecoder === "function") {
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return new TextDecoder("utf-8").decode(bytes);
    }
    return binary;
  } catch {
    return text;
  }
}

function extractMhtmlContentLocation(rawText) {
  const match = String(rawText || "").match(/(?:Snapshot-Content-Location|Content-Location):\s*(https?:\/\/[^\r\n]+)/i);
  return match?.[1]?.trim() || "";
}

function parseGeneCopoeiaGeneTabTableRows(doc, source) {
  const records = [];
  const tables = Array.from(doc.querySelectorAll("table")).filter(isGeneCopoeiaSearchResultTable);
  const rows = tables.length
    ? tables.flatMap((table) => geneCopoeiaSearchTableRows(table))
    : Array.from(doc.querySelectorAll("tr")).map((row) => ({ row, headers: [] }));
  rows.forEach(({ row, headers }) => {
    const cellNodes = Array.from(row.querySelectorAll("td"));
    const cells = cellNodes.map((cell) => normalizeWhitespace(cell.textContent));
    if (cells.length < 3) return;
    const hasHeaders = headers.some(Boolean);
    const values = geneCopoeiaSearchRowValues(cells, headers);
    const catalog = values.catalog || (!hasHeaders ? cells[2] : "");
    const accession = values.accession || (!hasHeaders ? cells[3] : "");
    const gene = values.symbol || values.gene || (!hasHeaders ? cells[4] : "");
    const aliases = values.alias || (!hasHeaders ? cells[5] : "");
    const species = values.species || (!hasHeaders ? cells[6] : "");
    const description = values.description || (!hasHeaders ? cells[7] : "");
    const family = values.product || values.product_type || geneCopoeiaStaticTableProductFamily({ ...source, catalog, description });
    const category =
      values.format ||
      values.vector_type ||
      values.vector ||
      (!hasHeaders ? cells[1] : geneCopoeiaStaticTableProductFormat({ ...source, catalog, description }));
    const link = geneCopoeiaCatalogCellLink(row, cellNodes, headers) || row.querySelector("td:nth-child(3) a[href], a[href]");
    const url = link ? new URL(link.getAttribute("href"), source.sourceUrl || "https://www.genecopoeia.com/").toString() : getGeneCopoeiaProductIdSearchUrl(catalog);
    const accessionLink = geneCopoeiaAccessionCellLink(row, cellNodes, headers);
    const accessionUrl = accessionLink
      ? new URL(accessionLink.getAttribute("href"), source.sourceUrl || "https://www.genecopoeia.com/").toString()
      : "";
    if (!looksLikeGeneCopoeiaGeneTabRow({ family, category, catalog, accession, gene, species, description, url })) return;
    records.push({
      catalog,
      prefix: "Gene tab",
      name: [gene, family, category, accession].filter(Boolean).join(" "),
      gene: gene || "Gene target",
      product: family,
      format: category,
      productId: catalog,
      accession,
      accessionUrl,
      productUrl: url,
      description,
      geneAliases: aliases
        .split(",")
        .map((alias) => alias.trim())
        .filter(Boolean),
      type: geneCopoeiaGeneTabProductType(family, category),
      species: species || "All",
      vector: category || family || "GeneCopoeia gene-tab result",
      delivery: family || "GeneCopoeia catalog",
      assay: description || accession || "GeneCopoeia gene search result",
      price: "See GeneCopoeia",
      url,
      sourceName: source.sourceName,
      sourceUrl: source.sourceUrl,
      searchTerms: [catalog, accession, gene, aliases, species, description, family, category, source.fileName],
      capturedAt: todayIsoDate()
    });
  });
  return records;
}

function isGeneCopoeiaSearchResultTable(table) {
  const headers = geneCopoeiaSearchTableHeaders(table);
  if (!headers.length) return false;
  const headerText = headers.join(" ");
  return headers.includes("catalog") && /\b(product|format|accession|symbol|gene|species|description)\b/.test(headerText);
}

function geneCopoeiaSearchTableRows(table) {
  const headers = geneCopoeiaSearchTableHeaders(table);
  return Array.from(table.querySelectorAll("tbody tr, tr")).map((row) => ({ row, headers }));
}

function geneCopoeiaSearchTableHeaders(table) {
  return Array.from(table.querySelectorAll("thead th, tr:first-child th")).map((header) =>
    geneCopoeiaSearchHeaderKey(header.textContent)
  );
}

function geneCopoeiaSearchHeaderKey(value) {
  const text = normalize(value.replace(/\u00a0/g, " "));
  if (!text) return "";
  if (text.includes("product id") || text.includes("cat no") || text.includes("cat number") || text.includes("catalog")) return "catalog";
  if (text === "product" || text.includes("product format")) return "product";
  if (text.includes("product type")) return "product_type";
  if (text === "format") return "format";
  if (text.includes("accession")) return "accession";
  if (text.includes("symbol")) return "symbol";
  if (text === "gene" || text.includes("gene symbol")) return "gene";
  if (text.includes("alias")) return "alias";
  if (text.includes("species")) return "species";
  if (text.includes("description")) return "description";
  if (text === "vector") return "vector";
  if (text.includes("vector type")) return "vector_type";
  return text;
}

function geneCopoeiaSearchRowValues(cells, headers) {
  return cells.reduce((values, cell, index) => {
    const key = headers[index];
    if (key && !values[key]) values[key] = cell;
    return values;
  }, {});
}

function geneCopoeiaCatalogCellLink(row, cellNodes, headers) {
  const catalogIndex = headers.findIndex((header) => header === "catalog");
  return cellNodes[catalogIndex]?.querySelector("a[href]") || row.querySelector("a[href]");
}

function geneCopoeiaAccessionCellLink(row, cellNodes, headers) {
  const accessionIndex = headers.findIndex((header) => header === "accession");
  if (accessionIndex >= 0) return cellNodes[accessionIndex]?.querySelector("a[href]") || null;
  return cellNodes[3]?.querySelector("a[href]") || null;
}

function geneCopoeiaStaticTableProductFamily(source = {}) {
  const text = normalize([source.sourceName, source.fileName, source.catalog, source.description].join(" "));
  if (text.includes("qpcr") || text.includes("primer")) return "qPCR";
  if (text.includes("antibody")) return "Antibody";
  if (text.includes("protein")) return "Proteins";
  if (text.includes("crispr") || text.includes("talen")) return "CRISPR/TALEN";
  if (text.includes("shrna")) return "shRNA";
  if (text.includes("mirna")) return "miRNA";
  if (text.includes("orf") || text.includes("clone") || /^GC-/i.test(source.catalog || "")) return "ORF cDNA";
  return "GeneCopoeia";
}

function geneCopoeiaStaticTableProductFormat(source = {}) {
  const text = normalize([source.sourceName, source.fileName, source.catalog, source.description].join(" "));
  if (text.includes("lentiviral")) return "lentiviral particles";
  if (text.includes("aav")) return "AAV particles";
  if (text.includes("primer")) return "primers";
  if (text.includes("antibody")) return "antibody";
  if (text.includes("protein")) return "protein";
  if (text.includes("crispr") || text.includes("talen")) return "genome editing clone";
  if (text.includes("clone") || /^GC-/i.test(source.catalog || "")) return "clones";
  return "catalog product";
}

function looksLikeGeneCopoeiaGeneTabRow(row) {
  if (!row.catalog) return false;
  if (!/genecopoeia\.com|\/search\//i.test(row.url || "")) return false;
  if (!looksLikeGeneCopoeiaProductId(row.catalog)) return false;
  if (!row.gene && !row.accession && !row.species && !row.description) return false;
  return looksLikeGeneCopoeiaProductId(row.catalog) || /\b(clone|orf|cdna|crispr|talen|qpcr|primer|protein|antibody|shrna|sirna|mirna|aav|lentivirus|recombinant)\b/i.test(
    [row.family, row.category, row.description].join(" ")
  );
}

function looksLikeGeneCopoeiaProductId(catalog) {
  const normalizedCatalog = normalizeGeneCopoeiaCatalogNumber(catalog);
  return Boolean(geneCopoeiaCatalogPrefix(normalizedCatalog)) || isGeneCopoeiaGeneTabCatalog(normalizedCatalog);
}

function parseGeneCopoeiaTextTableRows(html, source) {
  const text = htmlToText(html);
  const records = [];
  text
    .split(/\r?\n/)
    .map((line) => normalizeWhitespace(line))
    .filter(Boolean)
    .forEach((line) => {
      const parsed = parseGeneCopoeiaDelimitedCloneRow(line) || parseGeneCopoeiaWhitespaceCloneRow(line);
      if (!parsed) return;
      const catalog = normalizeGeneCopoeiaCatalogNumber(parsed.catalog);
      if (!looksLikeGeneCopoeiaProductId(catalog)) return;
      const family = geneCopoeiaStaticTableProductFamily({ ...source, catalog, description: parsed.description });
      const category = geneCopoeiaStaticTableProductFormat({ ...source, catalog, description: parsed.description });
      records.push({
        catalog,
        prefix: "Gene tab",
        name: [parsed.gene, family, category, parsed.accession].filter(Boolean).join(" "),
        gene: parsed.gene,
        geneAliases: [],
        type: geneCopoeiaGeneTabProductType(family, category),
        species: parsed.species || "All",
        vector: category,
        delivery: family,
        assay: parsed.description || parsed.accession || "GeneCopoeia static catalog row",
        price: "See GeneCopoeia",
        url: getGeneCopoeiaProductIdSearchUrl(catalog),
        sourceName: source.sourceName,
        sourceUrl: source.sourceUrl,
        searchTerms: [catalog, parsed.accession, parsed.gene, parsed.species, parsed.description, source.fileName],
        capturedAt: todayIsoDate()
      });
    });
  return records;
}

function parseGeneCopoeiaDelimitedCloneRow(line) {
  if (!line.includes("|")) return null;
  const cells = line
    .split("|")
    .map((cell) => normalizeWhitespace(cell))
    .filter(Boolean);
  if (cells.length < 6) return null;
  const [gene, accession, species, description, , catalog] = cells;
  if (!isLikelyGeneSymbol(gene) || !looksLikeAccession(accession)) return null;
  return { gene: canonicalGeneSymbol(gene), accession, species, description, catalog };
}

function parseGeneCopoeiaWhitespaceCloneRow(line) {
  const match = line.match(
    /^([A-Z0-9-]{2,24})\s+((?:N[MR]_|X[MR]_|BC|J|Y|DQ|AY|AK)[A-Za-z0-9_.-]+)\s+(Human|Mouse|Rat|SARS-CoV-2|MERS-CoV)\s+(.+?)\s+\d{2,8}\s+((?:GC|OC)-[A-Za-z0-9_.-]+|[A-Za-z]{1,8}\d{2,8}(?:[-_.][A-Za-z0-9]+)*)$/i
  );
  if (!match || !isLikelyGeneSymbol(match[1])) return null;
  return {
    gene: canonicalGeneSymbol(match[1]),
    accession: match[2],
    species: match[3],
    description: normalizeWhitespace(match[4]),
    catalog: match[5]
  };
}

function looksLikeAccession(value) {
  return /^(?:N[MR]_|X[MR]_|BC|J|Y|DQ|AY|AK)[A-Za-z0-9_.-]+$/i.test(String(value || "").trim());
}

function geneCopoeiaGeneTabProductType(family, category) {
  const text = normalize([family, category].join(" "));
  if (text.includes("orf") || text.includes("cdna")) return "ORF cDNA clones";
  if (text.includes("crispr") || text.includes("talen")) return "CRISPR/TALEN";
  if (text.includes("shrna")) return "shRNA clones";
  if (text.includes("qpcr") || text.includes("primer")) return "qPCR primers";
  if (text.includes("protein")) return "Recombinant protein";
  if (text.includes("antibody")) return "Antibody product";
  if (text.includes("mirna")) return "miRNA products";
  return "GeneCopoeia gene-tab product";
}

function normalizeWhitespace(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

async function fetchGeneCopoeiaPrefixCatalogs({ onProgress } = {}) {
  const sources = geneCopoeiaCatalogCrawlerSources();

  const stats = { pagesVisited: 0, recordsFound: 0, fetchFailures: 0, usedLocalProxy: false, localProxyUnavailable: false };
  const allRecords = [];

  for (const [index, source] of sources.entries()) {
    const pageDownload = await fetchGeneCopoeiaPrefixSourcePages(source, {
      onProgress: (progress) => onProgress?.({ ...progress, sourceIndex: index + 1, sourceTotal: sources.length }),
      onCheckpoint: (records, options) => checkpointGeneCopoeiaCatalogDownload(records, options)
    });
    stats.pagesVisited += pageDownload.pagesVisited;
    stats.recordsFound += pageDownload.records.length;
    stats.fetchFailures += pageDownload.fetchFailures || 0;
    stats.usedLocalProxy = stats.usedLocalProxy || pageDownload.usedLocalProxy;
    stats.localProxyUnavailable = stats.localProxyUnavailable || pageDownload.localProxyUnavailable;
    allRecords.push(...pageDownload.records);
  }

  return { records: allRecords, ...stats };
}

function geneCopoeiaCatalogCrawlerSources() {
  const coreSources = [
    {
      prefix: "Reagents",
      sourceName: "GeneCopoeia Reagents menu",
      sourceUrl: "https://www.genecopoeia.com/product/reagents/",
      sourceUrls: [
        "https://www.genecopoeia.com/product/reagents/",
        "https://www.genecopoeia.com/product/qpcr-products/",
        "https://www.genecopoeia.com/product/anti-tag-antibody/",
        "https://www.genecopoeia.com/product/recombinant-proteins/",
        "https://www.genecopoeia.com/product/mirna/",
        "https://www.genecopoeia.com/product/gene-qpcr-array/",
        "https://www.genecopoeia.com/product/qpcr-mirna/",
        "https://www.genecopoeia.com/product/luciferase-assays/"
      ],
      followLinks: true,
      linkMaxDepth: 1,
      searchTerms: []
    },
    {
      prefix: "EX-",
      sourceName: "GeneCopoeia controls and reporter vectors",
      sourceUrl: "https://www.genecopoeia.com/product/reporter-vector-controls/",
      searchTerms: ["EX-", "EX", "ORF clone", "expression clone", "control vector"]
    },
    {
      prefix: "Antibody",
      sourceName: "GeneCopoeia antibody products",
      sourceUrl: "https://www.genecopoeia.com/product/anti-tag-antibody/",
      sourceUrls: ["https://www.genecopoeia.com/product/anti-tag-antibody/", "https://www.genecopoeia.com/product/antibody-and-protein/"],
      searchTerms: ["mAb-", "pAb-", "CGAB", "antibody", "anti-tag antibody", "antibody products"]
    },
    {
      prefix: "hRP-",
      sourceName: "GeneCopoeia ProteoXpres recombinant proteins",
      sourceUrl: "https://www.genecopoeia.com/product/recombinant-proteins/",
      searchTerms: ["hRP-", "hRP", "recombinant protein", "protein products"]
    },
    {
      prefix: "qPCR",
      sourceName: "GeneCopoeia qPCR products and primers",
      sourceUrl: "https://www.genecopoeia.com/product/qpcr-products/",
      sourceUrls: [
        "https://www.genecopoeia.com/product/reagents/",
        "https://www.genecopoeia.com/product/qpcr-products/",
        "https://www.genecopoeia.com/product/qpcr-products/qpcr-kits-and-primers/qpcr-primers/",
        "https://www.genecopoeia.com/product/qpcr-mirna/",
        "https://www.genecopoeia.com/product/gene-qpcr-array/"
      ],
      followLinks: true,
      linkMaxDepth: 2,
      searchTerms: ["qPCR", "qPCR primer", "qPCR array", "HQP", "QP", "QG", "miRNA qPCR primer"]
    },
    {
      prefix: "miRNA",
      sourceName: "GeneCopoeia miRNA products",
      sourceUrl: "https://www.genecopoeia.com/product/mirna/",
      sourceUrls: [
        "https://www.genecopoeia.com/product/mirna/",
        "https://www.genecopoeia.com/product/mirna-clones/",
        "https://www.genecopoeia.com/product/qpcr-mirna/",
        "https://www.genecopoeia.com/product/mirna-target-clones/mirna-targets/"
      ],
      followLinks: true,
      linkMaxDepth: 2,
      searchTerms: ["HmiR", "MmiR", "RmiR", "HmiRQP", "miRNA", "miRNA qPCR", "miRNA clone"]
    }
  ];

  const byUrlAndPrefix = new Map();
  coreSources.forEach((source) => {
    const urls = unique([source.sourceUrl, ...(source.sourceUrls || [])]).filter(Boolean);
    const key = `${source.prefix}|${urls.join("|")}`;
    if (byUrlAndPrefix.has(key)) return;
    byUrlAndPrefix.set(key, { ...source, sourceUrls: urls });
  });
  return Array.from(byUrlAndPrefix.values());
}

async function fetchGeneCopoeiaPrefixSourcePages(source, { onProgress, onCheckpoint } = {}) {
  const queue = [
    ...unique([source.sourceUrl, ...(source.sourceUrls || [])])
      .filter(Boolean)
      .map((url) => ({ method: "GET", url, page: 1, depth: 0, source })),
    ...geneCopoeiaPrefixSearchRequests(source)
  ];
  const visited = new Set();
  const seenCatalogs = new Set();
  const records = [];
  const maxPages = geneCopoeiaPrefixPageLimit(source.prefix);
  let pagesVisited = 0;
  let fetchFailures = 0;
  let usedLocalProxy = false;
  let localProxyUnavailable = false;

  while (queue.length && pagesVisited < maxPages) {
    const request = queue.shift();
    const key = geneCopoeiaPageRequestKey(request);
    if (visited.has(key)) continue;
    visited.add(key);

    try {
      const html = await fetchGeneCopoeiaCatalogPageHtml(request);
      usedLocalProxy = usedLocalProxy || geneCopoeiaCrawlerNetworkState.usedLocalProxy;
      localProxyUnavailable = localProxyUnavailable || geneCopoeiaCrawlerNetworkState.localProxyUnavailable;
      pagesVisited += 1;
      const pageRecords = parseGeneCopoeiaPrefixCatalogHtml(html, request.source);
      const newCatalogCount = pageRecords.reduce((count, record) => {
        const catalogKey = normalize(record.catalog);
        if (!catalogKey || seenCatalogs.has(catalogKey)) return count;
        seenCatalogs.add(catalogKey);
        return count + 1;
      }, 0);
      records.push(...pageRecords);
      const checkpoint = pageRecords.length
        ? onCheckpoint?.(pageRecords, { source, pagesVisited, recordsFound: seenCatalogs.size })
        : { savedTotal: geneCopoeiaCrawlerSavedTotal || state.prefixCatalogs.length, added: 0 };
      onProgress?.({
        prefix: source.prefix,
        pagesVisited,
        pageLimit: maxPages,
        recordsFound: seenCatalogs.size,
        savedTotal: checkpoint?.savedTotal,
        savedAdded: checkpoint?.added
      });

      extractGeneCopoeiaPaginationRequests(html, request, { newCatalogCount, maxPages }).forEach((nextRequest) => {
        if (!visited.has(geneCopoeiaPageRequestKey(nextRequest)) && queue.length + visited.size < maxPages) queue.push(nextRequest);
      });
      extractGeneCopoeiaResultPageRequests(html, request).forEach((nextRequest) => {
        if (!visited.has(geneCopoeiaPageRequestKey(nextRequest)) && queue.length + visited.size < maxPages) queue.push(nextRequest);
      });
      extractGeneCopoeiaCatalogLinkRequests(html, request).forEach((nextRequest) => {
        if (!visited.has(geneCopoeiaPageRequestKey(nextRequest)) && queue.length + visited.size < maxPages) queue.push(nextRequest);
      });
    } catch (error) {
      fetchFailures += 1;
      geneCopoeiaCrawlerNetworkState.failures += 1;
      geneCopoeiaCrawlerNetworkState.firstError ||= error.message || "request failed";
      pagesVisited += 1;
      onProgress?.({ prefix: source.prefix, pagesVisited, pageLimit: maxPages, recordsFound: seenCatalogs.size });
    }
  }

  return { records, pagesVisited, fetchFailures, usedLocalProxy, localProxyUnavailable };
}

function geneCopoeiaPrefixSearchRequests(source) {
  const broadTerm = String(source.prefix || "").replace("-", "");
  const terms = unique([...(source.searchTerms || []), source.prefix, broadTerm])
    .map((term) => String(term || "").trim())
    .filter((term) => term && !["reagents", "reagent category"].includes(normalize(term)));
  return terms.flatMap((term) =>
    ["2", "3"].map((searchType) => ({
      method: "POST",
      url: "https://www.genecopoeia.com/product/search3/",
      page: 1,
      term,
      searchType,
      source
    }))
  );
}

async function fetchGeneCopoeiaCatalogPageHtml(request) {
  const proxiedHtml = await fetchGeneCopoeiaCatalogPageViaLocalServer(request);
  if (proxiedHtml !== null) return proxiedHtml;

  if (request.method === "POST") {
    const body = geneCopoeiaCatalogRequestBody(request);
    const response = await fetch(request.url, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    });
    if (!response.ok) throw new Error(`${request.source.sourceName} search returned ${response.status}`);
    return response.text();
  }

  const response = await fetch(request.url, { mode: "cors" });
  if (!response.ok) throw new Error(`${request.source.sourceName} returned ${response.status}`);
  return response.text();
}

function geneCopoeiaCatalogRequestBody(request) {
  const body = new URLSearchParams();
  if (request.action) body.set("action", request.action);
  body.set("search_type", request.searchType || "2");
  body.set("s", request.term || request.source.prefix);
  body.set("search_in_site", "in_site");
  if (request.length) {
    body.set("length", String(request.length));
    body.set("iDisplayLength", String(request.length));
    body.set("lenti_search_detail_length", String(request.length));
  }
  if (request.start || request.start === 0) {
    body.set("start", String(request.start));
    body.set("iDisplayStart", String(request.start));
  }
  if (request.page && request.page > 1) {
    body.set("paged", String(request.page));
    body.set("page", String(request.page));
  }
  return body;
}

async function fetchGeneCopoeiaCatalogPageViaLocalServer(request) {
  if (!isLocalPortalServer()) return null;
  const payload = JSON.stringify({
    method: request.method || "GET",
    url: request.url,
    body: request.method === "POST" ? geneCopoeiaCatalogRequestBody(request).toString() : ""
  });
  for (const endpoint of geneCopoeiaCrawlerProxyEndpoints()) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      });
      if (response.status === 404) continue;
      if (!response.ok) throw new Error(`local crawler proxy returned ${response.status}`);
      geneCopoeiaCrawlerNetworkState.usedLocalProxy = true;
      geneCopoeiaCrawlerNetworkState.localProxyUnavailable = false;
      geneCopoeiaCrawlerNetworkState.proxyEndpoint = endpoint;
      return response.text();
    } catch (error) {
      geneCopoeiaCrawlerNetworkState.failures += 1;
      geneCopoeiaCrawlerNetworkState.firstError ||= error.message;
    }
  }
  geneCopoeiaCrawlerNetworkState.localProxyUnavailable = true;
  return null;
}

function isLocalPortalServer() {
  return ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
}

function geneCopoeiaCrawlerProxyEndpoints() {
  if (geneCopoeiaCrawlerNetworkState.proxyEndpoint) return [geneCopoeiaCrawlerNetworkState.proxyEndpoint];
  return unique([
    `${window.location.origin}/api/genecopoeia-page`,
    "http://127.0.0.1:8766/api/genecopoeia-page",
    "http://localhost:8766/api/genecopoeia-page",
    "http://127.0.0.1:8767/api/genecopoeia-page",
    "http://localhost:8767/api/genecopoeia-page",
    "http://127.0.0.1:8765/api/genecopoeia-page",
    "http://localhost:8765/api/genecopoeia-page"
  ]);
}

function geneCopoeiaPageRequestKey(request) {
  return [
    request.method,
    request.url,
    request.searchType || "",
    request.term || "",
    request.page || 1,
    request.start || 0,
    request.length || ""
  ].join("|");
}

function extractGeneCopoeiaPaginationRequests(html, request, options = {}) {
  if (typeof DOMParser !== "function") return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const nextRequests = [];
  doc.querySelectorAll("a[href]").forEach((link) => {
    const label = normalize(link.textContent || "");
    const href = link.getAttribute("href") || "";
    const classText = normalize([link.className, link.closest("nav, .pagination, .nav-links, .wp-pagenavi, .page-numbers")?.className].join(" "));
    if (!href) return;
    if (!/(next|older|newer|page|paged|pagination|page numbers|nav links)/.test(`${label} ${classText}`) && !/[?&](paged|page)=|\/page\/\d+/i.test(href)) return;
    let url;
    try {
      url = new URL(href, request.url);
    } catch {
      return;
    }
    if (url.hostname !== "www.genecopoeia.com") return;
    const page = Number(url.searchParams.get("paged") || url.searchParams.get("page") || url.pathname.match(/\/page\/(\d+)/)?.[1] || 1);
    nextRequests.push({ ...request, method: "GET", url: url.toString(), page: Number.isFinite(page) && page > 0 ? page : 1 });
  });

  if (request.method === "POST" && options.newCatalogCount > 0 && request.page < geneCopoeiaPrefixSearchPageLimit(request.source.prefix)) {
    nextRequests.push({ ...request, page: request.page + 1 });
  }

  return nextRequests;
}

function geneCopoeiaPrefixPageLimit(prefix) {
  return {
    Reagents: 350,
    "EX-": 700,
    Antibody: 350,
    "hRP-": 700,
    qPCR: 900,
    miRNA: 900
  }[prefix] || 300;
}

function geneCopoeiaPrefixSearchPageLimit(prefix) {
  return {
    Reagents: 1,
    "EX-": 650,
    Antibody: 300,
    "hRP-": 650,
    qPCR: 850,
    miRNA: 850
  }[prefix] || 250;
}

function extractGeneCopoeiaResultPageRequests(html, request) {
  if (request.method !== "POST" || typeof DOMParser !== "function") return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const patterns = geneCopoeiaCatalogPatternsForSource(request.source);
  const requests = [];
  doc.querySelectorAll("article, .et_pb_post, .search-results .entry, .post").forEach((entry) => {
    if (!geneCopoeiaTextHasCatalog(entry.textContent || "", patterns)) return;
    const link = entry.querySelector("a[href]");
    if (!link) return;
    try {
      const url = new URL(link.getAttribute("href"), request.url);
      if (url.hostname === "www.genecopoeia.com" && !url.pathname.includes("/product/search3/")) {
        requests.push({ ...request, method: "GET", url: url.toString(), page: 1, depth: (request.depth || 0) + 1 });
      }
    } catch {
      // Ignore malformed result links.
    }
  });
  return requests;
}

function extractGeneCopoeiaSearchResultPageRequests(html, request, searchSymbol) {
  if (typeof DOMParser !== "function") return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const normalizedSymbol = normalize(searchSymbol);
  const patterns = geneCopoeiaCatalogPatternsForSource(request.source);
  const requests = [];
  const seen = new Set();
  doc.querySelectorAll("article, .et_pb_post, .search-results .entry, .post, .web_result li, .web_result .entry-title, a[href]").forEach((entry) => {
    const link = entry.matches?.("a[href]") ? entry : entry.querySelector?.("a[href]");
    if (!link) return;
    let url;
    try {
      url = new URL(link.getAttribute("href"), request.url);
    } catch {
      return;
    }
    if (url.hostname !== "www.genecopoeia.com" || url.pathname.includes("/product/search3/")) return;
    const context = normalizeWhitespace(entry.textContent || link.textContent || "");
    const contextText = [context, url.pathname, url.search].join(" ");
    const hasTargetGene = normalizedSymbol && normalizedContainsTerm(normalize(contextText), normalizedSymbol);
    const hasCatalogEvidence = geneCopoeiaTextHasCatalog(contextText, patterns);
    const looksRelevantCatalogPage = /\b(clone|orf|cdna|gene|product|immune|checkpoint|receptor|protein|antibody|qpcr|primer|crispr|talen|shrna|aav|lentivirus)\b/i.test(
      contextText
    );
    if (!hasTargetGene && !hasCatalogEvidence && !looksRelevantCatalogPage) return;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) return;
    seen.add(key);
    requests.push({ ...request, method: "GET", url: key, page: 1, depth: (request.depth || 0) + 1 });
  });
  return requests;
}

function extractGeneCopoeiaCatalogLinkRequests(html, request) {
  if (!request.source.followLinks || typeof DOMParser !== "function") return [];
  const maxDepth = request.source.linkMaxDepth ?? 1;
  if ((request.depth || 0) >= maxDepth) return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  const patterns = geneCopoeiaCatalogPatternsForSource(request.source);
  const requests = [];
  doc.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href") || "";
    let url;
    try {
      url = new URL(href, request.url);
    } catch {
      return;
    }
    if (!geneCopoeiaCatalogCrawlerShouldFollowUrl(url, link.textContent || "", patterns)) return;
    url.hash = "";
    requests.push({ ...request, method: "GET", url: url.toString(), page: 1, depth: (request.depth || 0) + 1 });
  });
  return requests;
}

function geneCopoeiaCatalogCrawlerShouldFollowUrl(url, label, patterns) {
  if (url.hostname !== "www.genecopoeia.com") return false;
  if (url.pathname.includes("/product/search3/")) return false;
  const text = normalize([url.pathname, url.search, label].join(" "));
  if (/\b(cart|checkout|account|contact|about|career|distributor|support|warranty|webinar|promotion|privacy)\b/.test(text)) return false;
  if (geneCopoeiaTextHasCatalog([url.pathname, url.search, label].join(" "), patterns)) return true;
  return /\b(product|category product|search cdna clones|search microrna|protein protein pdf|datasheet|qpcr|primer|antibody|protein|mirna|reagent|array|clone|crispr|shrna|orf|aav|lentiviral)\b/.test(text);
}

function geneCopoeiaTextHasCatalog(text, patterns = geneCopoeiaCatalogPatternsForSource({})) {
  return patterns.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

function parseGeneCopoeiaPrefixCatalogHtml(html, source) {
  const text = htmlToText(html);
  const catalogPatterns = geneCopoeiaCatalogPatternsForSource(source);
  const records = [];
  text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .forEach((line) => {
      const matches = unique(catalogPatterns.flatMap((pattern) => {
        pattern.lastIndex = 0;
        return line.match(pattern) || [];
      }));
      matches.forEach((catalog) => {
        if (!geneCopoeiaCatalogPrefix(catalog)) return;
        const normalizedCatalog = normalizeGeneCopoeiaCatalogNumber(catalog);
        records.push(
          normalizeGeneCopoeiaPrefixCatalog({
            ...prefixCatalogDefaults(normalizedCatalog),
            catalog: normalizedCatalog,
            name: extractPrefixCatalogName(line, catalog),
            sourceName: source.sourceName,
            sourceUrl: source.sourceUrl,
            capturedAt: todayIsoDate()
          })
        );
      });
    });
  return records.filter(Boolean);
}

function htmlToText(html) {
  if (typeof DOMParser === "function") {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.body?.innerText || doc.body?.textContent || "";
  }
  return String(html || "").replace(/<[^>]+>/g, "\n");
}

function extractPrefixCatalogName(line, catalog) {
  const index = line.indexOf(catalog);
  const afterCatalog = index >= 0 ? line.slice(index + catalog.length).replace(/^[-|:\s]+/, "") : "";
  const cleanName = afterCatalog
    .split(/\s+\$(?:\d|Contact)|\s+Download\b|\s+Buy\b|\s+User manual\b/i)[0]
    .trim();
  return cleanName || prefixCatalogDefaults(catalog).name;
}

function applyGeneCopoeiaPrefixCatalogs(options = {}) {
  const persist = options.persist !== false;
  portalData.products = portalData.products.filter((product) => !product.downloadedPrefixCatalog);
  const before = JSON.stringify(state.prefixCatalogs);
  const records = mergeGeneCopoeiaPrefixCatalogRecords(geneCopoeiaPrefixCatalogSeedRecords(), state.prefixCatalogs);
  state.prefixCatalogs = records;
  records.forEach((record) => upsertByKey(portalData.products, productFromGeneCopoeiaPrefixCatalog(record), "productId"));
  if (persist && before !== JSON.stringify(state.prefixCatalogs)) {
    saveGeneCopoeiaPrefixCatalogs({ complete: isGeneCopoeiaCatalogCacheMarkedComplete() });
  }
}

function productFromGeneCopoeiaPrefixCatalog(record) {
  const docs = [
    `Downloaded GeneCopoeia catalog family: ${record.prefix}`,
    `Source: ${record.sourceName}`,
    record.sourceUrl,
    record.accession ? `Accession: ${record.accession}` : "",
    record.accessionUrl ? `Accession link: ${record.accessionUrl}` : ""
  ].filter(Boolean);
  return {
    productId: prefixCatalogProductId(record.recordKey || record.catalog),
    catalog: record.catalog,
    name: record.name,
    gene: record.gene,
    product: record.product,
    format: record.format,
    accession: record.accession,
    accessionUrl: record.accessionUrl,
    productUrl: record.productUrl,
    description: record.description,
    type: record.type,
    species: record.species,
    vector: record.vector,
    delivery: record.delivery,
    assay: record.description || record.assay,
    availability: "GeneCopoeia catalog",
    price: record.price || "See GeneCopoeia",
    docs,
    sourceIds: ["catalog"],
    diseaseTags: [],
    downloadedPrefixCatalog: true,
    catalogPrefix: record.prefix,
    catalogUrl: record.url,
    sourceUrl: record.sourceUrl,
    geneAliases: record.geneAliases || [],
    searchTerms: record.searchTerms || [],
    capturedAt: record.capturedAt
  };
}

function mergeGeneCopoeiaPrefixCatalogRecords(existingRecords, newRecords) {
  const byCatalog = new Map();
  [...existingRecords, ...newRecords].forEach((record) => {
    const normalized = normalizeGeneCopoeiaPrefixCatalog(record);
    if (!normalized) return;
    const recordKey = normalized.recordKey || normalized.catalog;
    byCatalog.set(recordKey, { ...(byCatalog.get(recordKey) || {}), ...normalized });
  });
  return Array.from(byCatalog.values()).sort(
    (a, b) =>
      geneCopoeiaPrefixSortOrder(a.prefix) - geneCopoeiaPrefixSortOrder(b.prefix) ||
      a.catalog.localeCompare(b.catalog) ||
      a.type.localeCompare(b.type) ||
      a.vector.localeCompare(b.vector)
  );
}

function normalizeGeneCopoeiaPrefixCatalog(record) {
  const catalog = normalizeGeneCopoeiaCatalogNumber(record?.catalog || "");
  const prefix = record?.prefix || inferGeneCopoeiaRecordPrefix(record, catalog);
  if (!catalog || !prefix) return null;
  const defaults = prefixCatalogDefaults(catalog);
  const name = String(record.name || defaults.name).trim();
  const inferredGene = inferPrefixCatalogGeneSymbol({ ...record, catalog, prefix, name });
  const gene = isGenericPrefixCatalogGene(record.gene)
    ? inferredGene || defaults.gene
    : String(record.gene || inferredGene || defaults.gene).trim();
  const geneAliases = unique([...(record.geneAliases || []), ...(inferredGene && inferredGene !== gene ? [inferredGene] : [])]);
  const normalizedRecord = {
    catalog,
    prefix,
    name,
    gene,
    geneAliases,
    product: String(record.product || record.delivery || "").trim(),
    format: String(record.format || record.vector || "").trim(),
    productId: String(record.productId || catalog).trim(),
    accession: String(record.accession || "").trim(),
    accessionUrl: record.accessionUrl || "",
    productUrl: record.productUrl || record.url || "",
    description: String(record.description || record.assay || "").trim(),
    type: String(record.type || defaults.type).trim(),
    species: String(record.species || defaults.species).trim(),
    vector: String(record.vector || defaults.vector).trim(),
    delivery: String(record.delivery || defaults.delivery).trim(),
    assay: String(record.assay || defaults.assay).trim(),
    price: String(record.price || defaults.price).trim(),
    searchTerms: unique([
      ...(record.searchTerms || []),
      catalog,
      record.productId,
      record.accession,
      name,
      gene,
      ...geneAliases,
      record.product,
      record.format,
      record.description
    ]),
    url: record.url || record.productUrl || defaults.url,
    sourceName: record.sourceName || defaults.sourceName,
    sourceUrl: record.sourceUrl || defaults.sourceUrl,
    capturedAt: record.capturedAt || todayIsoDate()
  };
  return { ...normalizedRecord, recordKey: geneCopoeiaPrefixCatalogRecordKey(normalizedRecord) };
}

function inferGeneCopoeiaRecordPrefix(record, catalog) {
  const sourceText = normalize([
    record?.sourceName,
    record?.sourceUrl,
    record?.type,
    record?.delivery,
    record?.assay,
    ...(record?.searchTerms || [])
  ].join(" "));
  if (sourceText.includes("gene tab") || sourceText.includes("gene-tab") || sourceText.includes("gene search result")) {
    return "Gene tab";
  }
  return geneCopoeiaCatalogPrefix(catalog);
}

function geneCopoeiaPrefixCatalogRecordKey(record) {
  const catalog = normalizeGeneCopoeiaCatalogNumber(record?.catalog || "");
  const prefix = record?.prefix || inferGeneCopoeiaRecordPrefix(record, catalog);
  if (!catalog) return "";
  if (prefix !== "Gene tab") return catalog;
  return [catalog, record.gene, record.type, record.vector, record.delivery, record.name]
    .map((part) => normalize(part))
    .filter(Boolean)
    .join("|");
}

function prefixCatalogDefaults(catalog) {
  const prefix = geneCopoeiaCatalogPrefix(catalog);
  if (prefix === "EX-") {
    return {
      name: `${catalog} GeneCopoeia expression/control vector`,
      gene: "Control vector",
      type: "ORF/control vector catalog",
      species: speciesForExpressionControl(catalog),
      vector: vectorContextForExpressionControl(catalog),
      delivery: catalog.includes("-Lv") ? "Lentiviral vector" : "Expression vector",
      assay: "Expression-ready ORF/control clone",
      price: "See GeneCopoeia",
      url: getGeneCopoeiaProductIdSearchUrl(catalog),
      sourceName: "GeneCopoeia controls and reporter vectors",
      sourceUrl: "https://www.genecopoeia.com/product/reporter-vector-controls/"
    };
  }
  if (prefix === "Antibody") {
    return {
      name: `${catalog} GeneCopoeia antibody product`,
      gene: "Antibody reagent",
      type: "Antibody product",
      species: "All",
      vector: "Antibody reagent",
      delivery: "Antibody reagent",
      assay: "Western blot, immunostaining, immunoprecipitation",
      price: "See GeneCopoeia",
      url: getGeneCopoeiaProductIdSearchUrl(catalog),
      sourceName: "GeneCopoeia antibody products",
      sourceUrl: "https://www.genecopoeia.com/product/anti-tag-antibody/"
    };
  }
  if (prefix === "hRP-") {
    return {
      name: `${catalog} GeneCopoeia recombinant human protein`,
      gene: "Protein target",
      type: "Recombinant protein",
      species: "Human",
      vector: "ProteoXpres recombinant protein",
      delivery: "Purified recombinant protein",
      assay: "WB, ELISA, IP, antibody production, protein array",
      price: "See GeneCopoeia",
      url: `https://www.genecopoeia.com/product/protein/protein_pdf.php?action=view&catalog=${encodeURIComponent(catalog)}`,
      sourceName: "GeneCopoeia ProteoXpres recombinant proteins",
      sourceUrl: "https://www.genecopoeia.com/product/recombinant-proteins/"
    };
  }
  if (prefix === "qPCR") {
    return {
      name: `${catalog} GeneCopoeia qPCR product`,
      gene: inferGeneFromGeneCopoeiaCatalogNumber(catalog) || "qPCR target",
      type: "qPCR primers",
      species: speciesForGeneCopoeiaCatalog(catalog),
      vector: "Primer, assay, kit, or qPCR array",
      delivery: "qPCR reagent",
      assay: "qPCR expression profiling",
      price: "See GeneCopoeia",
      url: getGeneCopoeiaProductIdSearchUrl(catalog),
      sourceName: "GeneCopoeia qPCR products and primers",
      sourceUrl: "https://www.genecopoeia.com/product/qpcr-products/"
    };
  }
  if (prefix === "miRNA") {
    return {
      name: `${catalog} GeneCopoeia miRNA product`,
      gene: inferGeneFromGeneCopoeiaCatalogNumber(catalog) || "miRNA target",
      type: "miRNA products",
      species: speciesForGeneCopoeiaCatalog(catalog),
      vector: "miRNA clone, inhibitor, primer, or target clone",
      delivery: "Plasmid or reagent",
      assay: "miRNA expression or functional assay",
      price: "See GeneCopoeia",
      url: getGeneCopoeiaProductIdSearchUrl(catalog),
      sourceName: "GeneCopoeia miRNA products",
      sourceUrl: "https://www.genecopoeia.com/product/mirna/"
    };
  }
  if (prefix === "Gene tab") {
    return {
      name: `${catalog} GeneCopoeia gene-tab product`,
      gene: "Gene target",
      type: "GeneCopoeia gene-tab product",
      species: "All",
      vector: "GeneCopoeia gene-search result",
      delivery: "Catalog product",
      assay: "GeneCopoeia gene-tab product availability",
      price: "See GeneCopoeia",
      url: getGeneCopoeiaProductIdSearchUrl(catalog),
      sourceName: "GeneCopoeia saved Gene-tab result",
      sourceUrl: "https://www.genecopoeia.com/product/search3/"
    };
  }
  return {
    name: `${catalog} GeneCopoeia recombinant human protein`,
    gene: "Gene target",
    type: "GeneCopoeia catalog product",
    species: "All",
    vector: "GeneCopoeia catalog",
    delivery: "Catalog product",
    assay: "See GeneCopoeia",
    price: "See GeneCopoeia",
    url: getGeneCopoeiaProductIdSearchUrl(catalog),
    sourceName: "GeneCopoeia product catalog",
    sourceUrl: "https://www.genecopoeia.com/product/products-and-services/"
  };
}

function inferGeneFromGeneCopoeiaCatalogNumber(catalog) {
  const text = String(catalog || "");
  const primerMatch = text.match(/^[HMR]QP(\d{3,6})$/i);
  if (primerMatch) return "";
  return "";
}

function speciesForGeneCopoeiaCatalog(catalog) {
  const text = String(catalog || "");
  if (/^(H|HmiR|HQP)/i.test(text)) return "Human";
  if (/^(M|MmiR|MQP)/i.test(text)) return "Mouse";
  if (/^(R|RmiR|RQP)/i.test(text)) return "Rat";
  return "All";
}

function geneCopoeiaCatalogPrefix(catalog) {
  const normalizedCatalog = normalizeGeneCopoeiaCatalogNumber(catalog);
  if (/^EX-/i.test(normalizedCatalog)) return "EX-";
  if (/^(mAb-|pAb-|CGAB-)/i.test(normalizedCatalog)) return "Antibody";
  if (/^hRP-/i.test(normalizedCatalog)) return "hRP-";
  if (/^(?:[HMR]QP|QP|QG)\d/i.test(normalizedCatalog)) return "qPCR";
  if (/^[HMR]miRQP\d/i.test(normalizedCatalog)) return "qPCR";
  if (/^[HMR]miR\d/i.test(normalizedCatalog)) return "miRNA";
  if (isGeneCopoeiaGeneTabCatalog(normalizedCatalog)) return "Gene tab";
  return "";
}

function isGeneCopoeiaGeneTabCatalog(catalog) {
  const value = String(catalog || "").trim();
  if (!value || !/\d/.test(value)) return false;
  if (/^[A-Za-z]{1,8}\d{2,8}(?:[-_.][A-Za-z0-9]+)*$/i.test(value)) return true;
  if (/^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,16}){1,5}$/i.test(value)) return true;
  return false;
}

function inferPrefixCatalogGeneSymbol(record) {
  const text = normalize([record.name, record.catalog, record.searchTerms?.join(" ")].join(" "));
  if (!text) return "";

  const knownGene = portalData.genes.find((gene) =>
    [gene.symbol, ...(gene.aliases || [])].some((term) => {
      const normalizedTerm = normalize(term);
      return normalizedTerm.length > 2 && normalizedContainsTerm(text, normalizedTerm);
    })
  );
  if (knownGene) return knownGene.symbol;

  const recombinantMatch = String(record.name || "").match(/\b(?:recombinant\s+)?(?:human|mouse|rat)\s+([A-Z0-9]{2,12})\s+(?:protein|recombinant protein)\b/i);
  if (recombinantMatch && !isGenericPrefixCatalogGene(recombinantMatch[1])) return recombinantMatch[1].toUpperCase();

  return "";
}

function isGenericPrefixCatalogGene(value) {
  const normalized = normalize(value);
  return (
    !normalized ||
    [
      "control vector",
      "antibody reagent",
      "protein target",
      "gene target",
      "recombinant protein",
      "omicslink anti tag secondary antibody"
    ].includes(normalized)
  );
}

function geneCopoeiaCatalogPatternsForSource(source = {}) {
  const explicitPrefix = source.prefix && /^([A-Za-z]+-|[A-Za-z]+)$/i.test(source.prefix) ? source.prefix : "";
  const basePatterns = [
    /\bEX-[A-Za-z0-9_.-]+\b/gi,
    /\bhRP-[A-Za-z0-9_.-]+\b/gi,
    /\bmAb-[A-Za-z0-9_.-]+\b/gi,
    /\bpAb-[A-Za-z0-9_.-]+\b/gi,
    /\bCGAB-[A-Za-z0-9_.-]+\b/gi,
    /\bGC-[A-Za-z0-9_.-]+\b/gi,
    /\bOC-[A-Za-z0-9_.-]+\b/gi,
    /\b(?:H|M|R)?QP\d{3,6}\b/gi,
    /\b[HMR]QP\d{6}\b/gi,
    /\bQG\d{3,6}\b/gi,
    /\b[HMR]miRQP\d{4,6}\b/gi,
    /\b[HMR]miR\d{4}(?:-[A-Z0-9]{2,8})?\b/gi
  ];
  if (!explicitPrefix || ["antibody", "qpcr", "mirna", "reagents"].includes(normalize(explicitPrefix))) return basePatterns;
  return [geneCopoeiaPrefixPattern(explicitPrefix), ...basePatterns];
}

function normalizeGeneCopoeiaCatalogNumber(catalog) {
  const raw = String(catalog || "").trim().replace(/[),.;:]+$/g, "");
  if (/^(?:h|m|r)mir/i.test(raw)) {
    return raw.replace(/^(h|m|r)mir/i, (_, species) => `${species.toUpperCase()}miR`).replace(/qp/i, "QP");
  }
  if (/^hrp-/i.test(raw)) return raw.replace(/^hrp-/i, "hRP-");
  if (/^mab-/i.test(raw)) return raw.replace(/^mab-/i, "mAb-");
  if (/^pab-/i.test(raw)) return raw.replace(/^pab-/i, "pAb-");
  if (/^cgab-/i.test(raw)) return raw.replace(/^cgab-/i, "CGAB-");
  if (isGeneCopoeiaGeneTabCatalog(raw)) return raw;
  return raw.toUpperCase();
}

function geneCopoeiaPrefixPattern(prefix) {
  const escapedPrefix = String(prefix || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escapedPrefix}[A-Za-z0-9_.-]+\\b`, "gi");
}

function geneCopoeiaPrefixSortOrder(prefix) {
  return { "EX-": 1, Antibody: 2, "hRP-": 3, qPCR: 4, miRNA: 5, "Gene tab": 6 }[prefix] || 9;
}

function prefixCatalogProductId(catalog) {
  return `GC-PREFIX-${String(catalog).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toUpperCase()}`;
}

function speciesForExpressionControl(catalog) {
  if (catalog.includes("-B")) return "Bacterial";
  if (catalog.includes("-Y")) return "Yeast";
  if (catalog.includes("-I")) return "Insect";
  if (catalog.includes("-WG")) return "Wheat germ";
  return "Mammalian";
}

function vectorContextForExpressionControl(catalog) {
  if (catalog.includes("-Lv")) return "Lentiviral control vector";
  if (catalog.includes("-B")) return "Bacterial expression control vector";
  if (catalog.includes("-Y")) return "Yeast expression control vector";
  if (catalog.includes("-I")) return "Insect expression control vector";
  if (catalog.includes("-WG")) return "Wheat germ expression control vector";
  return "Mammalian expression control vector";
}

function updatePrefixCatalogStatus(message = "") {
  if (!els.prefixCatalogStatus) return;
  const refreshHint = prefixCatalogRefreshHint();
  els.prefixCatalogStatus.textContent =
    message ||
    (state.prefixCatalogs.length
      ? `${geneCopoeiaPrefixCatalogCountLabel()} saved in this browser and merged into All Product Records.${refreshHint}`
      : "Not downloaded in this browser yet.");
}

function prefixCatalogRefreshHint() {
  if (!prefixCatalogCacheNeedsRefresh()) return "";
  if (geneCopoeiaCatalogCacheStatus() === "partial") {
    return " Partial crawler cache detected; click Download GeneCopoeia reagent catalogs to continue and complete the crawl.";
  }
  return " Legacy cache detected; click Download GeneCopoeia reagent catalogs again to crawl beyond the old page-5 limit.";
}

function prefixCatalogCacheNeedsRefresh() {
  if (!state.prefixCatalogs.length) return false;
  if (!isGeneCopoeiaCatalogCacheMarkedComplete()) return true;
  const hasExpandedReagentFamilies = state.prefixCatalogs.some((record) => ["qPCR", "miRNA"].includes(geneCopoeiaCatalogPrefix(record.catalog)));
  if (!hasExpandedReagentFamilies) return true;
  return false;
}

function geneCopoeiaCatalogCacheStatus() {
  try {
    return localStorage.getItem(GENECOPOEIA_PREFIX_CATALOG_STATUS_KEY) || "";
  } catch {
    return "";
  }
}

function isGeneCopoeiaCatalogCacheMarkedComplete() {
  try {
    return (
      localStorage.getItem(GENECOPOEIA_PREFIX_CATALOG_STATUS_KEY) === "complete" &&
      localStorage.getItem(GENECOPOEIA_PREFIX_CATALOG_VERSION_KEY) === GENECOPOEIA_PREFIX_CATALOG_CRAWLER_VERSION
    );
  } catch {
    return false;
  }
}

function geneCopoeiaPrefixCatalogCountLabel(records = state.prefixCatalogs) {
  const counts = { "EX-": 0, Antibody: 0, "hRP-": 0, qPCR: 0, miRNA: 0, "Gene tab": 0, Other: 0 };
  records.forEach((record) => {
    const prefix = inferGeneCopoeiaRecordPrefix(record, record.catalog);
    if (prefix && counts[prefix] !== undefined) counts[prefix] += 1;
    else counts.Other += 1;
  });
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return `${total} GeneCopoeia catalog record(s): EX- ${counts["EX-"]}, antibody ${counts.Antibody}, hRP- ${counts["hRP-"]}, qPCR ${counts.qPCR}, miRNA ${counts.miRNA}, gene tab ${counts["Gene tab"]}, other ${counts.Other}`;
}

function geneCopoeiaPrefixCatalogSeedRecords() {
  return [
    ...expressionControlSeedRecords(),
    ...antibodyPrefixCatalogSeedRecords(),
    ...proteinPrefixCatalogSeedRecords(),
    ...fcgr2aGeneTabSeedRecords()
  ].map(normalizeGeneCopoeiaPrefixCatalog);
}

function expressionControlSeedRecords() {
  const source = {
    prefix: "EX-",
    type: "ORF/control vector catalog",
    sourceName: "GeneCopoeia controls and reporter vectors",
    sourceUrl: "https://www.genecopoeia.com/product/reporter-vector-controls/",
    capturedAt: todayIsoDate()
  };
  return [
    ...expressionControlRecords("EX-EGFP-M", ["01", "02", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "17", "34", "43", "48", "49", "50", "62", "67", "68", "77", "93", "94"], "Control vector (with EGFP)", source),
    ...expressionControlRecords("EX-NEG-M", ["02", "03", "15", "16", "29", "32", "33", "34", "37", "45", "46", "51", "55", "56", "61", "62", "67", "68", "72", "73", "83", "90", "91", "92", "93", "94", "95", "97", "98", "99"], "Empty control vector", source),
    ...expressionControlRecords("EX-EGFP-Lv", ["101", "102", "105", "107", "108", "110", "115", "117", "118", "120", "121", "124", "125", "126", "128", "129", "151", "152", "153", "157", "158", "160", "170", "181", "185", "186", "187", "197", "211", "218", "219", "236", "237", "242", "243"], "Control vector (with EGFP)", source),
    { catalog: "EX-EGFP-LX304", name: "Control vector (with EGFP) for pReceiver-LX304", ...source },
    ...expressionControlRecords("EX-NEG-Lv", ["103", "104", "105", "109", "111", "115", "117", "118", "122", "123", "127", "130", "151", "152", "153", "154", "155", "160", "165", "166", "170", "181", "182", "183", "185", "188", "189", "193", "197", "201", "202", "203", "204", "205", "206", "207", "213", "214", "215", "216", "217", "218", "219", "220", "221", "222", "224", "225", "228", "229", "230", "231", "233", "234", "235", "236", "237", "242", "243", "244", "245", "246", "247"], "Empty control vector", source),
    ...expressionControlRecords("EX-EGFP-B", ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "31", "80"], "Control vector (with EGFP)", source),
    ...expressionControlRecords("EX-EGFP-Y", ["01", "AD", "BD"], "Control vector (with EGFP)", source),
    ...expressionControlRecords("EX-EGFP-I", ["01"], "Control vector (with EGFP)", source),
    ...expressionControlRecords("EX-EGFP-WG", ["02", "03", "04", "05", "09", "16", "31", "33"], "Control vector (with EGFP)", source)
  ];
}

function expressionControlRecords(prefix, suffixes, namePrefix, source) {
  return suffixes.map((suffix) => {
    const catalog = `${prefix}${suffix}`;
    return { catalog, name: `${namePrefix} for pReceiver-${receiverNameFromExpressionControlCatalog(catalog)}`, ...source };
  });
}

function receiverNameFromExpressionControlCatalog(catalog) {
  const match = catalog.match(/-(M\d+|Lv\d+|LX\d+|B\d+|Y[A-Z0-9]+|I\d+|WG\d+)$/);
  return match?.[1] || catalog.split("-").pop();
}

function antibodyPrefixCatalogSeedRecords() {
  const source = {
    prefix: "mAb-",
    type: "Antibody product",
    species: "All",
    vector: "OmicsLink anti-tag / secondary antibody",
    delivery: "Antibody reagent",
    assay: "Western blot, immunostaining, immunoprecipitation",
    sourceName: "GeneCopoeia OmicsLink anti-tag antibodies",
    sourceUrl: "https://www.genecopoeia.com/product/anti-tag-antibody/",
    capturedAt: todayIsoDate()
  };
  return [
    ["mAb-02416-100", "HRP-conjugated Mouse anti DDDDK-Tag mAb"],
    ["mAb-02419-100", "Magnetic Beads-conjugated Mouse anti DDDDK-Tag mAb"],
    ["mAb-02621-100", "Mouse anti DDDDK-Tag mAb"],
    ["mAb-02421-100", "Rabbit anti GFP-Tag mAb"],
    ["mAb-02418-100", "HRP-conjugated Mouse anti GFP-Tag mAb"],
    ["mAb-02422-100", "Rabbit anti GST-Tag mAb"],
    ["mAb-02620-020", "Mouse anti His-Tag mAb"],
    ["mAb-02620-100", "Mouse anti His-Tag mAb"],
    ["mAb-02417-100", "HRP-conjugated Mouse anti Myc-Tag mAb"],
    ["mAb-02420-020", "Myc-Tag Rabbit mAb"],
    ["mAb-02420-100", "Myc-Tag Rabbit mAb"],
    ["mAb-02616-100", "Rabbit Anti-Chicken IgY Fab"],
    ["mAb-02617-100", "Rabbit Anti-Chicken IgY (H+L)"],
    ["mAb-02618-100", "HRP conjugated Rabbit Anti-Monkey IgA mAb"],
    ["mAb-02619-100", "HRP conjugated Rabbit Anti-Monkey IgD mAb"]
  ].map(([catalog, name]) => ({ catalog, name, ...source }));
}

function proteinPrefixCatalogSeedRecords() {
  const source = {
    prefix: "hRP-",
    type: "Recombinant protein",
    species: "Human",
    vector: "ProteoXpres recombinant protein",
    delivery: "Purified recombinant protein",
    assay: "WB, ELISA, IP, antibody production, protein array",
    sourceName: "GeneCopoeia ProteoXpres recombinant proteins",
    sourceUrl: "https://www.genecopoeia.com/product/recombinant-proteins/",
    capturedAt: todayIsoDate()
  };
  return [
    ["hRP-Z0547-EF041", "Recombinant Human CSF3 Protein", "CSF3"],
    ["hRP-C0027-EF011", "Recombinant Human ACP1 Protein", "ACP1"],
    ["hRP-T2817-EF011", "Recombinant Human IL1RN Protein", "IL1RN"],
    ["hRP-V1578-EF041", "Recombinant Human AK1 Protein", "AK1"],
    ["hRP-T4306-EF011", "Recombinant Human SCRN2 Protein", "SCRN2"],
    ["hRP-F0536-EF012", "Recombinant Human IRF3 Protein", "IRF3"],
    ["hRP-A0813-EF001", "Recombinant Human IFN-alpha 2b Protein", "IFNA2"],
    ["hRP-V1020-EF012", "Recombinant Human ABHD14B Protein", "ABHD14B"]
  ].map(([catalog, name, gene]) => ({
    catalog,
    name,
    gene,
    url: `https://www.genecopoeia.com/product/protein/protein_pdf.php?action=view&catalog=${encodeURIComponent(catalog)}`,
    ...source
  }));
}

function fcgr2aGeneTabSeedRecords() {
  const aliases = ["CD32", "CD32A", "CDw32", "FCG2", "FCGR2", "FCGR2A1", "FcGR", "FcgammaRIIa", "IGFR2"];
  const source = {
    sourceName: "GeneCopoeia saved FCGR2A Gene-tab MHTML",
    sourceUrl: "https://www.genecopoeia.com/product/search3/",
    capturedAt: "2026-05-22"
  };
  const rows = [
    ["ORF cDNA", "clones", "H3902", "NM_001136219.3", "Homo sapiens Fc gamma receptor IIa (FCGR2A), transcript variant 1, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/h3902-fcgr2a-nm_001136219-orf-clone"],
    ["ORF cDNA", "clones", "I2093", "NM_021642.5", "Homo sapiens Fc gamma receptor IIa (FCGR2A), transcript variant 2, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/i2093-fcgr2a-nm_021642-orf-clone"],
    ["ORF cDNA", "clones", "I2179", "Y00644.1", "Human FcRII mRNA for immunoglobulin G receptor.", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/i2179-fcgr2a-y00644-orf-clone"],
    ["ORF cDNA", "clones", "T2966", "BC020823.1", "Homo sapiens Fc fragment of IgG, low affinity IIa, receptor (CD32), mRNA (cDNA clone MGC:23887 IMAGE:4704252).", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/t2966-fcgr2a-bc020823-orf-clone"],
    ["ORF cDNA", "clones", "U1045", "J03619.1", "Human immunoglobulin G Fc receptor mRNA.", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/u1045-fcgr2a-j03619-orf-clone"],
    ["ORF cDNA", "clones", "L1860", "NM_001375296.1", "Homo sapiens Fc fragment of IgG receptor IIa (FCGR2A), transcript variant 3, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/l1860-fcgr2a-nm_001375296-orf-clone"],
    ["ORF cDNA", "clones", "L1861", "NM_001375297.1", "Homo sapiens Fc fragment of IgG receptor IIa (FCGR2A), transcript variant 4, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/plasmids/human/l1861-fcgr2a-nm_001375297-orf-clone"],
    ["ORF cDNA", "lentiviral particles", "H3902", "NM_001136219.3", "Homo sapiens Fc gamma receptor IIa (FCGR2A), transcript variant 1, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/h3902-human-fcgr2a-nm_001136219-orf-lentiviral-particle"],
    ["ORF cDNA", "lentiviral particles", "I2093", "NM_021642.5", "Homo sapiens Fc gamma receptor IIa (FCGR2A), transcript variant 2, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/i2093-human-fcgr2a-nm_021642-orf-lentiviral-particle"],
    ["ORF cDNA", "lentiviral particles", "L1860", "NM_001375296.1", "Homo sapiens Fc fragment of IgG receptor IIa (FCGR2A), transcript variant 3, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/l1860-human-fcgr2a-nm_001375296-orf-lentiviral-particle"],
    ["ORF cDNA", "lentiviral particles", "L1861", "NM_001375297.1", "Homo sapiens Fc fragment of IgG receptor IIa (FCGR2A), transcript variant 4, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/l1861-human-fcgr2a-nm_001375297-orf-lentiviral-particle"],
    ["ORF cDNA", "lentiviral particles", "I2179", "Y00644.1", "Human FcRII mRNA for immunoglobulin G receptor.", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/i2179-human-fcgr2a-y00644-orf-lentiviral-particle"],
    ["ORF cDNA", "lentiviral particles", "T2966", "BC020823.1", "Homo sapiens Fc fragment of IgG, low affinity IIa, receptor (CD32), mRNA (cDNA clone MGC:23887 IMAGE:4704252).", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/t2966-human-fcgr2a-bc020823-orf-lentiviral-particle"],
    ["ORF cDNA", "lentiviral particles", "U1045", "J03619.1", "Human immunoglobulin G Fc receptor mRNA.", "https://www.genecopoeia.com/search/cdna-clones/lentivirus/u1045-human-fcgr2a-j03619-orf-lentiviral-particle"],
    ["ORF cDNA", "AAV particles", "H3902", "NM_001136219.3", "Homo sapiens Fc gamma receptor IIa (FCGR2A), transcript variant 1, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/aav/h3902-human-fcgr2a-nm_001136219-orf-aav-particle"],
    ["ORF cDNA", "AAV particles", "I2093", "NM_021642.5", "Homo sapiens Fc gamma receptor IIa (FCGR2A), transcript variant 2, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/aav/i2093-human-fcgr2a-nm_021642-orf-aav-particle"],
    ["ORF cDNA", "AAV particles", "L1860", "NM_001375296.1", "Homo sapiens Fc fragment of IgG receptor IIa (FCGR2A), transcript variant 3, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/aav/l1860-human-fcgr2a-nm_001375296-orf-aav-particle"],
    ["ORF cDNA", "AAV particles", "L1861", "NM_001375297.1", "Homo sapiens Fc fragment of IgG receptor IIa (FCGR2A), transcript variant 4, mRNA.", "https://www.genecopoeia.com/search/cdna-clones/aav/l1861-human-fcgr2a-nm_001375297-orf-aav-particle"],
    ["ORF cDNA", "AAV particles", "I2179", "Y00644.1", "Human FcRII mRNA for immunoglobulin G receptor.", "https://www.genecopoeia.com/search/cdna-clones/aav/i2179-human-fcgr2a-y00644-orf-aav-particle"],
    ["ORF cDNA", "AAV particles", "T2966", "BC020823.1", "Homo sapiens Fc fragment of IgG, low affinity IIa, receptor (CD32), mRNA (cDNA clone MGC:23887 IMAGE:4704252).", "https://www.genecopoeia.com/search/cdna-clones/aav/t2966-human-fcgr2a-bc020823-orf-aav-particle"],
    ["ORF cDNA", "AAV particles", "U1045", "J03619.1", "Human immunoglobulin G Fc receptor mRNA.", "https://www.genecopoeia.com/search/cdna-clones/aav/u1045-human-fcgr2a-j03619-orf-aav-particle"]
  ];
  return rows.map(([family, category, catalog, accession, description, url]) => ({
    catalog,
    prefix: "Gene tab",
    name: ["FCGR2A", family, category, accession].join(" "),
    gene: "FCGR2A",
    geneAliases: aliases,
    type: geneCopoeiaGeneTabProductType(family, category),
    species: "Human",
    vector: category,
    delivery: family,
    assay: description,
    price: "See GeneCopoeia",
    url,
    sourceName: source.sourceName,
    sourceUrl: source.sourceUrl,
    searchTerms: [catalog, accession, "FCGR2A", aliases.join(", "), "Human", description],
    capturedAt: source.capturedAt
  }));
}

function loadCustomDatabase() {
  const fallback = { genes: [], diseases: [], evidence: [], products: [] };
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
  state.customDb.products.forEach((product) => upsertByKey(portalData.products, normalizeProductRecord(product), "productId"));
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
  state.customDb.products = state.customDb.products.filter((product) => product.gene !== geneSymbol);
  state.customDb.diseases = state.customDb.diseases.filter((disease) => {
    if (!linkedDiseaseIds.includes(disease.id)) return true;
    return state.customDb.evidence.some((evidence) => evidence.disease === disease.id);
  });
  saveCustomDatabase();

  portalData.genes = portalData.genes.filter((gene) => gene.symbol !== geneSymbol || !gene.custom);
  portalData.evidence = portalData.evidence.filter((evidence) => evidence.gene !== geneSymbol || !evidence.custom);
  portalData.products = portalData.products.filter(
    (product) => product.gene !== geneSymbol || (!product.custom && !product.virtualGeneCopoeiaExternalProduct)
  );
  portalData.diseases = portalData.diseases.filter((disease) => {
    if (!disease.custom) return true;
    return portalData.evidence.some((evidence) => evidence.disease === disease.id);
  });

  state.requests = state.requests.filter((request) => request.gene !== geneSymbol);
  localStorage.setItem("geneProductRequests", JSON.stringify(state.requests));
  state.geneCopoeiaSearches = state.geneCopoeiaSearches.filter((search) => canonicalGeneSymbol(search.symbol) !== geneSymbol);
  saveGeneCopoeiaSearches();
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

  upsertByKey(portalData.genes, gene, "symbol");
  upsertByKey(portalData.diseases, disease, "id");
  upsertEvidenceRecord(portalData.evidence, evidence);
  upsertGeneCopoeiaAvailabilityProductsForRequest(request);
  saveCustomDatabase();
  ensureSelectOption(els.areaFilter, disease.area);
  ensureSelectOption(els.productTypeFilter, "GeneCopoeia gene-search result");
}

function upsertGeneCopoeiaAvailabilityProductsForRequest(request) {
  upsertGeneCopoeiaAvailabilityProductsForSymbol(request.gene);
}

function backfillGeneCopoeiaAvailabilityProductsFromSavedRequests() {
  const before = JSON.stringify(state.customDb.products);
  unique(state.requests.map((request) => request.gene)).forEach(upsertGeneCopoeiaAvailabilityProductsForSymbol);
  if (before !== JSON.stringify(state.customDb.products)) saveCustomDatabase();
}

function upsertGeneCopoeiaAvailabilityProductsForSymbol(symbol) {
  const externalCatalog = geneCopoeiaExternalHitForGene(symbol);
  const products = geneCopoeiaAvailabilityProductsForExternalCatalog(externalCatalog).map((product) => ({
    ...product,
    custom: true
  }));
  products.forEach((product) => {
    const normalizedProduct = normalizeProductRecord(product);
    upsertByKey(state.customDb.products, normalizedProduct, "productId");
    upsertByKey(portalData.products, normalizedProduct, "productId");
    ensureSelectOption(els.productTypeFilter, normalizedProduct.type);
  });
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

function normalizeProductRecord(product) {
  const gene = canonicalGeneSymbol(product.gene || product.symbol || "");
  const productId =
    product.productId ||
    `CUSTOM-PRODUCT-${gene || "GENE"}-${slug(product.catalog || product.name || product.type || "product").slice(0, 40)}`;
  return {
    ...product,
    productId,
    catalog: product.catalog || productId,
    name: product.name || `${gene || "Gene"} product record`,
    gene,
    type: product.type || "GeneCopoeia gene-search result",
    species: product.species || "Human",
    vector: product.vector || "GeneCopoeia catalog",
    delivery: product.delivery || "Catalog product",
    assay: product.assay || "GeneCopoeia product availability",
    availability: product.availability || "GeneCopoeia catalog",
    price: product.price || "See GeneCopoeia",
    docs: product.docs || [],
    sourceIds: product.sourceIds || ["catalog"],
    diseaseTags: product.diseaseTags || [],
    downloadedPrefixCatalog: Boolean(product.downloadedPrefixCatalog || product.virtualGeneCopoeiaExternalProduct),
    catalogPrefix: product.catalogPrefix || (product.virtualGeneCopoeiaExternalProduct ? "Gene tab" : ""),
    geneAliases: product.geneAliases || [],
    searchTerms: unique([...(product.searchTerms || []), gene, product.catalog, product.name, product.type]),
    capturedAt: product.capturedAt || todayIsoDate()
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

function allProductsForSearch() {
  return hideSupersededGeneCopoeiaAvailabilityProducts(
    mergeProductsByProductId([...portalData.products, ...geneCopoeiaAvailabilityProducts()])
  );
}

function geneCopoeiaAvailabilityProducts() {
  return externalGeneCopoeiaRecords().flatMap((externalCatalog) => geneCopoeiaAvailabilityProductsForExternalCatalog(externalCatalog));
}

function geneCopoeiaAvailabilityProductsForExternalCatalog(externalCatalog) {
  if (!externalCatalog?.symbol) return [];
  const exactGeneTabRows = portalData.products.filter(
    (product) =>
      product.downloadedPrefixCatalog &&
      product.catalogPrefix === "Gene tab" &&
      !product.virtualGeneCopoeiaExternalProduct &&
      productMatchesGene(product, externalCatalog.symbol)
  );
  if (exactGeneTabRows.length) return [];

  const families = geneCopoeiaAvailabilityFamilies(externalCatalog);

  return families.flatMap((family, familyIndex) =>
    geneCopoeiaAvailabilityProductTypes(family.label).map((productType, typeIndex) =>
      geneCopoeiaAvailabilityProductFromFamily(externalCatalog, family, {
        familyIndex,
        typeIndex,
        productType
      })
    )
  );
}

function geneCopoeiaAvailabilityFamilies(externalCatalog) {
  if (externalCatalog.productFamilies?.length) return externalCatalog.productFamilies;
  const hasTabCounts = [externalCatalog.geneCount, externalCatalog.productCount, externalCatalog.webCount].some((count) => count !== null && count !== undefined);
  if (hasTabCounts) {
    return geneCopoeiaDefaultGeneTabProductFamilies(externalCatalog, {
      status: "availability",
      evidencePrefix: `${externalCatalog.symbol} has saved GeneCopoeia tab counts: ${geneCopoeiaCountLabel(externalCatalog)}.`
    });
  }

  const savedSearches = externalCatalog.reusableSearches?.length ? externalCatalog.reusableSearches : [{ productType: "All", productQuery: "" }];
  return savedSearches.flatMap((search) => {
    const productType = search.productType && search.productType !== "All" ? search.productType : "";
    const productQuery = search.productQuery ? ` Product/catalog query: ${search.productQuery}.` : "";
    const searchLinks = search.symbol ? geneCopoeiaSearchLinksForRecord(search) : null;
    if (productType) {
      return {
        label: `${productType} GeneCopoeia search candidate`,
        evidence: `${externalCatalog.symbol} has saved GeneCopoeia Gene/Product/Web search links, but tab counts or exact catalog rows have not been curated yet.${productQuery} Confirm the Gene tab or import saved MHT rows to convert this candidate into exact local product records.`,
        source: "Saved GeneCopoeia reusable search",
        url: searchLinks?.gene || externalCatalog.geneUrl
      };
    }
    return geneCopoeiaDefaultGeneTabProductFamilies(externalCatalog, {
      status: "search candidate",
      evidencePrefix: `${externalCatalog.symbol} has saved GeneCopoeia Gene/Product/Web search links, but tab counts or exact catalog rows have not been curated yet.${productQuery}`,
      url: searchLinks?.gene || externalCatalog.geneUrl
    });
  });
}

function geneCopoeiaDefaultGeneTabProductFamilies(externalCatalog, options = {}) {
  const status = options.status || "search candidate";
  const evidencePrefix = options.evidencePrefix || `${externalCatalog.symbol} has a saved GeneCopoeia gene-search record.`;
  const url = options.url || externalCatalog.geneUrl;
  const evidenceSuffix =
    status === "availability"
      ? "Exact product/catalog rows are pending MHT import or manual curation."
      : "Confirm the Gene tab or import saved MHT rows to convert this candidate into exact local product records.";
  return [
    "ORF cDNA clone / lentivirus / AAV",
    "CRISPR/TALEN clone",
    "qPCR primer / assay",
    "Antibody / recombinant protein",
    "shRNA / RNAi",
    "miRNA product"
  ].map((label) => ({
    label: `${label} GeneCopoeia ${status}`,
    evidence: `${evidencePrefix} ${evidenceSuffix}`,
    source: status === "availability" ? "Saved GeneCopoeia tab-count search" : "Saved GeneCopoeia reusable search",
    url
  }));
}

function geneCopoeiaAvailabilityProductFromFamily(externalCatalog, family, { familyIndex, typeIndex, productType }) {
  const symbol = externalCatalog.symbol;
  const label = String(family.label || "GeneCopoeia Gene-tab availability").trim();
  const url = family.url || externalCatalog.geneUrl;
  const hasTabCounts = [externalCatalog.geneCount, externalCatalog.productCount, externalCatalog.webCount].some((count) => count !== null && count !== undefined);
  const statusWord = hasTabCounts ? "availability" : "search candidate";
  const displayName = productType === "GeneCopoeia gene-search result" ? label : `${productType} ${statusWord} from ${label}`;
  return {
    productId: `GC-GENE-AVAIL-${symbol}-${familyIndex + 1}-${typeIndex + 1}-${slug(productType).slice(0, 24)}`,
    catalog: externalCatalog.geneCount !== null && externalCatalog.geneCount !== undefined ? `Gene tab (${externalCatalog.geneCount})` : "Gene tab search",
    name: `${symbol} ${displayName}`,
    gene: symbol,
    type: productType,
    species: "Human",
    vector: geneCopoeiaCountLabel(externalCatalog),
    delivery: "External GeneCopoeia Gene-tab evidence",
    assay: family.evidence || "GeneCopoeia gene-search product availability",
    availability: hasTabCounts ? "GeneCopoeia catalog" : "GeneCopoeia search pending",
    price: "See GeneCopoeia",
    docs: unique([
      externalCatalog.resultNote,
      family.evidence,
      family.source ? `Source: ${family.source}` : "",
      url,
      geneCopoeiaManualCountStatus(externalCatalog)
    ]),
    sourceIds: ["catalog"],
    diseaseTags: [],
    downloadedPrefixCatalog: true,
    virtualGeneCopoeiaExternalProduct: true,
    catalogPrefix: "Gene tab",
    catalogUrl: url,
    sourceUrl: url,
    geneAliases: [],
    searchTerms: unique([symbol, label, family.evidence, family.source, url, geneCopoeiaCountLabel(externalCatalog)]),
    capturedAt: externalCatalog.updatedAt || todayIsoDate(),
    geneSearchUrl: externalCatalog.geneUrl
  };
}

function geneCopoeiaAvailabilityProductTypes(label) {
  const text = normalize(label);
  const types = [];
  if (text.includes("qpcr") || text.includes("primer") || text.includes("array")) types.push("qPCR primers");
  if (text.includes("antibody")) types.push("Antibody product");
  if (text.includes("protein") || text.includes("lysate")) types.push("Recombinant protein");
  if (text.includes("crispr") || text.includes("talen")) types.push("CRISPR/TALEN");
  if (text.includes("lentivirus") || text.includes("lentiviral")) types.push("Lentivirus");
  if (text.includes("aav")) types.push("AAV");
  if (text.includes("shrna") || text.includes("rnai") || text.includes("sirna")) types.push("shRNA clones");
  if (text.includes("mirna")) types.push("miRNA products");
  if (text.includes("orf") || text.includes("cdna") || (text.includes("clone") && !/(crispr|talen|shrna|rnai|sirna|mirna)/.test(text))) {
    types.push("ORF cDNA clones");
  }
  return types.length ? unique(types) : ["GeneCopoeia gene-search result"];
}

function mergeProductsByProductId(products) {
  const byId = new Map();
  products.forEach((product) => {
    if (!product?.productId) return;
    byId.set(product.productId, { ...(byId.get(product.productId) || {}), ...product });
  });
  return [...byId.values()];
}

function hideSupersededGeneCopoeiaAvailabilityProducts(products) {
  const genesWithExactGeneTabRows = new Set(
    products
      .filter((product) => product.downloadedPrefixCatalog && product.catalogPrefix === "Gene tab" && !product.virtualGeneCopoeiaExternalProduct)
      .map((product) => canonicalGeneSymbol(product.gene))
      .filter(Boolean)
  );
  if (!genesWithExactGeneTabRows.size) return products;
  return products.filter(
    (product) => !product.virtualGeneCopoeiaExternalProduct || !genesWithExactGeneTabRows.has(canonicalGeneSymbol(product.gene))
  );
}

function productsForGene(symbol) {
  const terms = geneSearchTermsForTarget(symbol);
  return allProductsForSearch().filter((product) => productMatchesGene(product, terms));
}

function hasExactProductRecordsForGene(symbol) {
  const terms = geneSearchTermsForTarget(symbol);
  return allProductsForSearch().some(
    (product) => !product.virtualGeneCopoeiaExternalProduct && productMatchesGene(product, terms)
  );
}

function hasSavedGeneCopoeiaGeneTabRowsForGene(symbol) {
  const terms = geneSearchTermsForTarget(symbol);
  return allProductsForSearch().some(
    (product) =>
      product.downloadedPrefixCatalog &&
      product.catalogPrefix === "Gene tab" &&
      !product.virtualGeneCopoeiaExternalProduct &&
      productMatchesGene(product, terms)
  );
}

function productMatchesGene(product, termsOrSymbol) {
  const terms = Array.isArray(termsOrSymbol) ? termsOrSymbol : geneSearchTermsForTarget(termsOrSymbol);
  const normalizedTerms = unique(terms.map(normalize)).filter((term) => term.length > 1);
  if (!normalizedTerms.length) return false;

  const explicitGeneTerms = unique([product.gene, product.symbol, product.targetGene, ...(product.geneAliases || []), ...(product.aliases || [])])
    .map(normalize)
    .filter(Boolean);
  if (normalizedTerms.some((term) => explicitGeneTerms.includes(term))) return true;

  if (!product.downloadedPrefixCatalog) return false;

  const searchable = normalize([
    product.catalog,
    product.productId,
    product.name,
    product.type,
    product.product,
    product.format,
    product.accession,
    product.description,
    product.species,
    product.vector,
    product.delivery,
    product.assay,
    ...(product.geneAliases || []),
    ...(product.aliases || []),
    ...(product.docs || []),
    ...(product.searchTerms || [])
  ].join(" "));
  return normalizedTerms.some((term) => term.length > 2 && normalizedContainsTerm(searchable, term));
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
