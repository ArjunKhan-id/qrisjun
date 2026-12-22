const API_URL = "https://payment-private-api.arscience3.workers.dev/";

async function apiRequest(action, fields = {}) {
  let response;
  try {
    response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ action, ...fields })
    });
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi internet atau Worker.");
  }

  let result = null;
  const rawText = await response.text();
  if (rawText) {
    try {
      result = JSON.parse(rawText);
    } catch {
      if (!response.ok) {
        throw new Error(`Server mengembalikan HTTP ${response.status}.`);
      }
      throw new Error("Respons server bukan JSON yang valid.");
    }
  }

  if (!response.ok) {
    throw new Error(
      result?.message || result?.error || `Server mengembalikan HTTP ${response.status}.`
    );
  }

  // GAS/Worker dapat membungkus payload dalam satu atau beberapa lapisan "data".
  let payload = result;
  for (let i = 0; i < 4 && payload && typeof payload === "object"; i++) {
    if (payload.success === false || payload.ok === false) {
      throw new Error(payload.message || payload.error || "Permintaan ditolak oleh server.");
    }
    if (Object.prototype.hasOwnProperty.call(payload, "data")) {
      payload = payload.data;
    } else {
      break;
    }
  }

  if (payload == null) throw new Error("Server mengirim respons kosong.");
  if (typeof payload === "object" && (payload.success === false || payload.ok === false)) {
    throw new Error(payload.message || payload.error || "Permintaan gagal.");
  }
  return payload;
}

function showStatus(el, message, type = "info") {
  if (!el) return;
  el.textContent = message;
  el.className = `status show ${type}`;
}

function clearStatus(el) {
  if (!el) return;
  el.textContent = "";
  el.className = "status";
}
