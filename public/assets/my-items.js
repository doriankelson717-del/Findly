document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireAuth();
  if (!user) return;

  const message = document.getElementById("pageMessage");
  const lostSection = document.getElementById("lostSection");
  const foundSection = document.getElementById("foundSection");
  const lostTab = document.getElementById("lostTab");
  const foundTab = document.getElementById("foundTab");
  const deleteModal = document.getElementById("deleteModal");
  const deleteModalText = document.getElementById("deleteModalText");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  let activeType = "lost";
  let pendingDelete = null;
  let lastDeleteButton = null;

  if (!lostSection || !foundSection || !lostTab || !foundTab) return;

  function showTab(type) {
    activeType = type;
    lostTab.classList.toggle("active", type === "lost");
    foundTab.classList.toggle("active", type === "found");
    lostSection.hidden = type !== "lost";
    foundSection.hidden = type !== "found";
  }

  lostTab.addEventListener("click", () => showTab("lost"));
  foundTab.addEventListener("click", () => showTab("found"));

  function loadingHtml() {
    const card =
      '<div class="loading-card" aria-hidden="true">' +
      '<div class="loading-media"></div>' +
      '<div class="loading-lines">' +
      '<div class="loading-line loading-line-short"></div>' +
      '<div class="loading-line"></div>' +
      '<div class="loading-line loading-line-faint"></div>' +
      "</div></div>";

    return `<div class="list-stack">${card + card + card}</div>`;
  }

  function ownItemHtml(item, type) {
    const detailUrl = `/item-detail.html?type=${type}&id=${encodeURIComponent(item.item_id)}`;
    const editUrl = `/report-item.html?type=${type}&mode=edit&id=${encodeURIComponent(item.item_id)}`;

    return `
      <article class="my-item-card">
        ${itemImageHtml(item, "thumb-placeholder")}
        <div>
          <div class="badge-row">
            <span class="badge badge-${escapeHtml(type)}">${escapeHtml(typeLabel(type))}</span>
            <span class="badge">${escapeHtml(item.category_name || "Uncategorized")}</span>
            <span class="badge badge-${escapeHtml(item.status || "active")}">${escapeHtml(item.status || "active")}</span>
          </div>
          <h3><a href="${detailUrl}">${escapeHtml(item.title)}</a></h3>
          <p class="meta">${escapeHtml(item.location || "")} · ${formatDate(item.event_date)}</p>
          <div class="button-row">
            <a class="btn btn-secondary btn-small" href="${editUrl}">Edit</a>
            <button class="btn btn-danger btn-small" type="button" data-delete-type="${escapeHtml(type)}" data-delete-id="${escapeHtml(item.item_id)}">Delete</button>
          </div>
        </div>
      </article>`;
  }

  async function loadMyItems(type) {
    const container = type === "lost" ? lostSection : foundSection;
    container.innerHTML = loadingHtml();

    const { ok, data } = await apiRequest(`/api/${type}-items/mine`);

    if (!ok) {
      container.innerHTML = "";
      showMessage(message, data.error || "Could not load your items.", "error");
      return;
    }

    const items = data.items || [];

    container.innerHTML = items.length
      ? `<div class="list-stack">${items.map((item) => ownItemHtml(item, type)).join("")}</div>`
      : `<section class="panel"><p>You have not reported any ${type} items yet. <a href="/report-item.html?type=${type}">Report one</a>.</p></section>`;
  }

  function openDeleteModal(button) {
    if (!deleteModal || !deleteModalText || !cancelDeleteBtn) return;

    pendingDelete = {
      type: button.dataset.deleteType,
      id: button.dataset.deleteId,
    };
    lastDeleteButton = button;

    const title =
      button.closest(".my-item-card")?.querySelector("h3")?.textContent?.trim() ||
      "This item";

    deleteModalText.textContent = `${title} will be permanently deleted. This cannot be undone.`;
    deleteModal.hidden = false;
    cancelDeleteBtn.focus();
  }

  function closeDeleteModal() {
    if (deleteModal) deleteModal.hidden = true;
    pendingDelete = null;

    if (lastDeleteButton) {
      lastDeleteButton.focus();
      lastDeleteButton = null;
    }
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-id]");
    if (!button) return;

    openDeleteModal(button);
  });

  if (cancelDeleteBtn) {
    cancelDeleteBtn.addEventListener("click", closeDeleteModal);
  }

  if (deleteModal) {
    deleteModal.addEventListener("click", (event) => {
      if (event.target === deleteModal) closeDeleteModal();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && deleteModal && !deleteModal.hidden) {
      closeDeleteModal();
    }
  });

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener("click", async () => {
      if (!pendingDelete) return;

      const { type, id } = pendingDelete;
      setButtonLoading(confirmDeleteBtn, true, "Deleting...");
      if (cancelDeleteBtn) cancelDeleteBtn.disabled = true;

      try {
        const { ok, data } = await apiRequest(
          `/api/${type}-items/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        );

        if (!ok) {
          closeDeleteModal();
          showMessage(
            message,
            data.error || "Could not delete this item.",
            "error"
          );
          return;
        }

        closeDeleteModal();
        hideMessage(message);
        await loadMyItems(activeType);
      } catch (err) {
        closeDeleteModal();
        showMessage(message, "Network error. Please try again.", "error");
      } finally {
        setButtonLoading(confirmDeleteBtn, false);
        if (cancelDeleteBtn) cancelDeleteBtn.disabled = false;
      }
    });
  }

  await Promise.all([loadMyItems("lost"), loadMyItems("found")]);
  showTab("lost");
});
