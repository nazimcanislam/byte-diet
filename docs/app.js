(() => {
  const REPO = "nazimcanislam/byte-diet";
  const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;
  const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;

  // 1. Theme toggle (respects system preference by default, persists manual choice)
  const themeBtn = document.getElementById("theme-toggle");
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("bytediet-docs-theme");
  if (savedTheme === "light" || savedTheme === "dark") {
    root.setAttribute("data-theme", savedTheme);
  }

  function currentEffectiveTheme() {
    const attr = root.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = currentEffectiveTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("bytediet-docs-theme", next);
    });
  }

  // 2. Interactive archive savings estimator
  const slider = document.getElementById("archive-slider");
  const sliderSize = document.getElementById("slider-size");
  const estLow = document.getElementById("est-low");
  const estHigh = document.getElementById("est-high");

  function formatGB(gb) {
    if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`;
    return `${Math.round(gb)} GB`;
  }

  function updateEstimator() {
    if (!slider) return;
    const total = Number(slider.value);
    if (sliderSize) sliderSize.textContent = formatGB(total);
    if (estLow) estLow.textContent = `~${formatGB(total * 0.4)} saved`;
    if (estHigh) estHigh.textContent = `~${formatGB(total * 0.65)} saved`;
  }

  if (slider) {
    slider.addEventListener("input", updateEstimator);
    updateEstimator();
  }

  // 3. Setup tabs + copy buttons
  const tabs = document.querySelectorAll(".tab");
  const panels = document.querySelectorAll(".tab-panel");

  function activateTab(tabKey) {
    tabs.forEach((t) => {
      const active = t.dataset.tab === tabKey;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    panels.forEach((p) => {
      p.classList.toggle("active", p.dataset.panel === tabKey);
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => activateTab(tab.dataset.tab));
  });

  document.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = btn.getAttribute("data-copy") || "";
      const original = btn.textContent;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied!";
      } catch {
        btn.textContent = "Failed";
      }
      setTimeout(() => {
        btn.textContent = original;
      }, 1500);
    });
  });

  // 4. Detect visitor OS to highlight the matching card & setup tab
  function detectOS() {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("win")) return "windows";
    if (ua.includes("mac")) return "macos";
    if (ua.includes("linux")) return "linux";
    return "unknown";
  }

  const visitorOS = detectOS();
  if (visitorOS === "windows") activateTab("win");
  else if (visitorOS === "macos") activateTab("mac");
  else if (visitorOS === "linux") activateTab("linux");

  const matchingCard = document.querySelector(`.download-card[data-os="${visitorOS}"]`);
  if (matchingCard) matchingCard.classList.add("recommended");

  const heroBtn = document.getElementById("hero-download-btn");
  const heroLabel = document.getElementById("hero-download-label");
  if (heroLabel) {
    if (visitorOS === "windows") heroLabel.textContent = "Download for Windows";
    else if (visitorOS === "macos") heroLabel.textContent = "Download for macOS";
    else if (visitorOS === "linux") heroLabel.textContent = "Download for Linux";
  }

  // 5. Fetch latest GitHub Release assets dynamically (graceful fallback if none published yet)
  function makeLink(label, href, primary) {
    const a = document.createElement("a");
    a.href = href;
    a.className = `btn ${primary ? "btn-primary" : "btn-secondary"}`;
    a.textContent = label;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }

  function populateContainer(id, links) {
    const el = document.getElementById(id);
    if (!el || links.length === 0) return;
    el.innerHTML = "";
    links.forEach((item, idx) => {
      el.appendChild(makeLink(item.label, item.url, idx === 0));
    });
  }

  fetch(API_URL)
    .then((res) => (res.ok ? res.json() : null))
    .then((release) => {
      if (!release || !Array.isArray(release.assets)) return;

      const version = release.tag_name || "latest";
      const headerVersion = document.getElementById("header-version");
      if (headerVersion) headerVersion.textContent = version;

      const statusEl = document.getElementById("release-status");
      if (statusEl) {
        statusEl.textContent = `Latest release: ${version} — direct downloads from GitHub Releases.`;
      }

      const assets = release.assets;
      const findAsset = (pred) => assets.find((a) => pred(a.name.toLowerCase()));

      // Windows
      const winLinks = [];
      const winExe = findAsset((n) => n.endsWith(".exe"));
      const winMsi = findAsset((n) => n.endsWith(".msi"));
      if (winExe) winLinks.push({ label: `Windows Installer (.exe)`, url: winExe.browser_download_url });
      if (winMsi) winLinks.push({ label: `Windows MSI (.msi)`, url: winMsi.browser_download_url });
      populateContainer("dl-windows", winLinks);

      // macOS
      const macLinks = [];
      const macArm = findAsset((n) => n.endsWith(".dmg") && (n.includes("aarch64") || n.includes("arm64")));
      const macIntel = findAsset((n) => n.endsWith(".dmg") && (n.includes("x64") || n.includes("x86_64")));
      const macAny = findAsset((n) => n.endsWith(".dmg"));
      if (macArm) macLinks.push({ label: "macOS Apple Silicon (.dmg)", url: macArm.browser_download_url });
      if (macIntel) macLinks.push({ label: "macOS Intel (.dmg)", url: macIntel.browser_download_url });
      if (!macArm && !macIntel && macAny) {
        macLinks.push({ label: "macOS (.dmg)", url: macAny.browser_download_url });
      }
      populateContainer("dl-macos", macLinks);

      // Linux
      const linuxLinks = [];
      const linAppImage = findAsset((n) => n.endsWith(".appimage"));
      const linDeb = findAsset((n) => n.endsWith(".deb"));
      const linRpm = findAsset((n) => n.endsWith(".rpm"));
      if (linAppImage) linuxLinks.push({ label: "Linux AppImage", url: linAppImage.browser_download_url });
      if (linDeb) linuxLinks.push({ label: "Debian / Ubuntu (.deb)", url: linDeb.browser_download_url });
      if (linRpm) linuxLinks.push({ label: "Fedora / RHEL (.rpm)", url: linRpm.browser_download_url });
      populateContainer("dl-linux", linuxLinks);

      // Point hero button directly to best asset for visitor OS if available
      if (heroBtn) {
        if (visitorOS === "windows" && winLinks[0]) heroBtn.href = winLinks[0].url;
        else if (visitorOS === "macos" && macLinks[0]) heroBtn.href = macLinks[0].url;
        else if (visitorOS === "linux" && linuxLinks[0]) heroBtn.href = linuxLinks[0].url;
        else heroBtn.href = RELEASES_URL;
      }
    })
    .catch(() => {
      // Silent fallback to GitHub Releases page
    });
})();
