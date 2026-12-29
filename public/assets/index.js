document.addEventListener("DOMContentLoaded", async () => {
  const message = document.getElementById("homeMessage");
  const lostContainer = document.getElementById("recentLost");
  const foundContainer = document.getElementById("recentFound");

  if (!lostContainer || !foundContainer) return;

  const revealObserver = window.IntersectionObserver
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      )
    : null;

  function observeReveals(scope = document) {
    scope.querySelectorAll(".reveal:not(.is-visible)").forEach((element) => {
      if (revealObserver) {
        revealObserver.observe(element);
      } else {
        element.classList.add("is-visible");
      }
    });
  }

  document
    .querySelectorAll(".hero, .section-block")
    .forEach((element) => element.classList.add("reveal"));
  observeReveals();

  try {
    const [lostResult, foundResult] = await Promise.all([
      apiRequest("/api/lost-items", { ignoreAuthRedirect: true }),
      apiRequest("/api/found-items", { ignoreAuthRedirect: true }),
    ]);

    if (!lostResult.ok || !foundResult.ok) {
      throw new Error("Could not load recent items.");
    }

    const liveCount = document.getElementById("heroLiveCount");
    const activeCount = document.getElementById("heroActiveCount");
    if (liveCount && activeCount) {
      activeCount.textContent =
        (lostResult.data.items || []).length +
        (foundResult.data.items || []).length;
      liveCount.hidden = false;
    }

    renderItemCards(
      lostContainer,
      (lostResult.data.items || []).slice(0, 3),
      "lost",
      "No lost items have been reported yet."
    );
    renderItemCards(
      foundContainer,
      (foundResult.data.items || []).slice(0, 3),
      "found",
      "No found items have been reported yet."
    );

    [lostContainer, foundContainer].forEach((container) => {
      container
        .querySelectorAll(".card, .panel")
        .forEach((element) => element.classList.add("reveal"));
    });
    observeReveals();
  } catch (err) {
    const liveCount = document.getElementById("heroLiveCount");
    if (liveCount) liveCount.hidden = true;

    showMessage(
      message,
      "Could not load recent items. Please try again later.",
      "error"
    );
    lostContainer.innerHTML =
      '<section class="panel"><p>Recent lost items are unavailable right now.</p></section>';
    foundContainer.innerHTML =
      '<section class="panel"><p>Recent found items are unavailable right now.</p></section>';

    [lostContainer, foundContainer].forEach((container) => {
      container
        .querySelectorAll(".panel")
        .forEach((element) => element.classList.add("reveal"));
    });
    observeReveals();
  }
});
