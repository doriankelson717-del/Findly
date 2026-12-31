document.addEventListener("DOMContentLoaded", async () => {
  const admin = await requireAdminPage();
  if (!admin) return;

  const adminContent = document.getElementById("adminContent");
  if (adminContent) adminContent.hidden = false;

  const message = document.getElementById("pageMessage");
  const list = document.getElementById("reportsList");
  const filterForm = document.getElementById("filterForm");
  const statusSelect = document.getElementById("statusSelect");
  const refreshBtn = document.getElementById("refreshBtn");
  const decisionModal = document.getElementById("decisionModal");
  const decisionModalTitle = document.getElementById("decisionModalTitle");
  const decisionModalText = document.getElementById("decisionModalText");
  const cancelDecisionBtn = document.getElementById("cancelDecisionBtn");
  const confirmDecisionBtn = document.getElementById("confirmDecisionBtn");

  let pendingDecision = null;
  let lastDecisionButton = null;

  const counts = {
    pending: document.getElementById("pendingCount"),
    resolved: document.getElementById("resolvedCount"),
    dismissed: document.getElementById("dismissedCount"),
  };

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

  function reportImage(report) {
    if (report.item_image_url) {
      return `<img src="${escapeHtml(report.item_image_url)}" alt="${escapeHtml(report.item_title || "Item image")}">`;
    }

    return `<div class="thumb-placeholder">No image</div>`;
  }

  function reportHtml(report) {
    const detailUrl = `/item-detail.html?type=${report.item_type}&id=${encodeURIComponent(report.item_id)}`;
    let actions = "";

    if (report.status === "pending") {
      actions = `
        <div class="button-row">
          <button class="btn btn-danger btn-small" type="button" data-report-decision="resolved" data-report-id="${escapeHtml(report.report_id)}">Resolve and remove item</button>
          <button class="btn btn-secondary btn-small" type="button" data-report-decision="dismissed" data-report-id="${escapeHtml(report.report_id)}">Dismiss report</button>
        </div>`;
    }

    return `
      <article class="report-card">
        ${reportImage(report)}
        <div>
          <div class="badge-row">
            <span class="badge badge-${escapeHtml(report.item_type || "lost")}">${escapeHtml(typeLabel(report.item_type))}</span>
            <span class="badge badge-${escapeHtml(report.status || "pending")}">${escapeHtml(report.status || "pending")}</span>
            <span class="badge">${escapeHtml(report.item_status || "active")}</span>
          </div>
          <h3><a href="${detailUrl}">${escapeHtml(report.item_title || "Reported item")}</a></h3>
          <p class="meta">Item owner: ${escapeHtml(report.item_owner_name || "Unknown")}</p>
          <p class="meta">Reported by: ${escapeHtml(report.reporter_name || "Unknown")}${report.reporter_email ? ` · ${escapeHtml(report.reporter_email)}` : ""}</p>
          <p><strong>Reason:</strong> ${escapeHtml(report.reason || "")}</p>
          <p class="meta">Submitted ${formatDateTime(report.created_at)}${report.reviewed_at ? ` · Reviewed ${formatDateTime(report.reviewed_at)} by ${escapeHtml(report.reviewer_name || "Admin")}` : ""}</p>
          <p class="meta">${escapeHtml(report.item_location || "")} · ${formatDate(report.item_event_date)}</p>
          ${actions}
        </div>
      </article>`;
  }

  async function loadCounts() {
    const { ok, data } = await apiRequest("/api/reports");
    if (!ok || !data.reports) return;

    const nextCounts = { pending: 0, resolved: 0, dismissed: 0 };

    data.reports.forEach((report) => {
      if (Object.prototype.hasOwnProperty.call(nextCounts, report.status)) {
        nextCounts[report.status] += 1;
      }
    });

    Object.entries(counts).forEach(([status, element]) => {
      if (element) element.textContent = nextCounts[status];
    });
  }

  async function loadReports() {
    if (!list) return;

    hideMessage(message);
    list.innerHTML = loadingHtml();
    setButtonLoading(refreshBtn, true, "Loading...");

    const status = statusSelect ? statusSelect.value : "";
    const path = status
      ? `/api/reports?status=${encodeURIComponent(status)}`
      : "/api/reports";

    try {
      const { ok, data } = await apiRequest(path);

      if (!ok) {
        list.innerHTML = "";
        showMessage(message, data.error || "Could not load reports.", "error");
        return;
      }

      const reports = data.reports || [];

      list.innerHTML = reports.length
        ? `<div class="list-stack">${reports.map(reportHtml).join("")}</div>`
        : `<section class="panel"><p>No reports found for this filter.</p></section>`;
    } catch (err) {
      list.innerHTML = "";
      showMessage(message, "Network error. Please try again.", "error");
    } finally {
      setButtonLoading(refreshBtn, false);
    }
  }

  async function reload() {
    await Promise.all([loadCounts(), loadReports()]);
  }

  function openDecisionModal(button) {
    if (!decisionModal || !decisionModalTitle || !decisionModalText || !cancelDecisionBtn || !confirmDecisionBtn) {
      return;
    }

    pendingDecision = {
      id: button.dataset.reportId,
      status: button.dataset.reportDecision,
    };
    lastDecisionButton = button;

    const isResolve = pendingDecision.status === "resolved";
    decisionModalTitle.textContent = isResolve
      ? "Resolve this report?"
      : "Dismiss this report?";
    decisionModalText.textContent = isResolve
      ? "This will resolve the report and remove the reported item from Findly."
      : "This will dismiss the report without changing the item.";
    confirmDecisionBtn.textContent = isResolve
      ? "Resolve and remove item"
      : "Dismiss report";
    confirmDecisionBtn.className = isResolve ? "btn btn-danger" : "btn btn-secondary";

    decisionModal.hidden = false;
    cancelDecisionBtn.focus();
  }

  function closeDecisionModal() {
    if (decisionModal) decisionModal.hidden = true;
    pendingDecision = null;

    if (lastDecisionButton) {
      lastDecisionButton.focus();
      lastDecisionButton = null;
    }
  }

  if (filterForm) {
    filterForm.addEventListener("submit", (event) => {
      event.preventDefault();
      loadReports();
    });
  }

  if (statusSelect) {
    statusSelect.addEventListener("change", loadReports);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-report-decision]");
    if (!button) return;

    openDecisionModal(button);
  });

  if (cancelDecisionBtn) {
    cancelDecisionBtn.addEventListener("click", closeDecisionModal);
  }

  if (decisionModal) {
    decisionModal.addEventListener("click", (event) => {
      if (event.target === decisionModal) closeDecisionModal();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && decisionModal && !decisionModal.hidden) {
      closeDecisionModal();
    }
  });

  if (confirmDecisionBtn) {
    confirmDecisionBtn.addEventListener("click", async () => {
      if (!pendingDecision) return;

      const decision = pendingDecision.status;
      setButtonLoading(
        confirmDecisionBtn,
        true,
        decision === "resolved" ? "Resolving..." : "Dismissing..."
      );
      if (cancelDecisionBtn) cancelDecisionBtn.disabled = true;

      try {
        const { ok, data } = await apiRequest(
          `/api/reports/${encodeURIComponent(pendingDecision.id)}/status`,
          {
            method: "PATCH",
            body: { status: decision },
          }
        );

        if (!ok) {
          closeDecisionModal();
          showMessage(message, data.error || "Could not update this report.", "error");
          return;
        }

        closeDecisionModal();
        hideMessage(message);
        await reload();
      } catch (err) {
        closeDecisionModal();
        showMessage(message, "Network error. Please try again.", "error");
      } finally {
        setButtonLoading(confirmDecisionBtn, false);
        if (cancelDecisionBtn) cancelDecisionBtn.disabled = false;
      }
    });
  }

  await reload();
});
