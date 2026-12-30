document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loginForm");
  const message = document.getElementById("loginMessage");
  const button = document.getElementById("loginBtn");
  const params = new URLSearchParams(window.location.search);

  if (!form || !message || !button) return;

  if (params.get("registered") === "1") {
    showMessage(message, "Account created. Please log in.", "success");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage(message);

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
      showMessage(message, "Email and password are required.");
      return;
    }

    setButtonLoading(button, true, "Logging in...");

    try {
      const { ok, data } = await apiRequest("/api/auth/login", {
        method: "POST",
        body: { email, password },
        ignoreAuthRedirect: true,
      });

      if (!ok) {
        showMessage(
          message,
          data.error || "Login failed. Please try again.",
          "error"
        );
        return;
      }

      saveSession(data.token, data.user);
      updateNav();

      const redirect = params.get("redirect");

      if (redirect && redirect.startsWith("/") && !redirect.startsWith("//")) {
        if (redirect.includes("admin.html") && data.user.role !== "admin") {
          window.location.href = "/index.html";
        } else {
          window.location.href = redirect;
        }
        return;
      }

      window.location.href = "/index.html";
    } catch (err) {
      showMessage(message, "Network error. Please try again.", "error");
    } finally {
      setButtonLoading(button, false);
    }
  });
});
