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

  const currentUser = await refreshUser();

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
      </div>
      <div id="itemActions" class="item-actions"></div>`;
    const actions = document.getElementById("itemActions");

    if (actions) {
      const isOwner = currentUser && item.user_id === currentUser.user_id;

      if (currentUser && !isOwner && item.status === "active") {
        actions.innerHTML = `
          <section class="panel" aria-labelledby="claimHeading">
            <h2 id="claimHeading">Claim this item</h2>
            <div id="claimMessage" class="notice" hidden></div>
            <form id="claimForm">
              <div class="form-group">
                <label for="claimMessageText">Message (optional)</label>
                <textarea id="claimMessageText" placeholder="Briefly explain why this item belongs to you, or that you found it."></textarea>
              </div>
              <button class="btn" id="claimBtn" type="submit">Submit claim</button>
            </form>
          </section>
          <section class="panel" aria-labelledby="reportHeading">
            <h2 id="reportHeading">Report this listing</h2>
            <p class="muted">Tell an admin why this listing may be fake or inappropriate.</p>
            <div id="reportMessage" class="notice" hidden></div>
            <form id="reportForm">
              <div class="form-group">
                <label for="reportReason">Reason</label>
                <textarea id="reportReason" required placeholder="Explain the concern"></textarea>
              </div>
              <button class="btn btn-secondary" id="reportBtn" type="submit">Submit report</button>
            </form>
          </section>`;
      } else if (!currentUser) {
        const loginUrl = `/login.html?redirect=${encodeURIComponent(currentPathWithQuery())}`;

        actions.innerHTML = `
          <section class="panel">
            <h2>Want to claim this item?</h2>
            <p class="muted">Log in to submit a claim or report this listing.</p>
            <p><a class="btn" href="${loginUrl}">Log in</a></p>
          </section>`;
      }
    }

    const claimForm = document.getElementById("claimForm");
    if (claimForm) {
      const claimMessageEl = document.getElementById("claimMessage");
      const claimBtn = document.getElementById("claimBtn");

      claimForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        hideMessage(claimMessageEl);
        setButtonLoading(claimBtn, true, "Submitting...");

        try {
          const claimMessageText = document
            .getElementById("claimMessageText")
            .value.trim();

          const { ok, data } = await apiRequest("/api/claims", {
            method: "POST",
            body: {
              item_id: item.item_id,
              message: claimMessageText || null,
            },
          });

          if (!ok) {
            showMessage(
              claimMessageEl,
              data.error || "Could not submit claim.",
              "error"
            );
            return;
          }

          showMessage(
            claimMessageEl,
            "Claim submitted. The item owner can review it from their claims page.",
            "success"
          );
          claimForm.reset();
        } catch (err) {
          showMessage(claimMessageEl, "Network error. Please try again.", "error");
        } finally {
          setButtonLoading(claimBtn, false);
        }
      });
    }

    const reportForm = document.getElementById("reportForm");
    if (reportForm) {
      const reportMessageEl = document.getElementById("reportMessage");
      const reportBtn = document.getElementById("reportBtn");

      reportForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        hideMessage(reportMessageEl);

        const reason = document.getElementById("reportReason").value.trim();

        if (!reason) {
          showMessage(reportMessageEl, "Please enter a reason.");
          return;
        }

        setButtonLoading(reportBtn, true, "Submitting...");

        try {
          const { ok, data } = await apiRequest("/api/reports", {
            method: "POST",
            body: { item_id: item.item_id, reason },
          });

          if (!ok) {
            showMessage(
              reportMessageEl,
              data.error || "Could not submit report.",
              "error"
            );
            return;
          }

          showMessage(reportMessageEl, "Report submitted for admin review.", "success");
          reportForm.reset();
        } catch (err) {
          showMessage(reportMessageEl, "Network error. Please try again.", "error");
        } finally {
          setButtonLoading(reportBtn, false);
        }
      });
    }
  } catch (err) {
    content.innerHTML = "";
    showMessage(message, "Network error. Please try again.", "error");
  }
});
