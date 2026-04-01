//Configs

const API_READ_TOKEN =
  "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJhZDMyYmRmNDYzMTFiOGY2MjYxMzA3OTVhNDljMzBiYSIsIm5iZiI6MTc3NDU5ODE0NS44MTUsInN1YiI6IjY5YzYzODAxMjE3YzgwMjJhNzQyMWQyNyIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.couNtJQMB9L4hw3NisX3fI2FUAYuEHdqsER_kLrI4kM";
const API_BASE = "https://api.themoviedb.org/3";
const IMG_BASE = "https://image.tmdb.org/t/p/w342";
const GENRE_URL = `${API_BASE}/genre/movie/list?language=en`;
const DISCOVER_URL = `${API_BASE}/discover/movie`;
const COUNTRIES_URL = `${API_BASE}/configuration/countries`;
const LANGUAGE_URL = `${API_BASE}/configuration/languages`;
const KEYWORDS_SEARCH_URL = `${API_BASE}/search/keyword`;
const KEYWORD_MOVIES_URL = `${API_BASE}/discover/movie`;

// STATE

const state = {
  currentPage: 1,
  totalPages: 1,
  isLoading: false,
  genres: [], // [{ id, name }]
  selectedGenres: new Set(), // genre ids
  selectedKeywords: new Set(), // keyword ids
  keywordCache: {}, // { id: name } for selected keywords
  filtersApplied: false,
};

// DOM REFERENCES

const movieGrid = document.getElementById("movie-grid");
const loader = document.getElementById("loader");
const errorMsg = document.getElementById("error-msg");
const loadMoreWrap = document.getElementById("load-more-wrap");
const loadMoreBtn = document.getElementById("load-more-btn");
const sortSelect = document.getElementById("sort-select");
const searchBtn = document.getElementById("search-btn");
const genreList = document.getElementById("genre-list");
const dateFrom = document.getElementById("date-from");
const dateTo = document.getElementById("date-to");
const countrySelect = document.getElementById("rd-country-select");
const languageSelect = document.getElementById("language-select");
const scoreMinIn = document.getElementById("score-min");
const scoreMaxIn = document.getElementById("score-max");
const scoreMinVal = document.getElementById("score-min-val");
const scoreMaxVal = document.getElementById("score-max-val");
const votesMinIn = document.getElementById("votes-min");
const votesMinVal = document.getElementById("votes-min-val");
const runtimeMinIn = document.getElementById("runtime-min");
const runtimeMaxIn = document.getElementById("runtime-max");
const runtimeMinVal = document.getElementById("runtime-min-val");
const runtimeMaxVal = document.getElementById("runtime-max-val");

const keywordInput = document.getElementById("keyword-input");
const keywordsList = document.getElementById("keywords-list");
const keywordSuggestions = document.getElementById("keyword-suggestions");

const bottomSearchWrap = document.getElementById("bottom-search-wrap");
const bottomSearchBtn = document.getElementById("bottom-search-btn");

const DEFAULT_SORT_VALUE = "popularity.desc";
const DEFAULT_COUNTRY_VALUE = "AM";

//checkbox helper functionsx
function setDefaultCheckboxes() {
  const allReleasesChk = document.getElementById("rd-all-releases");
  const allCountriesChk = document.getElementById("rd-all-countries");
  const releaseTypeChecks = document.querySelectorAll(
    "#rd-types-wrap input[type='checkbox']",
  );

  if (allReleasesChk) {
    allReleasesChk.checked = true;
  }

  if (allCountriesChk) {
    allCountriesChk.checked = true;
  }

  releaseTypeChecks.forEach((checkbox) => {
    checkbox.checked = true;
  });
}

//helper function to check if all release types are checked
function areAllReleaseTypesChecked() {
  const releaseTypeChecks = document.querySelectorAll(
    "#rd-types-wrap input[type='checkbox']",
  );

  return [...releaseTypeChecks].every((checkbox) => checkbox.checked);
}
//This checks whether the user changed any filter from default state.
function hasPendingChanges() {
  return (
    sortSelect.value !== "popularity.desc" ||
    state.selectedGenres.size > 0 ||
    state.selectedKeywords.size > 0 ||
    dateFrom.value !== "" ||
    dateTo.value !== "" ||
    languageSelect.value !== "" ||
    countrySelect.value !== "AM"
  );
}

//This checks whether an element is currently visible on screen
function isElementInViewport(el) {
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight && rect.bottom > 0;
}

// It decides when they should look active and when the bottom one should appear.
function updateSearchButtonsState() {
  const hasChanges = hasPendingChanges();

  // small button
  searchBtn.classList.toggle("is-active", hasChanges);

  // big button
  bottomSearchBtn.classList.toggle("is-active", hasChanges);

  const rect = searchBtn.getBoundingClientRect();
  const isVisible = rect.top < window.innerHeight && rect.bottom > 0;

  // never show if no changes
  const shouldShowBig = hasChanges && !state.filtersApplied && !isVisible;

  bottomSearchWrap.classList.toggle("is-visible", shouldShowBig);
}

// This marks filters as applied, resets the page to 1, fetches movies again, and refreshes button state.
function runSearch() {
  state.filtersApplied = true;

  state.currentPage = 1;
  fetchMovies(true);

  updateSearchButtonsState();
}

//This adds listeners to selects, inputs, checkboxes, sliders, scroll, and resize so the button state updates whenever something changes
function initSearchButtonStateListeners() {
  const elements = [
    sortSelect,
    dateFrom,
    dateTo,
    countrySelect,
    languageSelect,
  ];

  elements.forEach((el) => {
    if (!el) return;

    el.addEventListener("change", () => {
      state.filtersApplied = false;
      updateSearchButtonsState();
    });

    el.addEventListener("input", () => {
      state.filtersApplied = false;
      updateSearchButtonsState();
    });
  });

  document.querySelectorAll("input[type='checkbox']").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      state.filtersApplied = false;
      updateSearchButtonsState();
    });
  });

  [scoreMinIn, scoreMaxIn, votesMinIn, runtimeMinIn, runtimeMaxIn].forEach(
    (slider) => {
      if (!slider) return;

      slider.addEventListener("input", () => {
        state.filtersApplied = false;
        updateSearchButtonsState();
      });

      slider.addEventListener("change", () => {
        state.filtersApplied = false;
        updateSearchButtonsState();
      });
    },
  );

  window.addEventListener("scroll", updateSearchButtonsState);
  window.addEventListener("resize", updateSearchButtonsState);
}

// This uses IntersectionObserver to show the bottom search button only when the small one is not visible
function initBottomSearchVisibility() {
  if (!searchBtn || !bottomSearchWrap) return;

  const observer = new IntersectionObserver(
    ([entry]) => {
      const isVisible = entry.isIntersecting;
      const hasChanges = hasPendingChanges();

      // show only if:
      // small button is NOT visible
      // and user changed something
      const shouldShow = !isVisible && hasChanges;

      bottomSearchWrap.classList.toggle("is-visible", shouldShow);
    },
    {
      threshold: 0.1,
    },
  );

  observer.observe(searchBtn);
}

// FETCHES
async function apiFetch(url) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${API_READ_TOKEN}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${res.statusText}`);
  return res.json();
}

// KEYWORD FILTERING
// returning {Promise<Array>} Array of keyword objects { id, name }

async function searchKeywords(query) {
  if (!query || query.trim().length < 2) return [];

  try {
    const params = new URLSearchParams({
      query: query.trim(),
      language: "en-US",
    });
    const url = `${KEYWORDS_SEARCH_URL}?${params.toString()}`;
    const data = await apiFetch(url);

    // Filter out keywords already selected
    return (data.results || []).filter(
      (kw) => !state.selectedKeywords.has(kw.id),
    );
  } catch (err) {
    console.warn("Keyword search error:", err);
    return [];
  }
}

//Initialize keyword input and autocomplete.

function initKeywordInput() {
  if (!keywordInput) return;

  let suggestTimeout;

  keywordInput.addEventListener("input", (e) => {
    clearTimeout(suggestTimeout);
    const query = e.target.value.trim();

    if (query.length < 2) {
      keywordSuggestions.innerHTML = "";
      keywordSuggestions.classList.remove("is-visible");
      return;
    }

    // Debounce API call
    suggestTimeout = setTimeout(async () => {
      const keywords = await searchKeywords(query);
      renderKeywordSuggestions(keywords);
    }, 300);
  });

  // Close suggestions on blur
  keywordInput.addEventListener("blur", () => {
    setTimeout(() => {
      keywordSuggestions.classList.remove("is-visible");
    }, 200);
  });

  // Close suggestions on Escape
  keywordInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      keywordSuggestions.classList.remove("is-visible");
    }
  });
}

// Render keyword suggestions dropdown.
function renderKeywordSuggestions(keywords) {
  keywordSuggestions.innerHTML = "";

  if (keywords.length === 0) {
    const empty = document.createElement("div");
    empty.className = "keyword-suggestions__empty";
    empty.textContent = "No keywords found";
    keywordSuggestions.appendChild(empty);
    keywordSuggestions.classList.add("is-visible");
    return;
  }

  keywords.forEach((keyword) => {
    const li = document.createElement("li");
    li.className = "keyword-suggestions__item";
    li.dataset.id = keyword.id;
    li.dataset.name = keyword.name;
    li.textContent = keyword.name;

    li.addEventListener("click", () => {
      addKeyword(keyword.id, keyword.name);
      keywordInput.value = "";
      keywordSuggestions.innerHTML = "";
      keywordSuggestions.classList.remove("is-visible");
    });

    keywordSuggestions.appendChild(li);
  });

  keywordSuggestions.classList.add("is-visible");
}

// Add a keyword tag to the selected keywords.
function addKeyword(id, name) {
  if (state.selectedKeywords.has(id)) return;

  state.selectedKeywords.add(id);
  state.keywordCache[id] = name;
  renderKeywordTags();

  state.filtersApplied = false;
  updateSearchButtonsState();
}

function removeKeyword(id) {
  state.selectedKeywords.delete(id);
  delete state.keywordCache[id];
  renderKeywordTags();

  state.filtersApplied = false;
  updateSearchButtonsState();
}

function renderKeywordTags() {
  if (!keywordsList) return;

  keywordsList.innerHTML = "";

  state.selectedKeywords.forEach((id) => {
    const tag = document.createElement("div");
    tag.className = "keyword-tag";

    const label = document.createElement("span");
    label.textContent = state.keywordCache[id] || `Keyword ${id}`;

    const removeBtn = document.createElement("button");
    removeBtn.className = "keyword-tag__remove";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => removeKeyword(id));

    tag.appendChild(label);
    tag.appendChild(removeBtn);
    keywordsList.appendChild(tag);
  });
}

//Build the discover URL from current state plus filters
function buildDiscoverUrl(page) {
  const allReleasesChk = document.getElementById("rd-all-releases");
  const allCountriesChk = document.getElementById("rd-all-countries");

  const params = new URLSearchParams({
    sort_by: sortSelect.value,
    page: page,
    language: "en-US",
    include_adult: "false",
    include_video: "false",
  });

  // only apply sliders after Search is pressed
  if (state.filtersApplied) {
    params.set("vote_average.gte", scoreMinIn.value);
    params.set("vote_average.lte", scoreMaxIn.value);
    params.set("vote_count.gte", votesMinIn.value);
    params.set("with_runtime.gte", runtimeMinIn.value);
    params.set("with_runtime.lte", runtimeMaxIn.value);
  }

  if (state.selectedGenres.size > 0) {
    params.set("with_genres", [...state.selectedGenres].join(","));
  }

  if (state.selectedKeywords.size > 0) {
    params.set("with_keywords", [...state.selectedKeywords].join(","));
  }

  if (dateFrom.value) params.set("primary_release_date.gte", dateFrom.value);
  if (dateTo.value) params.set("primary_release_date.lte", dateTo.value);

  if (
    !allReleasesChk.checked &&
    !allCountriesChk?.checked &&
    countrySelect.value
  ) {
    params.set("region", countrySelect.value);
  }

  if (languageSelect.value) {
    params.set("with_original_language", languageSelect.value);
  }

  return `${DISCOVER_URL}?${params.toString()}`;
}

// Relaease dates
// Replace the commented-out initReleaseDates with this working version:
function initReleaseDates() {
  const allReleasesChk = document.getElementById("rd-all-releases");
  const allCountriesChk = document.getElementById("rd-all-countries");
  const countriesRow = document.getElementById("rd-countries-row");
  const countryWrap = document.getElementById("rd-country-wrap");
  const typesWrap = document.getElementById("rd-types-wrap");

  function applyReleaseDatesUI() {
    const allReleases = allReleasesChk.checked;
    const allCountries = allCountriesChk.checked;

    if (countriesRow) {
      countriesRow.style.display = allReleases ? "none" : "flex";
    }

    if (countryWrap) {
      if (allReleases || allCountries) {
        countryWrap.style.display = "none";
      } else {
        countryWrap.style.display = "block";
      }
    }

    if (typesWrap) {
      typesWrap.style.display = allReleases ? "none" : "flex";
    }

    updateSearchButtonsState();
  }

  if (allReleasesChk) {
    allReleasesChk.addEventListener("change", applyReleaseDatesUI);
  }

  if (allCountriesChk) {
    allCountriesChk.addEventListener("change", applyReleaseDatesUI);
  }

  applyReleaseDatesUI();
}

// GENRES
async function initGenres() {
  try {
    const data = await apiFetch(GENRE_URL);
    state.genres = data.genres;
    renderGenreTags();
  } catch (err) {
    console.warn("Could not load genres:", err.message);
  }
}

// Render genre pill tags into sidebar
function renderGenreTags() {
  genreList.innerHTML = "";
  state.genres.forEach((genre) => {
    const tag = document.createElement("button");
    tag.className = "genre-list__tag";
    tag.dataset.id = genre.id;
    tag.textContent = genre.name;
    tag.addEventListener("click", () => toggleGenre(tag, genre.id));
    genreList.appendChild(tag);
  });
}

//  Toggle a genre tag active/inactive.

function toggleGenre(el, id) {
  if (state.selectedGenres.has(id)) {
    state.selectedGenres.delete(id);
    el.classList.remove("is-active");
  } else {
    state.selectedGenres.add(id);
    el.classList.add("is-active");
  }

  state.filtersApplied = false;
  updateSearchButtonsState();
}
async function initCountries() {
  try {
    const data = await apiFetch(COUNTRIES_URL);
    state.countries = data;
    renderCountryOptions();
  } catch (err) {
    console.warn("Could not load countries:", err.message);
  }
  console.log("Countries loaded:", state.countries);
}

function renderCountryOptions() {
  const list = document.getElementById("country-list");
  const selectedText = document.getElementById("country-selected-text");
  const searchInput = document.getElementById("country-search");
  const dropdownToggle = document.getElementById("country-selected");
  const dropdown = document.getElementById("country-dropdown-list");

  list.innerHTML = "";

  state.countries.forEach((country) => {
    const flag = country.iso_3166_1
      .toUpperCase()
      .replace(/./g, (char) =>
        String.fromCodePoint(127397 + char.charCodeAt(0)),
      );

    const li = document.createElement("li");
    li.dataset.value = country.iso_3166_1;
    li.dataset.label = `${flag} ${country.english_name}`;
    li.innerHTML = `<span>${flag}</span><span>${country.english_name}</span>`;

    if (country.iso_3166_1 === "AM") {
      li.classList.add("is-selected");
      selectedText.textContent = li.dataset.label;
      countrySelect.value = "AM";
    }

    li.addEventListener("click", () => {
      list
        .querySelectorAll("li")
        .forEach((el) => el.classList.remove("is-selected"));

      li.classList.add("is-selected");
      selectedText.textContent = li.dataset.label;
      countrySelect.value = country.iso_3166_1;
      dropdown.classList.remove("is-open");
      updateSearchButtonsState();
    });

    list.appendChild(li);
  });

  dropdownToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown.classList.toggle("is-open");

    if (dropdown.classList.contains("is-open")) {
      searchInput.focus();
      searchInput.value = "";
      filterCountryList("");
    }
  });

  document.addEventListener("click", () => {
    dropdown.classList.remove("is-open");
  });

  dropdown.addEventListener("click", (e) => e.stopPropagation());

  searchInput.addEventListener("input", () => {
    filterCountryList(searchInput.value);
  });

  function filterCountryList(query) {
    const q = query.toLowerCase();

    list.querySelectorAll("li").forEach((li) => {
      const match = li.dataset.label.toLowerCase().includes(q);
      li.classList.toggle("is-hidden", !match);
    });
  }
}

//Langauge selector
async function initLanguages() {
  try {
    const data = await apiFetch(LANGUAGE_URL);
    state.languages = data;
    renderLanguageOptions();
  } catch (err) {
    console.warn("Could not load languages:", err.message);
  }
}

function renderLanguageOptions() {
  const list = document.getElementById("language-list");
  const selectedText = document.getElementById("language-selected-text");
  const searchInput = document.getElementById("language-search");
  const dropdownToggle = document.getElementById("language-selected");
  const dropdown = document.getElementById("language-dropdown-list");

  list.innerHTML = "";

  state.languages.forEach((language) => {
    const count = state.languageCounts?.[language.iso_639_1];
    const label =
      count != null
        ? `${language.english_name} (${count.toLocaleString()})`
        : language.english_name;

    const li = document.createElement("li");
    li.dataset.value = language.iso_639_1;
    li.dataset.label = label;
    li.textContent = label;

    li.addEventListener("click", () => {
      list
        .querySelectorAll("li")
        .forEach((el) => el.classList.remove("is-selected"));

      li.classList.add("is-selected");
      selectedText.textContent = label;
      languageSelect.value = language.iso_639_1;
      dropdown.classList.remove("is-open");

      state.filtersApplied = false;
      updateSearchButtonsState();
    });

    list.appendChild(li);
  });

  languageSelect.value = "";
  selectedText.textContent = "None selected";

  dropdownToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown.classList.toggle("is-open");

    if (dropdown.classList.contains("is-open")) {
      searchInput.focus();
      searchInput.value = "";
      filterLanguageList("");
    }
  });

  document.addEventListener("click", () => {
    dropdown.classList.remove("is-open");
  });

  dropdown.addEventListener("click", (e) => e.stopPropagation());

  searchInput.addEventListener("input", () => {
    filterLanguageList(searchInput.value);
  });

  function filterLanguageList(query) {
    const q = query.toLowerCase();

    list.querySelectorAll("li").forEach((li) => {
      li.classList.toggle(
        "is-hidden",
        !li.dataset.label.toLowerCase().includes(q),
      );
    });
  }
}
// MOVIES Fetching
async function fetchMovies(reset = false) {
  if (state.isLoading) return;
  state.isLoading = true;

  setLoading(true);
  hideError();

  if (reset) {
    state.currentPage = 1;
    movieGrid.innerHTML = "";
    loadMoreWrap.style.display = "none";
  }

  try {
    const url = buildDiscoverUrl(state.currentPage);
    const data = await apiFetch(url);

    state.totalPages = data.total_pages;

    if (data.results.length === 0 && reset) {
      showError("No movies found. Try adjusting your filters.");
      return;
    }

    data.results.forEach((movie) => {
      const card = createMovieCard(movie);
      movieGrid.appendChild(card);
    });

    // Show / hide Load More button
    if (state.currentPage < state.totalPages) {
      loadMoreWrap.style.display = "block";
      loadMoreBtn.disabled = false;
    } else {
      loadMoreWrap.style.display = "none";
    }
  } catch (err) {
    console.error("Fetch error:", err);
    showError(
      "Failed to load movies. Please check your API key or try again later.",
    );
  } finally {
    state.isLoading = false;
    setLoading(false);
  }
}

// CARD RENDERING

function createMovieCard(movie) {
  const card = document.createElement("article");
  card.className = "movie-card";

  const posterWrap = document.createElement("div");
  posterWrap.className = "movie-card__poster-wrap";

  const menuBtn = document.createElement("button");
  menuBtn.className = "movie-card__menu";
  menuBtn.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2"></circle>
      <circle cx="12" cy="12" r="2"></circle>
      <circle cx="19" cy="12" r="2"></circle>
    </svg>
  `;
  posterWrap.appendChild(menuBtn);

  // Poster
  if (movie.poster_path) {
    const img = document.createElement("img");
    img.className = "movie-card__poster";
    img.src = `${IMG_BASE}${movie.poster_path}`;
    img.alt = movie.title;
    img.loading = "lazy";
    posterWrap.appendChild(img);
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "movie-card__poster--placeholder";
    placeholder.textContent = movie.title;
    posterWrap.appendChild(placeholder);
  }

  const scoreEl = buildScoreRing(movie.vote_average);
  posterWrap.appendChild(scoreEl);

  const info = document.createElement("div");
  info.className = "movie-card__info";

  const title = document.createElement("p");
  title.className = "movie-card__title";
  title.textContent = movie.title;

  const date = document.createElement("p");
  date.className = "movie-card__date";
  date.textContent = formatDate(movie.release_date);

  info.appendChild(title);
  info.appendChild(date);

  card.appendChild(posterWrap);
  card.appendChild(info);

  return card;
}

function buildScoreRing(score) {
  const pct = Math.round(score * 10);
  const r = 15;
  const cx = 18;
  const cy = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  let strokeColor = "var(--color-score-bad)";
  if (pct >= 70) strokeColor = "var(--color-score-ring)";
  else if (pct >= 40) strokeColor = "var(--color-score-low)";

  const text = pct === 0 ? "NR" : `${pct}%`;

  const outer = document.createElement("div");
  outer.className = "movie-card__score";

  const inner = document.createElement("div");
  inner.className = "score-ring-wrapper";

  inner.innerHTML = `
    <svg class="score-ring" viewBox="0 0 36 36">
      <circle class="score-circle-bg" cx="${cx}" cy="${cy}" r="${r + 3}" />
      <circle class="score-ring__bg"
        cx="${cx}" cy="${cy}" r="${r}"
        stroke-dasharray="${circ}" />
      <circle class="score-ring__fill"
        cx="${cx}" cy="${cy}" r="${r}"
        stroke="${strokeColor}"
        stroke-dasharray="${circ.toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}" />
    </svg>

    <div class="score-ring__text">${text}</div>
  `;

  outer.appendChild(inner);
  return outer;
}

// Show or hide the loading spinner

function setLoading(show) {
  loader.classList.toggle("is-visible", show);
}

// Display an error message
function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.add("is-visible");
}

// Hide the error message
function hideError() {
  errorMsg.textContent = "";
  errorMsg.classList.remove("is-visible");
}

//  Format an ISO date string to "Month DD, YYYY".

function formatDate(dateStr) {
  if (!dateStr) return "Unknown";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// COLLAPSIBLE FILTER CARDS

function initCollapsibles() {
  document.querySelectorAll(".filter-card__toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.target;
      const body = document.getElementById(targetId);
      const hidden = body.classList.toggle("is-hidden");
      btn.classList.toggle("is-collapsed", hidden);
    });
  });
}

// RANGE SLIDERS — live value display
const scoreMin = document.getElementById("score-min");
const scoreMax = document.getElementById("score-max");
const scoreFill = document.getElementById("score-fill");
const scoreMinBubble = document.getElementById("score-min-bubble");
const scoreMaxBubble = document.getElementById("score-max-bubble");

const runtimeMin = document.getElementById("runtime-min");
const runtimeMax = document.getElementById("runtime-max");
const runtimeFill = document.getElementById("runtime-fill");
const runtimeMinBubble = document.getElementById("runtime-min-bubble");
const runtimeMaxBubble = document.getElementById("runtime-max-bubble");

const votesMin = document.getElementById("votes-min");
const votesBubble = document.getElementById("votes-bubble");

function getPercent(input) {
  const min = Number(input.min);
  const max = Number(input.max);
  const value = Number(input.value);
  return ((value - min) / (max - min)) * 100;
}

function setBubblePosition(input, bubble) {
  const percent = getPercent(input);
  bubble.style.left = `calc(${percent}% + (${8 - percent * 0.15}px))`;
  bubble.textContent = input.value;
}

function showBubble(bubble) {
  bubble.classList.add("is-visible");
}

function hideBubble(bubble) {
  bubble.classList.remove("is-visible");
}

function updateDualRange(minInput, maxInput, fill, minBubble, maxBubble) {
  let minValue = Number(minInput.value);
  let maxValue = Number(maxInput.value);

  if (minValue > maxValue) {
    if (document.activeElement === minInput) {
      minInput.value = maxValue;
      minValue = maxValue;
    } else {
      maxInput.value = minValue;
      maxValue = minValue;
    }
  }

  const min = Number(minInput.min);
  const max = Number(minInput.max);

  const left = ((minValue - min) / (max - min)) * 100;
  const right = ((maxValue - min) / (max - min)) * 100;

  fill.style.left = `${left}%`;
  fill.style.width = `${right - left}%`;

  setBubblePosition(minInput, minBubble);
  setBubblePosition(maxInput, maxBubble);
}

function updateSingleRange(input, bubble) {
  const percent = getPercent(input);

  input.style.setProperty("--single-progress", `${percent}%`);
  setBubblePosition(input, bubble);
}

scoreMin.addEventListener("input", () => {
  updateDualRange(
    scoreMin,
    scoreMax,
    scoreFill,
    scoreMinBubble,
    scoreMaxBubble,
  );
  showBubble(scoreMinBubble);
});

scoreMax.addEventListener("input", () => {
  updateDualRange(
    scoreMin,
    scoreMax,
    scoreFill,
    scoreMinBubble,
    scoreMaxBubble,
  );
  showBubble(scoreMaxBubble);
});

runtimeMin.addEventListener("input", () => {
  updateDualRange(
    runtimeMin,
    runtimeMax,
    runtimeFill,
    runtimeMinBubble,
    runtimeMaxBubble,
  );
  showBubble(runtimeMinBubble);
});

runtimeMax.addEventListener("input", () => {
  updateDualRange(
    runtimeMin,
    runtimeMax,
    runtimeFill,
    runtimeMinBubble,
    runtimeMaxBubble,
  );
  showBubble(runtimeMaxBubble);
});

votesMin.addEventListener("input", () => {
  updateSingleRange(votesMin, votesBubble);
  showBubble(votesBubble);
});

[scoreMin, scoreMax, runtimeMin, runtimeMax, votesMin].forEach((input) => {
  input.addEventListener("pointerup", () => {
    if (input === scoreMin) hideBubble(scoreMinBubble);
    if (input === scoreMax) hideBubble(scoreMaxBubble);
    if (input === runtimeMin) hideBubble(runtimeMinBubble);
    if (input === runtimeMax) hideBubble(runtimeMaxBubble);
    if (input === votesMin) hideBubble(votesBubble);
  });

  input.addEventListener("blur", () => {
    if (input === scoreMin) hideBubble(scoreMinBubble);
    if (input === scoreMax) hideBubble(scoreMaxBubble);
    if (input === runtimeMin) hideBubble(runtimeMinBubble);
    if (input === runtimeMax) hideBubble(runtimeMaxBubble);
    if (input === votesMin) hideBubble(votesBubble);
  });
});

updateDualRange(scoreMin, scoreMax, scoreFill, scoreMinBubble, scoreMaxBubble);
updateDualRange(
  runtimeMin,
  runtimeMax,
  runtimeFill,
  runtimeMinBubble,
  runtimeMaxBubble,
);
updateSingleRange(votesMin, votesBubble);

// EVENT LISTENERS
function initEvents() {
  searchBtn.addEventListener("click", runSearch);

  if (bottomSearchBtn) {
    bottomSearchBtn.addEventListener("click", runSearch);
  }

  loadMoreBtn.addEventListener("click", () => {
    state.currentPage += 1;
    fetchMovies(false);
  });
}

// callings

async function init() {
  initCollapsibles();
  setDefaultCheckboxes();
  initReleaseDates();
  initEvents();
  initKeywordInput();
  initSearchButtonStateListeners();

  await initGenres();
  await initCountries();
  await initLanguages();

  // force initial state
  state.filtersApplied = false;
  searchBtn.classList.remove("is-active");

  if (bottomSearchWrap) {
    bottomSearchWrap.classList.remove("is-visible");
  }

  await fetchMovies(true);
}

document.addEventListener("DOMContentLoaded", init);

const header = document.getElementById("site-header");

let lastScrollY = window.scrollY;

window.addEventListener("scroll", () => {
  const currentScrollY = window.scrollY;

  // always show header at top
  if (currentScrollY <= 10) {
    header.classList.remove("header--hidden");
    lastScrollY = currentScrollY;
    console.log("At top, showing header");
    return;
  }

  // scrolling down .... hide
  if (currentScrollY > lastScrollY) {
    header.classList.add("header--hidden");
  }
  // scrolling up ....show
  else {
    header.classList.remove("header--hidden");
  }

  lastScrollY = currentScrollY;
});

const menuToggle = document.getElementById("menu-toggle");
const mobileNav = document.getElementById("mobile-nav");

menuToggle.addEventListener("click", () => {
  mobileNav.classList.toggle("header__nav--open");
});

//checkbox

function setDefaultCheckboxes() {
  const allReleasesChk = document.getElementById("rd-all-releases");
  const allCountriesChk = document.getElementById("rd-all-countries");
  const releaseTypeChecks = document.querySelectorAll(
    "#rd-types-wrap input[type='checkbox']",
  );

  if (allReleasesChk) {
    allReleasesChk.checked = true;
  }

  if (allCountriesChk) {
    allCountriesChk.checked = true;
  }

  releaseTypeChecks.forEach((checkbox) => {
    checkbox.checked = true;
  });
}
