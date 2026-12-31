document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("filterForm");
  const searchInput = document.getElementById("searchInput");
  const categorySelect = document.getElementById("categorySelect");
  const clearBtn = document.getElementById("clearBtn");
  const searchBtn = document.getElementById("searchBtn");
  const grid = document.getElementById("foundGrid");
  const message = document.getElementById("foundMessage");
  const resultCount = document.getElementById("resultCount");

  if (!form || !searchInput || !categorySelect || !grid) return;

  const params = new URLSearchParams(window.location.search);
  searchInput.value = params.get("q") || "";

  const categories = await loadCategories();
  populateCategorySelect(categorySelect, categories, {
    includeAll: true,
    selected: params.get("category_id") || "",
  });

  function loadingHtml() {
    const card =
      '<div class="loading-card" aria-hidden="true">' +
      '<div class="loading-media"></div>' +
      '<div class="loading-lines">' +
      '<div class="loading-line loading-line-short"></div>' +
      '<div class="loading-line"></div>' +
      '<div class="loading-line loading-line-faint"></div>' +
      "</div></div>";

    return card + card + card;
  }

  async function loadItems() {
    hideMessage(message);
    grid.innerHTML = loadingHtml();
    resultCount.textContent = "";
    setButtonLoading(searchBtn, true, "Searching...");

    const queryParams = new URLSearchParams();
    if (searchInput.value.trim()) queryParams.set("q", searchInput.value.trim());
    if (categorySelect.value) queryParams.set("category_id", categorySelect.value);

    try {
      const query = queryParams.toString();
      const { ok, data } = await apiRequest(
        "/api/found-items" + (query ? "?" + query : ""),
        { ignoreAuthRedirect: true }
      );

      if (!ok) {
        grid.innerHTML = "";
        showMessage(message, data.error || "Could not load found items.", "error");
        return;
      }

      renderItemCards(
        grid,
        data.items || [],
        "found",
        "No found items match your search."
      );
      resultCount.textContent = (data.items || []).length + " item(s) found";
    } catch (err) {
      grid.innerHTML = "";
      showMessage(message, "Network error. Please try again.", "error");
    } finally {
      setButtonLoading(searchBtn, false);
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    loadItems();
  });

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      categorySelect.value = "";
      loadItems();
    });
  }

  categorySelect.addEventListener("change", loadItems);
  loadItems();
});
