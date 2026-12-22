(() => {
  const loginPanel = document.getElementById("loginPanel");
  const dashboard = document.getElementById("dashboard");
  const loginForm = document.getElementById("loginForm");
  const loginStatus = document.getElementById("loginStatus");
  const adminStatus = document.getElementById("adminStatus");
  const photoGrid = document.getElementById("photoGrid");
  const photoCount = document.getElementById("photoCount");
  const passwordInput = document.getElementById("password");
  const loginButton = document.getElementById("loginButton");
  const refreshButton = document.getElementById("refreshButton");
  const logoutButton = document.getElementById("logoutButton");
  const KEY = "payment_private_admin_token";
  let token = sessionStorage.getItem(KEY) || "";

  function setLogged(value) {
    loginPanel.classList.toggle("hidden", value);
    dashboard.classList.toggle("hidden", !value);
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

  async function loadPhotos() {
    showStatus(adminStatus, "Memuat arsip foto...", "info");
    photoGrid.innerHTML = "";
    try {
      const photos = await apiRequest("adminListPhotos", { token });
      if (!Array.isArray(photos)) {
        throw new Error("Format daftar foto dari backend tidak sesuai. Periksa respons adminListPhotos.");
      }
      photoCount.textContent = photos.length + " foto";
      adminStatus.className = "status";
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
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180"><rect width="100%" height="100%" fill="#edf2fa"/></svg>'
        );

        const meta = document.createElement("div");
        meta.className = "photo-meta";
        const title = document.createElement("strong");
        title.textContent = photo.sender || photo.name || "Tanpa nama";
        const detail = document.createElement("p");
        detail.textContent = dateText(photo.date || photo.createdAt) +
          (photo.message ? " · " + photo.message : "");

        const actions = document.createElement("div");
        actions.className = "photo-actions";
        const view = document.createElement("button");
        view.className = "btn btn-primary";
        view.type = "button";
        view.textContent = "Lihat";
        view.disabled = !id;
        view.addEventListener("click", () => openPhoto(id, view));

        const del = document.createElement("button");
        del.className = "btn btn-danger";
        del.type = "button";
        del.textContent = "Hapus";
        del.disabled = !id;
        del.addEventListener("click", () => deletePhoto(id, card, del));

        actions.append(view, del);
        meta.append(title, detail, actions);
        card.append(img, meta);
        photoGrid.append(card);
      }
    } catch (error) {
      showStatus(adminStatus, error.message || "Gagal memuat arsip.", "error");
      if (/token|sesi|login|unauthorized/i.test(error.message || "")) logout();
    }
  }

  async function openPhoto(id, button) {
    button.disabled = true;
    button.textContent = "Memuat...";
    try {
      const data = await apiRequest("adminGetPhoto", { token, fileId: id });
      if (!data?.base64) throw new Error("Data foto dari server tidak lengkap.");
      const binary = atob(data.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: data.mimeType || "image/jpeg" }));
      const opened = window.open(blobUrl, "_blank", "noopener");
      if (!opened) {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = "bukti-transaksi";
        document.body.append(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (error) {
      showStatus(adminStatus, error.message || "Gagal membuka foto.", "error");
    } finally {
      button.disabled = false;
      button.textContent = "Lihat";
    }
  }

  async function deletePhoto(id, card, button) {
    if (!confirm("Hapus foto ini dari arsip? Tindakan ini tidak dapat dibatalkan.")) return;
    button.disabled = true;
    try {
      await apiRequest("adminDeletePhoto", { token, fileId: id });
      card.remove();
      const count = photoGrid.querySelectorAll(".admin-photo").length;
      photoCount.textContent = count + " foto";
      showStatus(adminStatus, "Foto berhasil dihapus.", "success");
      if (count === 0) photoGrid.innerHTML = '<div class="empty-state">Belum ada foto yang dikirim.</div>';
    } catch (error) {
      showStatus(adminStatus, error.message || "Gagal menghapus foto.", "error");
      button.disabled = false;
    }
  }

  function logout() {
    token = "";
    sessionStorage.removeItem(KEY);
    loginForm.reset();
    setLogged(false);
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginButton.disabled = true;
    loginButton.textContent = "Memverifikasi...";
    try {
      const result = await apiRequest("adminLogin", { password: passwordInput.value });
      const newToken = result?.token || result?.data?.token;
      if (typeof newToken !== "string" || !newToken) {
        throw new Error("Login belum mengembalikan token. Periksa format respons adminLogin di Google Apps Script.");
      }
      token = newToken;
      sessionStorage.setItem(KEY, token);
      loginForm.reset();
      setLogged(true);
      await loadPhotos();
    } catch (error) {
      showStatus(loginStatus, error.message || "Login gagal.", "error");
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Masuk ke dashboard →";
    }
  });

  refreshButton.addEventListener("click", loadPhotos);
  logoutButton.addEventListener("click", logout);
  if (token) {
    setLogged(true);
    loadPhotos();
  } else {
    setLogged(false);
  }
})();
