(() => {
  const form = document.getElementById("uploadForm");
  const nameInput = document.getElementById("name");
  const photoInput = document.getElementById("photo");
  const messageInput = document.getElementById("message");
  const previewWrap = document.getElementById("previewWrap");
  const preview = document.getElementById("preview");
  const sendButton = document.getElementById("sendButton");
  const status = document.getElementById("status");
  const MAX_SIZE = 5 * 1024 * 1024;
  let previewUrl = "";

  if (!form || !photoInput || !sendButton || !status) return;

  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    previewWrap.style.display = "none";
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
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
    previewWrap.style.display = "block";
    status.className = "status";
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
    const file = photoInput.files?.[0];
    if (!file) {
      showStatus(status, "Pilih foto bukti transaksi terlebih dahulu.", "error");
      return;
    }
    if (file.size > MAX_SIZE) {
      showStatus(status, "Ukuran foto melebihi batas 5 MB.", "error");
      return;
    }

    sendButton.disabled = true;
    sendButton.textContent = "Mengirim foto...";
    showStatus(status, "Sedang mengunggah foto. Jangan tutup halaman.", "info");

    try {
      const base64 = await fileToBase64(file);
      await apiRequest("upload", {
        name: nameInput.value.trim(),
        message: messageInput.value.trim(),
        mimeType: file.type,
        base64
      });
      form.reset();
      previewWrap.style.display = "none";
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
      showStatus(status, "Bukti transaksi berhasil dikirim.", "success");
    } catch (error) {
      showStatus(status, error.message || "Upload gagal. Silakan coba lagi.", "error");
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = "Kirim bukti transaksi →";
    }
  });
})();
