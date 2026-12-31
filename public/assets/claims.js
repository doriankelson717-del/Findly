document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireAuth();
  if (!user) return;

  const message = document.getElementById("pageMessage");
  const mineSection = document.getElementById("mineSection");
  const receivedSection = document.getElementById("receivedSection");
  const mineTab = document.getElementById("mineTab");
  const receivedTab = document.getElementById("receivedTab");
  const decisionModal = document.getElementById("decisionModal");
  const decisionModalTitle = document.getElementById("decisionModalTitle");
  const decisionModalText = document.getElementById("decisionModalText");
  const cancelDecisionBtn = document.getElementById("cancelDecisionBtn");
  const confirmDecisionBtn = document.getElementById("confirmDecisionBtn");

  let activeTab = "mine";
  let pendingDecision = null;
  let lastDecisionButton = null;

  if (!mineSection || !receivedSection || !mineTab || !receivedTab) return;

  function showTab(tab) {
    activeTab = tab;
    mineTab.classList.toggle("active", tab === "mine");
    receivedTab.classList.toggle("active", tab === "received");
    mineSection.hidden = tab !== "mine";
    receivedSection.hidden = tab !== "received";
  }

  mineTab.addEventListener("click", () => showTab("mine"));
  receivedTab.addEventListener("click", () => showTab("received"));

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

  function claimImage(claim) {
    if (claim.item_image_url) {
      return `<img src="${escapeHtml(claim.item_image_url)}" alt="${escapeHtml(claim.item_title || "Item image")}">`;
    }

    return `<div class="thumb-placeholder">No image</div>`;
  }

  function claimHtml(claim, mode) {
    const detailUrl = `/item-detail.html?type=${claim.item_type}&id=${encodeURIComponent(claim.item_id)}`;
    let actions = "";

    if (mode === "received" && claim.status === "pending") {
      actions = `
        <div class="button-row">
          <button class="btn btn-small" type="button" data-decision="approved" data-claim-id="${escapeHtml(claim.claim_id)}">Approve claim</button>
          <button class="btn btn-secondary btn-small" type="button" data-decision="rejected" data-claim-id="${escapeHtml(claim.claim_id)}">Reject claim</button>
        </div>`;
    }

    const claimantLine =
      mode === "received"
        ? `<p class="meta">Claimant: ${escapeHtml(claim.claimant_name || "Unknown")}${claim.claimant_email ? ` · ${escapeHtml(claim.claimant_email)}` : ""}</p>`
        : `<p class="meta">Item owner: ${escapeHtml(claim.item_owner_name || "Unknown")}</p>`;

    let contactAction = "";

    if (mode === "received" && claim.status === "approved" && claim.claimant_email) {
      contactAction = `
        <div class="button-row">
          <a class="btn btn-secondary btn-small" href="mailto:${escapeHtml(claim.claimant_email)}">Email claimant</a>
        </div>`;
    }

    return `
      <article class="claim-card">
        ${claimImage(claim)}
        <div>
          <div class="badge-row">
            <span class="badge badge-${escapeHtml(claim.item_type || "lost")}">${escapeHtml(typeLabel(claim.item_type))}</span>
            <span class="badge">${escapeHtml(claim.item_status || "active")}</span>
            <span class="badge badge-${escapeHtml(claim.status || "pending")}">${escapeHtml(claim.status || "pending")}</span>
          </div>
          <h3><a href="${detailUrl}">${escapeHtml(claim.item_title || "Item")}</a></h3>
          ${claimantLine}
          <p class="meta">${escapeHtml(claim.item_location || "")} · ${formatDate(claim.item_event_date)}</p>
          ${claim.message ? `<p>${escapeHtml(claim.message)}</p>` : `<p class="muted">No message provided.</p>`}
          <p class="meta">Submitted ${formatDateTime(claim.created_at)}${claim.reviewed_at ? ` · Reviewed ${formatDateTime(claim.reviewed_at)}` : ""}</p>
          ${actions}
          ${contactAction}
        </div>
      </article>`;
  }

  async function loadClaims(mode) {
    const container = mode === "mine" ? mineSection : receivedSection;
    container.innerHTML = loadingHtml();

    const { ok, data } = await apiRequest(`/api/claims/${mode}`);

    if (!ok) {
      container.innerHTML = "";
      showMessage(message, data.error || "Could not load claims.", "error");
      return;
    }

    const claims = data.claims || [];

    container.innerHTML = claims.length
      ? `<div class="list-stack">${claims.map((claim) => claimHtml(claim, mode)).join("")}</div>`
      : `<section class="panel"><p>${mode === "mine" ? "You have not submitted any claims yet." : "You have not received any claims yet."}</p></section>`;
  }

  function openDecisionModal(button) {
    if (!decisionModal || !decisionModalTitle || !decisionModalText || !cancelDecisionBtn || !confirmDecisionBtn) {
      return;
    }

    pendingDecision = {
      id: button.dataset.claimId,
      status: button.dataset.decision,
    };
    lastDecisionButton = button;

    const isApprove = pendingDecision.status === "approved";
    decisionModalTitle.textContent = isApprove ? "Approve this claim?" : "Reject this claim?";
    decisionModalText.textContent = isApprove
      ? "Approving this claim will mark the item as claimed and reject its other pending claims."
      : "Rejecting this claim will leave the item active for other claims.";
    confirmDecisionBtn.textContent = isApprove ? "Approve claim" : "Reject claim";
    confirmDecisionBtn.className = isApprove ? "btn" : "btn btn-secondary";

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

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-decision]");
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
        decision === "approved" ? "Approving..." : "Rejecting..."
      );
      if (cancelDecisionBtn) cancelDecisionBtn.disabled = true;

      try {
        const { ok, data } = await apiRequest(
          `/api/claims/${encodeURIComponent(pendingDecision.id)}/status`,
          {
            method: "PATCH",
            body: { status: decision },
          }
        );

        if (!ok) {
          closeDecisionModal();
          showMessage(message, data.error || "Could not update this claim.", "error");
          return;
        }

        closeDecisionModal();
        hideMessage(message);
        await loadClaims(activeTab);
      } catch (err) {
        closeDecisionModal();
        showMessage(message, "Network error. Please try again.", "error");
      } finally {
        setButtonLoading(confirmDecisionBtn, false);
        if (cancelDecisionBtn) cancelDecisionBtn.disabled = false;
      }
    });
  }

  await Promise.all([loadClaims("mine"), loadClaims("received")]);
  showTab("mine");
});
