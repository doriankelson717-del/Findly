const TOKEN_KEY = "findly_token";
const USER_KEY = "findly_user";

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch (err) {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function currentPathWithQuery() {
  return window.location.pathname + window.location.search;
}

function redirectToLogin() {
  window.location.href =
    "/login.html?redirect=" + encodeURIComponent(currentPathWithQuery());
}

async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = Object.assign({}, options.headers || {});

  if (token) {
    headers.Authorization = "Bearer " + token;
  }

  let body = options.body;

  if (body && !options.formData && typeof body === "object") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  const response = await fetch(path, {
    method: options.method || "GET",
    headers,
    body,
  });

  let data = {};
  try {
    data = await response.json();
  } catch (err) {
    data = {};
  }

  if (response.status === 401 && token && !options.ignoreAuthRedirect) {
    clearSession();
    if (
      window.location.pathname !== "/login.html" &&
      window.location.pathname !== "/register.html"
    ) {
      redirectToLogin();
    }
  }

  return { ok: response.ok, status: response.status, data };
}

function updateNav() {
  const user = getUser();
  const guestLinks = document.getElementById("guestLinks");
  const memberLinks = document.getElementById("memberLinks");
  const sessionLinks = document.getElementById("sessionLinks");
  const adminLink = document.getElementById("adminLink");
  const greeting = document.getElementById("userGreeting");

  if (guestLinks) guestLinks.hidden = Boolean(user);
  if (memberLinks) memberLinks.hidden = !user;
  if (sessionLinks) sessionLinks.hidden = !user;
  if (adminLink) adminLink.hidden = !(user && user.role === "admin");
  if (greeting) greeting.textContent = user ? "Hi, " + user.name : "";

  document.querySelectorAll(".main-nav a").forEach((link) => {
    const isActive = new URL(link.href).pathname === window.location.pathname;
    link.classList.toggle("active", isActive);

    if (isActive) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

async function refreshUser() {
  if (!getToken()) {
    updateNav();
    return null;
  }

  const { ok, data } = await apiRequest("/api/auth/me", {
    ignoreAuthRedirect: true,
  });

  if (ok && data.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    updateNav();
    return data.user;
  }

  clearSession();
  updateNav();
  return null;
}

async function requireAuth() {
  if (!getToken()) {
    redirectToLogin();
    return null;
  }

  const user = await refreshUser();
  if (!user) {
    redirectToLogin();
    return null;
  }

  return user;
}

async function requireAdminPage() {
  const user = await requireAuth();
  if (!user) return null;

  if (user.role !== "admin") {
    const denied = document.getElementById("accessDenied");
    const content = document.getElementById("adminContent");
    if (denied) denied.hidden = false;
    if (content) content.hidden = true;
    return null;
  }

  return user;
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(value) {
  if (!value) return "Not provided";

  const text = String(value);

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "Not reviewed";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function showMessage(element, message, type) {
  if (!element) return;
  element.textContent = message || "";
  element.className = "notice show notice-" + (type || "error");
  element.hidden = false;
}

function hideMessage(element) {
  if (!element) return;
  element.textContent = "";
  element.className = "notice";
  element.hidden = true;
}

function setButtonLoading(button, loading, loadingText) {
  if (!button) return;

  if (loading) {
    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent;
    }
    button.disabled = true;
    button.textContent = loadingText || "Loading...";
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || button.textContent;
    delete button.dataset.originalText;
  }
}

const FALLBACK_CATEGORIES = [
  { category_id: 1, name: "Electronics" },
  { category_id: 2, name: "Clothing" },
  { category_id: 3, name: "Documents" },
  { category_id: 4, name: "Books & Stationery" },
  { category_id: 5, name: "Accessories" },
  { category_id: 6, name: "Sports" },
  { category_id: 7, name: "Other" },
];

async function loadCategories() {
  const { ok, data } = await apiRequest("/api/categories", {
    ignoreAuthRedirect: true,
  });

  if (ok && Array.isArray(data.categories) && data.categories.length) {
    return data.categories;
  }

  return FALLBACK_CATEGORIES;
}

function populateCategorySelect(select, categories, options = {}) {
  if (!select) return;

  const currentValue = select.value;
  select.innerHTML = "";

  if (options.includeAll) {
    const allOption = document.createElement("option");
    allOption.value = "";
    allOption.textContent = "All categories";
    select.appendChild(allOption);
  }

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.category_id;
    option.textContent = category.name;
    select.appendChild(option);
  });

  const selected = options.selected || currentValue;
  if (selected) select.value = String(selected);
}

function typeLabel(type) {
  return type === "found" ? "Found" : "Lost";
}

function reporterName(item) {
  return item.reporter_name || item.finder_name || "Unknown user";
}

function itemImageHtml(item, className) {
  if (item.image_url) {
    return (
      '<img class="' +
      escapeHtml(className || "card-image") +
      '" src="' +
      escapeHtml(item.image_url) +
      '" alt="' +
      escapeHtml(item.title || "Item image") +
      '">'
    );
  }

  return (
    '<div class="' +
    escapeHtml(className || "card-image image-placeholder") +
    '">No image</div>'
  );
}

function itemCard(item, type) {
  const detailUrl =
    "item-detail.html?type=" +
    encodeURIComponent(type) +
    "&id=" +
    encodeURIComponent(item.item_id);

  return `
    <article class="card">
      ${itemImageHtml(item, "card-image")}
      <div class="card-body">
        <h3><a href="${detailUrl}">${escapeHtml(item.title)}</a></h3>
        ${item.location ? `<p class="meta">${escapeHtml(item.location)}</p>` : ""}
        <p><a href="${detailUrl}">View details</a></p>
      </div>
    </article>`;
}

function renderItemCards(container, items, type, emptyMessage) {
  if (!container) return;

  if (!items || !items.length) {
    container.innerHTML =
      '<section class="panel"><p>' +
      escapeHtml(emptyMessage || "No items found.") +
      "</p></section>";
    return;
  }

  container.innerHTML = items.map((item) => itemCard(item, type)).join("");
}

function handleLogoutClick() {
  clearSession();
  updateNav();
  window.location.href = "/index.html";
}

function setupPasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const input = document.getElementById(button.dataset.passwordToggle);
    if (!input) return;

    button.addEventListener("click", () => {
      const isShowing = input.type === "text";
      input.type = isShowing ? "password" : "text";
      button.textContent = isShowing ? "Show" : "Hide";
      button.setAttribute("aria-pressed", String(!isShowing));
      const fieldName =
        input.id === "confirmPassword" ? "confirm password" : "password";
      button.setAttribute(
        "aria-label",
        `${isShowing ? "Show" : "Hide"} ${fieldName}`
      );
      input.focus();
    });
  });
}

function setupPageTransitions() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  document.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const link = event.target.closest("a[href]");
    if (!link) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;

    const url = new URL(link.href, window.location.href);

    if (url.origin !== window.location.origin) return;
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (
      url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      url.hash
    ) {
      return;
    }

    event.preventDefault();
    document.body.classList.add("page-transitioning");

    window.setTimeout(() => {
      window.location.href = url.href;
    }, 190);
  });

  window.addEventListener("pageshow", () => {
    document.body.classList.remove("page-transitioning");
  });
}

function setupModalScrollLock() {
  function updateScrollLock() {
    const openModal = document.querySelector(".modal-overlay:not([hidden])");
    document.body.style.overflow = openModal ? "hidden" : "";
  }

  const observer = new MutationObserver(updateScrollLock);
  document.querySelectorAll(".modal-overlay").forEach((modal) => {
    observer.observe(modal, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  });

  updateScrollLock();
}

document.addEventListener("DOMContentLoaded", () => {
  setupPasswordToggles();
  setupPageTransitions();
  setupModalScrollLock();
  updateNav();

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", handleLogoutClick);
  }

  refreshUser();
});
