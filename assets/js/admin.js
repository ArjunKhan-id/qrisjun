(() => {
  const loginPanel = document.getElementById("loginPanel");
  const dashboard = document.getElementById("dashboard");
  const loginForm = document.getElementById("loginForm");
  const loginStatus = document.getElementById("loginStatus");
  const adminStatus = document.getElementById("adminStatus");
  const photoGrid = document.getElementById("photoGrid");
  const photoCount = document.getElementById("photoCount");
  const passwordInput = document.getElementById("password");
  const togglePassword = document.getElementById("togglePassword");
  const loginButton = document.getElementById("loginButton");
  const refreshButton = document.getElementById("refreshButton");
  const logoutButton = document.getElementById("logoutButton");

  const KEY = "payment_private_admin_token";
  const THUMB_CONCURRENCY = 2;
  const SESSION_EXPIRED_RE = /token|sesi|login|unauthorized/i;

  const LOADING_IMG =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240">' +
        '<rect width="320" height="240" fill="#eef3fa"/>' +
        '<rect x="118" y="64" width="84" height="62" rx="10" fill="#dde7f6" stroke="#a6bddc" stroke-width="2"/>' +
        '<circle cx="142" cy="84" r="6" fill="#a6bddc"/>' +
        '<path d="M123 118l22-22 15 15 12-12 25 19H123z" fill="#92add3"/>' +
        '<text x="160" y="156" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="700" fill="#526a8f">Memuat thumbnail...</text>' +
      "</svg>"
    );

  const ERROR_IMG =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240">' +
        '<rect width="320" height="240" fill="#f8fafc"/>' +
        '<rect x="118" y="64" width="84" height="62" rx="10" fill="#fee2e2" stroke="#fca5a5" stroke-width="2"/>' +
        '<path d="M148 83l24 24M172 83l-24 24" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>' +
        '<text x="160" y="154" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="700" fill="#991b1b">Pratinjau gagal dimuat</text>' +
        '<text x="160" y="173" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" fill="#64748b">Klik Lihat untuk coba lagi</text>' +
      "</svg>"
    );

  const EYE_OPEN_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A11 11 0 0 1 12 5c6.4 0 10 7 10 7a15 15 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1 0 2-.2 2.9-.5"/></svg>';

  const photoCache = new Map();
  const inflightMap = new Map();
  let loadGeneration = 0;
  let isLoading = false;

  // Modal viewer state
  let modalEl = null;
  let modalImg = null;
  let modalTitle = null;
  let modalMeta = null;
  let modalOpenLink = null;
  let modalDownloadBtn = null;
  let currentModalEntry = null;

  function safeStorageGet(key) {
    try { return sessionStorage.getItem(key) || ""; } catch { return ""; }
  }
  function safeStorageSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch {}
  }
  function safeStorageRemove(key) {
    try { sessionStorage.removeItem(key); } catch {}
  }

  function safeShowStatus(el, message, type = "info") {
    if (typeof showStatus === "function") {
      showStatus(el, message, type);
      return;
    }
    if (!el) return;
    el.textContent = message;
    el.className = `status show ${type}`;
  }

  function safeClearStatus(el) {
    if (typeof clearStatus === "function") {
      clearStatus(el);
      return;
    }
    if (!el) return;
    el.textContent = "";
    el.className = "status";
  }

  function setPasswordVisible(visible) {
    if (!passwordInput) return;
    passwordInput.type = visible ? "text" : "password";
    if (!togglePassword) return;
    togglePassword.setAttribute("aria-pressed", String(visible));
    togglePassword.setAttribute("aria-label", visible ? "Sembunyikan kata sandi" : "Lihat kata sandi");
    togglePassword.innerHTML = visible ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
  }

  if (togglePassword && passwordInput) {
    togglePassword.addEventListener("click", (event) => {
      event.preventDefault();
      setPasswordVisible(passwordInput.type !== "text");
    });
  }

  let token = safeStorageGet(KEY);

  function setLogged(value) {
    if (loginPanel) loginPanel.classList.toggle("hidden", value);
    if (dashboard) dashboard.classList.toggle("hidden", !value);
  }

  function dateText(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Tanggal tidak tersedia"
      : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  function getFileId(photo) {
    return photo?.id || photo?.fileId || photo?.file_id || photo?.idFile || "";
  }

  function mimeToExt(mime) {
    const map = {
      "image/png": "png",
      "image/webp": "webp",
      "image/jpeg": "jpg",
      "image/jpg": "jpg"
    };
    return map[String(mime || "").toLowerCase()] || "jpg";
  }

  function buildFileName(senderName, mimeType) {
    const slug = String(senderName || "bukti-transaksi")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "bukti-transaksi";
    return `bukti-${slug}.${mimeToExt(mimeType)}`;
  }

  function isSafeImgSrc(url) {
    if (typeof url !== "string") return false;
    const trimmed = url.trim();
    return /^(https?:\/\/|data:image\/)/i.test(trimmed);
  }

  function getDirectThumbSrc(photo) {
    const candidates = [photo?.thumbnail, photo?.thumbnailUrl, photo?.preview, photo?.url];
    for (const c of candidates) {
      if (isSafeImgSrc(c)) return c.trim();
    }
    if (typeof photo?.base64 === "string" && photo.base64.trim()) {
      const mime = photo?.mimeType || "image/jpeg";
      const clean = photo.base64.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
      if (clean) return `data:${mime};base64,${clean}`;
    }
    return "";
  }

  function revokeCacheEntry(id) {
    const entry = photoCache.get(id);
    if (entry?.revocable && entry.url) {
      URL.revokeObjectURL(entry.url);
    }
    photoCache.delete(id);
  }

  function clearPhotoCache() {
    for (const id of Array.from(photoCache.keys())) {
      revokeCacheEntry(id);
    }
    inflightMap.clear();
  }

  function ensureModal() {
    if (modalEl) return;
    modalEl = document.createElement("div");
    modalEl.className = "photo-modal hidden";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-labelledby", "photoModalTitle");

    modalEl.innerHTML =
      '<div class="photo-modal-dialog">' +
        '<div class="photo-modal-head">' +
          '<div><strong id="photoModalTitle">Bukti transaksi</strong><span id="photoModalMeta"></span></div>' +
          '<button class="photo-modal-close" type="button" aria-label="Tutup pratinjau">×</button>' +
        '</div>' +
        '<div class="photo-modal-body"><img id="photoModalImg" alt="Pratinjau penuh bukti transaksi"></div>' +
        '<div class="photo-modal-foot">' +
          '<a class="btn btn-soft" id="photoModalOpen" target="_blank" rel="noopener">Buka tab baru</a>' +
          '<button class="btn btn-primary" id="photoModalDownload" type="button">Download</button>' +
          '<button class="btn btn-danger" id="photoModalCloseBtn" type="button">Tutup</button>' +
        '</div>' +
      '</div>';

    document.body.append(modalEl);
    modalImg = modalEl.querySelector("#photoModalImg");
    modalTitle = modalEl.querySelector("#photoModalTitle");
    modalMeta = modalEl.querySelector("#photoModalMeta");
    modalOpenLink = modalEl.querySelector("#photoModalOpen");
    modalDownloadBtn = modalEl.querySelector("#photoModalDownload");

    const closeBtn = modalEl.querySelector(".photo-modal-close");
    const closeFootBtn = modalEl.querySelector("#photoModalCloseBtn");
    closeBtn.addEventListener("click", closeModal);
    closeFootBtn.addEventListener("click", closeModal);
    modalEl.addEventListener("click", (event) => {
      if (event.target === modalEl) closeModal();
    });
    modalDownloadBtn.addEventListener("click", () => {
      if (currentModalEntry) {
        downloadPhoto(currentModalEntry.id, currentModalEntry.sender, modalDownloadBtn);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && modalEl && !modalEl.classList.contains("hidden")) {
        closeModal();
      }
    });
  }

  function closeModal() {
    currentModalEntry = null;
    if (!modalEl) return;
    modalEl.classList.add("hidden");
    if (modalImg) modalImg.removeAttribute("src");
  }

  async function fetchPhotoData(id, expectedGen = loadGeneration) {
    if (photoCache.has(id)) return photoCache.get(id);
    if (inflightMap.has(id)) return inflightMap.get(id);

    const request = (async () => {
      const data = await apiRequest("adminGetPhoto", { token, fileId: id });
      if (!data?.base64) throw new Error("Data foto dari server tidak lengkap.");

      const cleanBase64 = String(data.base64)
        .replace(/^data:[^;]+;base64,/i, "")
        .replace(/\s+/g, "");
      let binary;
      try {
        binary = atob(cleanBase64);
      } catch {
        throw new Error("Data gambar dari server tidak valid.");
      }

      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const mimeType = data.mimeType || "image/jpeg";
      const blob = new Blob([bytes], { type: mimeType });
      const url = URL.createObjectURL(blob);

      if (expectedGen !== loadGeneration) {
        URL.revokeObjectURL(url);
        return null;
      }

      const entry = { url, mimeType, revocable: true };
      photoCache.set(id, entry);
      return entry;
    })();

    inflightMap.set(id, request);
    try {
      return await request;
    } finally {
      inflightMap.delete(id);
    }
  }

  async function preloadThumbnails(queue, gen) {
    let aborted = false;

    async function worker() {
      while (!aborted && queue.length > 0 && gen === loadGeneration) {
        const item = queue.shift();
        if (!item) break;
        try {
          const data = await fetchPhotoData(item.id, gen);
          if (!data || gen !== loadGeneration) return;
          item.img.src = data.url;
        } catch (error) {
          if (gen !== loadGeneration) return;
          const msg = error?.message || "";
          if (SESSION_EXPIRED_RE.test(msg)) {
            aborted = true;
            logout("Sesi berakhir atau tidak valid. Silakan masuk kembali.");
            return;
          }
          item.img.src = ERROR_IMG;
        }
      }
    }

    const workers = [];
    const count = Math.min(THUMB_CONCURRENCY, queue.length);
    for (let i = 0; i < count; i++) workers.push(worker());
    await Promise.all(workers);
  }

  async function openPhotoModal(id, sender, detail, button, thumbImg) {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "Memuat...";
    try {
      const data = await fetchPhotoData(id);
      if (!data) return;
      if (thumbImg && thumbImg.src !== data.url) thumbImg.src = data.url;

      ensureModal();
      currentModalEntry = { id, sender };
      modalTitle.textContent = sender || "Bukti transaksi";
      modalMeta.textContent = detail || "";
      modalImg.src = data.url;
      modalOpenLink.href = data.url;
      modalEl.classList.remove("hidden");
    } catch (error) {
      const msg = error?.message || "Gagal membuka foto.";
      if (SESSION_EXPIRED_RE.test(msg)) {
        logout("Sesi berakhir atau tidak valid. Silakan masuk kembali.");
        return;
      }
      safeShowStatus(adminStatus, msg, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Lihat";
    }
  }

  async function downloadPhoto(id, sender, button) {
    if (button.disabled) return;
    const prevText = button.textContent;
    button.disabled = true;
    button.textContent = "Menyiapkan...";
    try {
      const data = await fetchPhotoData(id);
      if (!data) return;
      const link = document.createElement("a");
      link.href = data.url;
      link.download = buildFileName(sender, data.mimeType);
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      const msg = error?.message || "Gagal mengunduh foto.";
      if (SESSION_EXPIRED_RE.test(msg)) {
        logout("Sesi berakhir atau tidak valid. Silakan masuk kembali.");
        return;
      }
      safeShowStatus(adminStatus, msg, "error");
    } finally {
      button.disabled = false;
      button.textContent = prevText;
    }
  }

  async function deletePhoto(id, card, delBtn, viewBtn, dlBtn) {
    if (!confirm("Hapus foto ini dari arsip? Tindakan ini tidak dapat dibatalkan.")) return;
    delBtn.disabled = true;
    viewBtn.disabled = true;
    dlBtn.disabled = true;
    delBtn.textContent = "Menghapus...";
    try {
      await apiRequest("adminDeletePhoto", { token, fileId: id });
      if (currentModalEntry?.id === id) closeModal();
      revokeCacheEntry(id);
      card.remove();
      const count = photoGrid.querySelectorAll(".admin-photo").length;
      if (photoCount) photoCount.textContent = count + " foto";
      safeShowStatus(adminStatus, "Foto berhasil dihapus.", "success");
      if (count === 0) {
        photoGrid.innerHTML = '<div class="empty-state">Belum ada foto yang dikirim.</div>';
      }
    } catch (error) {
      const msg = error?.message || "Gagal menghapus foto.";
      if (SESSION_EXPIRED_RE.test(msg)) {
        logout("Sesi berakhir atau tidak valid. Silakan masuk kembali.");
        return;
      }
      safeShowStatus(adminStatus, msg, "error");
      delBtn.disabled = false;
      viewBtn.disabled = false;
      dlBtn.disabled = false;
      delBtn.textContent = "Hapus";
    }
  }

  async function loadPhotos() {
    if (isLoading || !photoGrid) return;
    isLoading = true;
    const gen = ++loadGeneration;
    closeModal();
    clearPhotoCache();

    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.textContent = "Memuat...";
    }
    safeShowStatus(adminStatus, "Memuat arsip foto...", "info");
    photoGrid.innerHTML = "";

    let thumbQueue = [];
    try {
      const photos = await apiRequest("adminListPhotos", { token });
      if (gen !== loadGeneration) return;
      if (!Array.isArray(photos)) {
        throw new Error("Format daftar foto dari backend tidak sesuai. Periksa respons adminListPhotos.");
      }

      if (photoCount) photoCount.textContent = photos.length + " foto";
      safeClearStatus(adminStatus);

      if (photos.length === 0) {
        photoGrid.innerHTML = '<div class="empty-state">Belum ada foto yang dikirim.</div>';
        return;
      }

      for (const photo of photos) {
        const id = getFileId(photo);
        const sender = photo.sender || photo.name || "Tanpa nama";
        const detail =
          dateText(photo.date || photo.createdAt) +
          (photo.message ? " · " + photo.message : "");

        const card = document.createElement("article");
        card.className = "admin-photo";

        const thumbWrap = document.createElement("div");
        thumbWrap.className = "photo-thumb-wrap";

        const img = document.createElement("img");
        img.alt = `Bukti transaksi dari ${sender}`;
        img.loading = "lazy";
        const directSrc = getDirectThumbSrc(photo);
        img.src = directSrc || LOADING_IMG;
        if (directSrc && id) {
          img.addEventListener("error", () => {
            img.src = LOADING_IMG;
            preloadThumbnails([{ id, img }], gen);
          }, { once: true });
        }
        thumbWrap.append(img);

        const meta = document.createElement("div");
        meta.className = "photo-meta";

        const title = document.createElement("strong");
        title.textContent = sender;

        const detailEl = document.createElement("p");
        detailEl.textContent = detail;

        const actions = document.createElement("div");
        actions.className = "photo-actions";

        const viewBtn = document.createElement("button");
        viewBtn.className = "btn btn-primary";
        viewBtn.type = "button";
        viewBtn.textContent = "Lihat";
        viewBtn.disabled = !id;
        viewBtn.addEventListener("click", () => openPhotoModal(id, sender, detail, viewBtn, img));

        const dlBtn = document.createElement("button");
        dlBtn.className = "btn btn-soft";
        dlBtn.type = "button";
        dlBtn.textContent = "Download";
        dlBtn.disabled = !id;
        dlBtn.addEventListener("click", () => downloadPhoto(id, sender, dlBtn));

        const delBtn = document.createElement("button");
        delBtn.className = "btn btn-danger";
        delBtn.type = "button";
        delBtn.textContent = "Hapus";
        delBtn.disabled = !id;
        delBtn.addEventListener("click", () => deletePhoto(id, card, delBtn, viewBtn, dlBtn));

        if (id) {
          img.title = "Klik untuk melihat foto penuh";
          img.addEventListener("click", () => {
            if (!viewBtn.disabled) openPhotoModal(id, sender, detail, viewBtn, img);
          });
          if (!directSrc) {
            thumbQueue.push({ id, img });
          }
        } else {
          img.src = ERROR_IMG;
        }

        actions.append(viewBtn, dlBtn, delBtn);
        meta.append(title, detailEl, actions);
        card.append(thumbWrap, meta);
        photoGrid.append(card);
      }
    } catch (error) {
      const msg = error?.message || "Gagal memuat arsip.";
      if (SESSION_EXPIRED_RE.test(msg)) {
        logout("Sesi berakhir atau tidak valid. Silakan masuk kembali.");
        return;
      }
      safeShowStatus(adminStatus, msg, "error");
    } finally {
      isLoading = false;
      if (refreshButton) {
        refreshButton.disabled = false;
        refreshButton.textContent = "↻ Muat ulang";
      }
    }

    // Muat thumbnail otomatis di latar belakang tanpa menahan tombol Muat ulang
    if (thumbQueue.length > 0 && gen === loadGeneration) {
      preloadThumbnails(thumbQueue, gen);
    }
  }

  function logout(reason = "") {
    loadGeneration += 1;
    closeModal();
    clearPhotoCache();
    token = "";
    safeStorageRemove(KEY);
    if (loginForm) loginForm.reset();
    setPasswordVisible(false);
    if (photoGrid) photoGrid.innerHTML = "";
    if (photoCount) photoCount.textContent = "0 foto";
    safeClearStatus(adminStatus);
    setLogged(false);
    if (reason) safeShowStatus(loginStatus, reason, "error");
    else safeClearStatus(loginStatus);
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      safeClearStatus(loginStatus);
      if (loginButton) {
        loginButton.disabled = true;
        loginButton.textContent = "Memverifikasi...";
      }
      try {
        const result = await apiRequest("adminLogin", {
          password: passwordInput ? passwordInput.value : ""
        });
        const newToken = result?.token || result?.data?.token;
        if (typeof newToken !== "string" || !newToken) {
          throw new Error(
            "Login belum mengembalikan token. Periksa format respons adminLogin di Google Apps Script."
          );
        }
        token = newToken;
        safeStorageSet(KEY, token);
        loginForm.reset();
        setPasswordVisible(false);
        safeClearStatus(loginStatus);
        setLogged(true);
        await loadPhotos();
      } catch (error) {
        safeShowStatus(loginStatus, error?.message || "Login gagal.", "error");
      } finally {
        if (loginButton) {
          loginButton.disabled = false;
          loginButton.textContent = "Masuk ke dashboard →";
        }
      }
    });
  }

  if (refreshButton) refreshButton.addEventListener("click", loadPhotos);
  if (logoutButton) logoutButton.addEventListener("click", () => logout());

  if (token) {
    setLogged(true);
    loadPhotos();
  } else {
    setLogged(false);
  }
})();
