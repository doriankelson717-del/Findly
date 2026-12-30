document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("registerForm");
  const message = document.getElementById("registerMessage");
  const button = document.getElementById("registerBtn");

  if (!form || !message || !button) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage(message);

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!name || !email || !password || !confirmPassword) {
      showMessage(message, "All fields are required.");
      return;
    }

    if (password.length < 8) {
      showMessage(message, "Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      showMessage(message, "Passwords do not match.");
      return;
    }

    setButtonLoading(button, true, "Creating account...");

    try {
      const { ok, data } = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password },
        ignoreAuthRedirect: true,
      });

      if (!ok) {
        showMessage(
          message,
          data.error || "Registration failed. Please try again.",
          "error"
        );
        return;
      }

      window.location.href = "/login.html?registered=1";
    } catch (err) {
      showMessage(message, "Network error. Please try again.", "error");
    } finally {
      setButtonLoading(button, false);
    }
  });
});
