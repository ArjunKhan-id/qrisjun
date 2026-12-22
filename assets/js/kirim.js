(() => {
  const form = document.getElementById("uploadForm");
  const nameInput = document.getElementById("name");
  const photoInput = document.getElementById("photo");
  const messageInput = document.getElementById("message");
  const picker = document.getElementById("photoPicker");
  const pickerEmpty = document.getElementById("photoPickerEmpty");
  const selectedPreview = document.getElementById("selectedPreview");
  const preview = document.getElementById("preview");
  const fileName = document.getElementById("fileName");
  const fileSize = document.getElementById("fileSize");
  const changePhotoButton = document.getElementById("changePhotoButton");
  const sendButton = document.getElementById("sendButton");
  const status = document.getElementById("status");
  const MAX_SIZE = 5 * 1024 * 1024;
  let previewUrl = "";
  let previewToken = 0;

  if (!form || !photoInput || !sendButton || !status) return;
  form.noValidate = true;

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

  function formatSize(bytes) {
    return bytes < 1024 * 1024
      ? (bytes / 1024).toFixed(0) + " KB"
      : (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function resolveMimeType(file) {
    const rawType = String(file.type || "").toLowerCase();
    if (rawType === "image/jpg") return "image/jpeg";
    if (["image/jpeg", "image/png", "image/webp"].includes(rawType)) return rawType;
    if (!rawType) {
      const ext = String(file.name || "").split(".").pop().toLowerCase();
      if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
      if (ext === "png") return "image/png";
      if (ext === "webp") return "image/webp";
    }
    return "";
  }

  function resetPreview() {
    previewToken += 1;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = "";
    }
    if (preview) {
      preview.onerror = null;
      preview.removeAttribute("src");
    }
    if (selectedPreview) selectedPreview.classList.add("hidden");
    if (pickerEmpty) pickerEmpty.classList.remove("hidden");
    if (picker) picker.classList.remove("has-file");
    if (fileName) fileName.textContent = "";
    if (fileSize) fileSize.textContent = "";
  }

  function showPreviewUi(file) {
    if (fileName) fileName.textContent = file.name || "foto-bukti";
    if (fileSize) fileSize.textContent = formatSize(file.size);
    if (pickerEmpty) pickerEmpty.classList.add("hidden");
    if (selectedPreview) selectedPreview.classList.remove("hidden");
    if (picker) picker.classList.add("has-file");
  }

  function setPreviewImage(file) {
    const currentToken = ++previewToken;

    const loadViaDataUrl = () => {
      const reader = new FileReader();
      reader.onload = () => {
        if (currentToken !== previewToken) return;
        if (preview) {
          preview.onerror = null;
          preview.src = String(reader.result || "");
        }
        showPreviewUi(file);
      };
      reader.onerror = () => {
        if (currentToken !== previewToken) return;
        showPreviewUi(file);
        safeShowStatus(status, "Pratinjau tidak bisa ditampilkan, tetapi foto siap dikirim.", "info");
      };
      reader.readAsDataURL(file);
    };

    if (preview && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      try {
        previewUrl = URL.createObjectURL(file);
        preview.onerror = () => {
          if (currentToken !== previewToken) return;
          preview.onerror = null;
          if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = "";
          }
          loadViaDataUrl();
        };
        preview.src = previewUrl;
        showPreviewUi(file);
        return;
      } catch {
        previewUrl = "";
      }
    }

    loadViaDataUrl();
  }

  if (pickerEmpty) {
    pickerEmpty.addEventListener("click", (event) => {
      if (sendButton.disabled) event.preventDefault();
    });
    pickerEmpty.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && !sendButton.disabled) {
        event.preventDefault();
        photoInput.click();
      }
    });
  }

  if (changePhotoButton) {
    changePhotoButton.addEventListener("click", () => {
      if (!sendButton.disabled) photoInput.click();
    });
  }

  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    resetPreview();
    if (!file) return;

    const mimeType = resolveMimeType(file);
    if (!mimeType) {
      photoInput.value = "";
      safeShowStatus(status, "Format foto harus JPG, PNG, atau WEBP.", "error");
      return;
    }
    if (file.size > MAX_SIZE) {
      photoInput.value = "";
      safeShowStatus(status, "Ukuran foto melebihi batas 5 MB.", "error");
      return;
    }

    safeClearStatus(status);
    setPreviewImage(file);
  });

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const value = String(reader.result || "");
        const comma = value.indexOf(",");
        if (comma < 0) reject(new Error("Gagal membaca foto."));
        else resolve(value.slice(comma + 1));
      };
      reader.onerror = () => reject(new Error("Gagal membaca file foto."));
      reader.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const senderName = nameInput ? nameInput.value.trim() : "";
    const file = photoInput.files?.[0];

    if (!senderName) {
      safeShowStatus(status, "Nama pengirim wajib diisi.", "error");
      if (nameInput) nameInput.focus();
      return;
    }
    if (!file) {
      safeShowStatus(status, "Pilih foto bukti transaksi terlebih dahulu.", "error");
      if (pickerEmpty) pickerEmpty.focus();
      return;
    }

    const mimeType = resolveMimeType(file);
    if (!mimeType) {
      safeShowStatus(status, "Format foto harus JPG, PNG, atau WEBP.", "error");
      return;
    }
    if (file.size > MAX_SIZE) {
      safeShowStatus(status, "Ukuran foto melebihi batas 5 MB.", "error");
      return;
    }

    sendButton.disabled = true;
    if (changePhotoButton) changePhotoButton.disabled = true;
    sendButton.textContent = "Mengirim foto...";
    safeShowStatus(status, "Sedang mengunggah foto. Jangan tutup halaman.", "info");

    try {
      const base64 = await fileToBase64(file);
      await apiRequest("upload", {
        name: senderName,
        message: messageInput ? messageInput.value.trim() : "",
        mimeType,
        base64
      });
      form.reset();
      resetPreview();
      safeShowStatus(status, "Bukti transaksi berhasil dikirim.", "success");
    } catch (error) {
      safeShowStatus(status, error?.message || "Upload gagal. Silakan coba lagi.", "error");
    } finally {
      sendButton.disabled = false;
      if (changePhotoButton) changePhotoButton.disabled = false;
      sendButton.textContent = "Kirim bukti transaksi →";
    }
  });
})();
