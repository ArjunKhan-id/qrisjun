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

  if (!form || !photoInput || !sendButton || !status) return;

  // Gunakan validasi kustom agar input file tersembunyi tidak gagal fokus di HP.
  form.noValidate = true;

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
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    preview.removeAttribute("src");
    selectedPreview.classList.add("hidden");
    pickerEmpty.classList.remove("hidden");
    picker.classList.remove("has-file");
    fileName.textContent = "";
    fileSize.textContent = "";
  }

  function choosePhoto() {
    if (!sendButton.disabled) photoInput.click();
  }

  pickerEmpty.addEventListener("click", choosePhoto);
  pickerEmpty.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choosePhoto();
    }
  });
  pickerEmpty.tabIndex = 0;
  pickerEmpty.setAttribute("role", "button");
  pickerEmpty.setAttribute("aria-label", "Pilih foto bukti transaksi");
  changePhotoButton.addEventListener("click", choosePhoto);

  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    resetPreview();
    if (!file) return;

    const mimeType = resolveMimeType(file);
    if (!mimeType) {
      photoInput.value = "";
      showStatus(status, "Format foto harus JPG, PNG, atau WEBP.", "error");
      return;
    }
    if (file.size > MAX_SIZE) {
      photoInput.value = "";
      showStatus(status, "Ukuran foto melebihi batas 5 MB.", "error");
      return;
    }

    previewUrl = URL.createObjectURL(file);
    preview.src = previewUrl;
    fileName.textContent = file.name;
    fileSize.textContent = formatSize(file.size);
    pickerEmpty.classList.add("hidden");
    selectedPreview.classList.remove("hidden");
    picker.classList.add("has-file");
    clearStatus(status);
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
    const senderName = nameInput.value.trim();
    const file = photoInput.files?.[0];

    if (!senderName) {
      showStatus(status, "Nama pengirim wajib diisi.", "error");
      nameInput.focus();
      return;
    }
    if (!file) {
      showStatus(status, "Pilih foto bukti transaksi terlebih dahulu.", "error");
      pickerEmpty.focus();
      return;
    }

    const mimeType = resolveMimeType(file);
    if (!mimeType) {
      showStatus(status, "Format foto harus JPG, PNG, atau WEBP.", "error");
      return;
    }
    if (file.size > MAX_SIZE) {
      showStatus(status, "Ukuran foto melebihi batas 5 MB.", "error");
      return;
    }

    sendButton.disabled = true;
    changePhotoButton.disabled = true;
    sendButton.textContent = "Mengirim foto...";
    showStatus(status, "Sedang mengunggah foto. Jangan tutup halaman.", "info");

    try {
      const base64 = await fileToBase64(file);
      await apiRequest("upload", {
        name: senderName,
        message: messageInput.value.trim(),
        mimeType,
        base64
      });
      form.reset();
      resetPreview();
      showStatus(status, "Bukti transaksi berhasil dikirim.", "success");
    } catch (error) {
      showStatus(status, error.message || "Upload gagal. Silakan coba lagi.", "error");
    } finally {
      sendButton.disabled = false;
      changePhotoButton.disabled = false;
      sendButton.textContent = "Kirim bukti transaksi →";
    }
  });
})();
