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
  const PLACEHOLDER_IMG =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 185" width="320" height="185">' +
        '<rect width="320" height="185" fill="#f0f4fa"/>' +
        '<rect x="122" y="42" width="76" height="58" rx="10" fill="#dfe9f8" stroke="#9db5d8" stroke-width="2"/>' +
        '<circle cx="144" cy="61" r="6" fill="#9db5d8"/>' +
        '<path d="M126 92l20-20 14 14 11-11 23 17H126z" fill="#8ba6cf"/>' +
        '<text x="160" y="128" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="700" fill="#4f678a">Bukti Transaksi Privat</text>' +
        '<text x="160" y="147" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" fill="#7c91b0">Klik tombol Lihat untuk membuka</text>' +
      "</svg>"
    );

  const EYE_OPEN_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A11 11 0 0 1 12 5c6.4 0 10 7 10 7a15 15 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1 0 2-.2 2.9-.5"/></svg>';

  const SESSION_EXPIRED_RE = /token|sesi|login|unauthorized/i;

  function safeStorageGet(key) {
    try {
      return sessionStorage.getItem(key) || "";
    } catch {
      return "";
    }
  }

  function safeStorageSet(key, value) {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Abaikan jika browser/WebView membatasi sessionStorage.
    }
  }

  function safeStorageRemove(key) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Abaikan jika browser/WebView membatasi sessionStorage.
    }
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

  // Pasang toggle mata lebih dulu agar tidak terpengaruh proses API/storage.
  if (togglePassword && passwordInput) {
    togglePassword.addEventListener("click", (event) => {
      event.preventDefault();
      setPasswordVisible(passwordInput.type !== "text");
    });
  }

  let token = safeStorageGet(KEY);
  let isLoading = false;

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

  async function loadPhotos() {
    if (isLoading || !photoGrid) return;
    isLoading = true;
    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.textContent = "Memuat...";
    }
    safeShowStatus(adminStatus, "Memuat arsip foto...", "info");
    photoGrid.innerHTML = "";

    try {
      const photos = await apiRequest("adminListPhotos", { token });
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
        const card = document.createElement("article");
        card.className = "admin-photo";

        const img = document.createElement("img");
        img.alt = "Pratinjau bukti transaksi";
        img.src = PLACEHOLDER_IMG;

        const meta = document.createElement("div");
        meta.className = "photo-meta";
        const title = document.createElement("strong");
        title.textContent = photo.sender || photo.name || "Tanpa nama";
        const detail = document.createElement("p");
        detail.textContent =
          dateText(photo.date || photo.createdAt) +
          (photo.message ? " · " + photo.message : "");

        const actions = document.createElement("div");
        actions.className = "photo-actions";

        const view = document.createElement("button");
        view.className = "btn btn-primary";
        view.type = "button";
        view.textContent = "Lihat";
        view.disabled = !id;
        view.addEventListener("click", () => openPhoto(id, view));

        if (id) {
          img.style.cursor = "pointer";
          img.title = "Klik untuk membuka bukti transaksi";
          img.addEventListener("click", () => {
            if (!view.disabled) openPhoto(id, view);
          });
        }

        const del = document.createElement("button");
        del.className = "btn btn-danger";
        del.type = "button";
        del.textContent = "Hapus";
        del.disabled = !id;
        del.addEventListener("click", () => deletePhoto(id, card, del, view));

        actions.append(view, del);
        meta.append(title, detail, actions);
        card.append(img, meta);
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
  }

  async function openPhoto(id, button) {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "Memuat...";
    try {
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
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
      const opened = window.open(blobUrl, "_blank", "noopener");

      if (!opened) {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = `bukti-transaksi.${mimeToExt(mimeType)}`;
        document.body.append(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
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

  async function deletePhoto(id, card, button, viewButton) {
    if (!confirm("Hapus foto ini dari arsip? Tindakan ini tidak dapat dibatalkan.")) return;
    button.disabled = true;
    viewButton.disabled = true;
    button.textContent = "Menghapus...";
    try {
      await apiRequest("adminDeletePhoto", { token, fileId: id });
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
      button.disabled = false;
      viewButton.disabled = false;
      button.textContent = "Hapus";
    }
  }

  function logout(reason = "") {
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
