const API_URL = "https://payment-private-api.arscience3.workers.dev/";
async function apiRequest(action, fields = {}) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({ action, ...fields })
  });
  let result;
  try { result = await response.json(); }
  catch { throw new Error("Respons server tidak dapat dibaca."); }
  if (!response.ok || result.success === false) throw new Error(result.message || `HTTP ${response.status}`);
  return result.data;
}
function showStatus(el, message, type="info") {
  el.textContent = message;
  el.className = `status show ${type}`;
}
