document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const type = params.get("type") === "found" ? "found" : "lost";
  const mode = params.get("mode") === "edit" ? "edit" : "create";
  const itemId = params.get("id");

  const user = await requireAuth();
  if (!user) return;

  const message = document.getElementById("formMessage");
  const form = document.getElementById("itemForm");
  const submitBtn = document.getElementById("submitBtn");
  const pageTitle = document.getElementById("pageTitle");
  const pageIntro = document.getElementById("pageIntro");
  const dateLabel = document.getElementById("dateLabel");
  const categorySelect = document.getElementById("categorySelect");
  const imageInput = document.getElementById("imageInput");
  const imagePreview = document.getElementById("imagePreview");

  if (!form || !message || !submitBtn || !categorySelect) return;

  const isEdit = mode === "edit";

  pageTitle.textContent = isEdit
    ? `Edit ${typeLabel(type).toLowerCase()} item`
    : `Report a ${typeLabel(type).toLowerCase()} item`;
  pageIntro.textContent = isEdit
    ? "Update the details below. Leave the image empty to keep the current image."
    : "Add the details below. You can include one image.";
  dateLabel.textContent = type === "found" ? "Date found" : "Date lost";
  submitBtn.textContent = isEdit ? "Save changes" : "Publish item";
  document.title = `${pageTitle.textContent} — Findly`;

  const categories = await loadCategories();
  populateCategorySelect(categorySelect, categories);

  if (!isEdit) {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select a category";
    categorySelect.prepend(placeholder);
    categorySelect.value = "";
  }

  if (isEdit) {
    if (!itemId || !/^[1-9]\d*$/.test(itemId)) {
      showMessage(message, "This edit link is invalid.");
      form.hidden = true;
      return;
    }

    const { ok, data } = await apiRequest(
      `/api/${type}-items/${encodeURIComponent(itemId)}`,
      { ignoreAuthRedirect: true }
    );

    if (!ok) {
      showMessage(message, data.error || "Could not load this item.", "error");
      form.hidden = true;
      return;
    }

    if (data.item.user_id !== user.user_id) {
      showMessage(message, "You can only edit your own item.", "error");
      form.hidden = true;
      return;
    }

    categorySelect.value = String(data.item.category_id || "");
    document.getElementById("titleInput").value = data.item.title || "";
    document.getElementById("descriptionInput").value =
      data.item.description || "";
    document.getElementById("locationInput").value = data.item.location || "";
    document.getElementById("dateInput").value = data.item.event_date
      ? String(data.item.event_date).slice(0, 10)
      : "";

    if (data.item.image_url) {
      const wrap = document.getElementById("currentImageWrap");
      const current = document.getElementById("currentImage");
      if (wrap && current) {
        wrap.hidden = false;
        current.src = data.item.image_url;
      }
    }
  }

  if (imageInput && imagePreview) {
    imageInput.addEventListener("change", () => {
      const file = imageInput.files && imageInput.files[0];

      if (!file) {
        imagePreview.hidden = true;
        imagePreview.removeAttribute("src");
        return;
      }

      imagePreview.src = URL.createObjectURL(file);
      imagePreview.hidden = false;
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage(message);

    const title = document.getElementById("titleInput").value.trim();
    const description = document
      .getElementById("descriptionInput")
      .value.trim();
    const location = document.getElementById("locationInput").value.trim();
    const eventDate = document.getElementById("dateInput").value;
    const categoryId = categorySelect.value;

    if (!categoryId || !title || !description || !location || !eventDate) {
      showMessage(message, "Please complete all required fields.");
      return;
    }

    const formData = new FormData();
    formData.append("category_id", categoryId);
    formData.append("title", title);
    formData.append("description", description);
    formData.append("location", location);
    formData.append("event_date", eventDate);

    if (imageInput && imageInput.files && imageInput.files[0]) {
      formData.append("image", imageInput.files[0]);
    }

    const path = isEdit
      ? `/api/${type}-items/${encodeURIComponent(itemId)}`
      : `/api/${type}-items`;

    setButtonLoading(submitBtn, true, isEdit ? "Saving..." : "Publishing...");

    try {
      const { ok, data } = await apiRequest(path, {
        method: isEdit ? "PUT" : "POST",
        body: formData,
        formData: true,
      });

      if (!ok) {
        showMessage(message, data.error || "Could not save this item.", "error");
        return;
      }

      const savedId =
        data.item && data.item.item_id ? data.item.item_id : itemId;

      window.location.href = `/item-detail.html?type=${type}&id=${encodeURIComponent(savedId)}`;
    } catch (err) {
      showMessage(message, "Network error. Please try again.", "error");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
});
