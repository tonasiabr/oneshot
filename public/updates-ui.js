/**
 * Update notice for the Admin. Informational only: it never deploys, never
 * changes the repository and never stores credentials. The footer version is
 * the entry point; the details live in the shared offcanvas shell.
 */
(function () {
  const OFFICIAL_RELEASE_PREFIX = "/vitorgfaustino/boltlink/releases/tag/";
  const OFFICIAL_UPDATE_DOCS = "https://github.com/vitorgfaustino/boltlink/blob/main/docs/upgrading.md";
  const STATUSES = new Set(["up-to-date", "update-available", "ahead", "unavailable"]);
  const VERSION_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

  function normalizeVersion(value) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return VERSION_RE.test(trimmed) ? trimmed.replace(/^v/, "") : null;
  }

  function isOfficialReleaseUrl(value) {
    if (typeof value !== "string" || !/^https:\/\/github\.com\//.test(value)) return false;
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        url.hostname === "github.com" &&
        !url.port &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        url.pathname.startsWith(OFFICIAL_RELEASE_PREFIX)
      );
    } catch {
      return false;
    }
  }

  function showsIndicator(status) {
    return status === "update-available";
  }

  function stateCopy(status, latestVersion) {
    const latest = normalizeVersion(latestVersion);
    switch (status) {
      case "up-to-date":
        return "Você está na versão estável mais recente.";
      case "update-available":
        return latest ? `Nova versão disponível: v${latest}.` : "Nova versão disponível.";
      case "ahead":
        return "Esta instalação utiliza uma versão candidata ou posterior à última release estável.";
      default:
        return "Não foi possível consultar o GitHub agora. Tente novamente mais tarde.";
    }
  }

  function sanitizeResult(payload) {
    if (!payload || typeof payload !== "object") return null;
    const status = STATUSES.has(payload.status) ? payload.status : null;
    const currentVersion = normalizeVersion(payload.currentVersion);
    if (!status || !currentVersion) return null;
    const latestVersion = payload.latestVersion === null ? null : normalizeVersion(payload.latestVersion);
    if (status === "unavailable") {
      return { status, currentVersion, latestVersion: null, releaseUrl: null };
    }
    if (!latestVersion) return null;
    const releaseUrl = isOfficialReleaseUrl(payload.releaseUrl) ? payload.releaseUrl : null;
    if (!releaseUrl) return null;
    return { status, currentVersion, latestVersion, releaseUrl };
  }

  function mount({ request, getCurrentVersion }) {
    const panelButton = document.getElementById("updates-open");
    const indicator = document.getElementById("updates-indicator");
    const installed = document.getElementById("updates-installed");
    const latest = document.getElementById("updates-latest");
    const status = document.getElementById("updates-status");
    const checkButton = document.getElementById("updates-check");
    const releaseLink = document.getElementById("updates-release");
    const howtoLink = document.getElementById("updates-howto");
    if (!panelButton || !indicator || !installed || !latest || !status || !checkButton || !releaseLink) {
      return null;
    }

    let inFlight = null;
    let hasRendered = false;
    let lastResult = null;

    function currentFromDom() {
      return normalizeVersion(typeof getCurrentVersion === "function" ? getCurrentVersion() : "");
    }

    function setInstalled() {
      const current = currentFromDom();
      installed.textContent = current ? `v${current}` : "—";
      return current;
    }

    function setIndicator(result) {
      const available = Boolean(result && showsIndicator(result.status));
      const current = normalizeVersion(result?.currentVersion) ?? currentFromDom();
      const next = normalizeVersion(result?.latestVersion);
      indicator.hidden = !available;
      panelButton.classList.toggle("has-update", available);
      panelButton.title = available ? "Nova versão disponível" : "Atualizações";
      panelButton.setAttribute(
        "aria-label",
        available && next
          ? `Atualizações — nova versão v${next} disponível (instalada v${current ?? "?"})`
          : `Atualizações — versão instalada v${current ?? "?"}`,
      );
    }

    function hideReleaseLink() {
      releaseLink.hidden = true;
      releaseLink.removeAttribute("href");
    }

    function renderUnavailable(current) {
      installed.textContent = current ? `v${current}` : installed.textContent;
      latest.textContent = "—";
      status.textContent = stateCopy("unavailable", null);
      status.classList.remove("is-update");
      hideReleaseLink();
      lastResult = { status: "unavailable", currentVersion: current ?? undefined, latestVersion: null };
      setIndicator(lastResult);
      hasRendered = true;
    }

    function render(payload) {
      const currentFallback = setInstalled();
      const result = sanitizeResult(payload);
      if (!result) {
        renderUnavailable(currentFallback);
        return;
      }
      installed.textContent = `v${result.currentVersion}`;
      latest.textContent = result.latestVersion ? `v${result.latestVersion}` : "—";
      status.textContent = stateCopy(result.status, result.latestVersion);
      status.classList.toggle("is-update", result.status === "update-available");
      lastResult = result;
      setIndicator(result);
      if (result.releaseUrl) {
        releaseLink.href = result.releaseUrl;
        releaseLink.hidden = false;
      } else {
        hideReleaseLink();
      }
      hasRendered = true;
    }

    function runCheck({ silent = false } = {}) {
      if (inFlight) return inFlight;
      if (!silent) {
        status.textContent = "Consultando a versão mais recente…";
        status.classList.remove("is-update");
        checkButton.disabled = true;
        hideReleaseLink();
      }
      inFlight = request("/api/update-check", { method: "GET" })
        .then((payload) => render(payload))
        .catch(() => renderUnavailable(setInstalled()))
        .finally(() => {
          inFlight = null;
          checkButton.disabled = false;
        });
      return inFlight;
    }

    function open() {
      const current = setInstalled();
      if (inFlight) {
        status.textContent = "Consultando a versão mais recente…";
        return;
      }
      if (!hasRendered) {
        void runCheck();
        return;
      }
      if (!current) installed.textContent = "—";
    }

    howtoLink.href = OFFICIAL_UPDATE_DOCS;
    setInstalled();
    setIndicator(null);
    void runCheck({ silent: true });
    checkButton.addEventListener("click", () => {
      void runCheck();
    });
    return { open, check: () => runCheck(), render, sync: () => setIndicator(lastResult) };
  }

  window.BoltLinkUpdates = {
    OFFICIAL_UPDATE_DOCS,
    isOfficialReleaseUrl,
    normalizeVersion,
    showsIndicator,
    stateCopy,
    sanitizeResult,
    mount,
  };
})();
