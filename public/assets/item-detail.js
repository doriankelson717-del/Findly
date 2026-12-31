document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const type = params.get("type") === "found" ? "found" : "lost";
  const itemId = params.get("id");
  const message = document.getElementById("detailMessage");
  const content = document.getElementById("detailContent");
  const backLink = document.getElementById("backLink");

  if (!content || !message) return;

  if (backLink) {
    backLink.href = `${type}-items.html`;
    backLink.textContent = `Back to ${type} items`;
  }

  document.title = `${type === "found" ? "Found Item" : "Lost Item"} — Findly`;

  if (!itemId || !/^[1-9]\d*$/.test(itemId)) {
    content.innerHTML = `
      <section class="panel">
        <p>This item link is invalid.</p>
      </section>`;
    return;
  }

  try {
    const { ok, data } = await apiRequest(
      `/api/${type}-items/${encodeURIComponent(itemId)}`,
      { ignoreAuthRedirect: true },
    );

    if (!ok) {
      content.innerHTML = "";
      showMessage(message, data.error || "Could not load this item.", "error");
      return;
    }

    const item = data.item;
    const imageClass = item.image_url ? "detail-image" : "detail-placeholder";

    content.innerHTML = `
      <div class="detail-layout">
        <div>
          ${itemImageHtml(item, imageClass)}
        </div>
        <div>
          <div class="badge-row">
            <span class="badge badge-${escapeHtml(type)}">${escapeHtml(typeLabel(type))}</span>
            <span class="badge">${escapeHtml(item.category_name || "Uncategorized")}</span>
            <span class="badge badge-${escapeHtml(item.status || "active")}">${escapeHtml(item.status || "active")}</span>
          </div>
          <h1>${escapeHtml(item.title)}</h1>
          <p>${escapeHtml(item.description || "")}</p>
          <dl class="detail-facts">
            <dt>Location</dt>
            <dd>${escapeHtml(item.location || "Not provided")}</dd>
            <dt>Date</dt>
            <dd>${formatDate(item.event_date)}</dd>
            <dt>Reported by</dt>
            <dd>${escapeHtml(reporterName(item))}</dd>
            <dt>Reported on</dt>
            <dd>${formatDate(item.created_at)}</dd>
          </dl>
        </div>
      </div>`;
  } catch (err) {
    content.innerHTML = "";
    showMessage(message, "Network error. Please try again.", "error");
  }
});
