// JavaScript source code
// =========================================================
// LASORA FRAGRANCE - ADMIN ADD / DELETE DECANTS (MAX RS. 8,000)
// =========================================================
(function () {
  const MAX_DECANT_PRICE = 8000;

  function getConfig() {
    if (typeof STORE_CONFIG !== "undefined") {
      return {
        supabaseUrl: (STORE_CONFIG.supabaseUrl || "").replace(/\/+$/, ""),
        supabaseAnonKey: STORE_CONFIG.supabaseAnonKey || "",
        currency: STORE_CONFIG.currency || "Rs."
      };
    }
    return { supabaseUrl: "", supabaseAnonKey: "", currency: "Rs." };
  }

  function getHeaders(extra = {}) {
    const { supabaseAnonKey } = getConfig();
    return {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      ...extra
    };
  }

  function setStatusMessage(msg, isError = false) {
    const el = document.getElementById("decant-status-msg");
    if (!el) return;
    el.textContent = msg || "";
    el.className = isError ? "text-xs text-rose-400" : "text-xs text-emerald-400";
  }

  function generateDecantId(name) {
    const slug = String(name || "decant")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 18);
    const suffix = Math.floor(100 + Math.random() * 900);
    return `lsr-${slug || "item"}-${suffix}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  window.loadAdminDecants = async function () {
    const listEl = document.getElementById("admin-decants-list");
    if (!listEl) return;

    const { supabaseUrl, supabaseAnonKey, currency } = getConfig();
    if (!supabaseUrl || !supabaseAnonKey) {
      listEl.innerHTML = `<p class="text-xs text-rose-400">Supabase configuration missing.</p>`;
      return;
    }

    listEl.innerHTML = `<p class="text-xs text-zinc-400">Loading decants...</p>`;

    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/products?select=*&order=created_at.desc`, {
        headers: getHeaders()
      });
      const items = await res.json();
      if (!res.ok) throw new Error(items.message || "Could not load decants.");

      if (!Array.isArray(items) || !items.length) {
        listEl.innerHTML = `<p class="text-xs text-zinc-400">No decants found. Add your first decant above.</p>`;
        return;
      }

      listEl.innerHTML = items
        .map((p) => {
          const id = escapeHtml(p.id);
          const name = escapeHtml(p.name);
          const category = escapeHtml(p.category || "Unisex");
          const notes = escapeHtml(p.notes || "");
          const image = escapeHtml(p.image || "");
          const p5 = Number(p.price_5ml || 0).toLocaleString();
          const p10 = Number(p.price_10ml || 0).toLocaleString();
          const stockLabel = p.in_stock === false ? "Out of Stock" : "In Stock";

          return `
            <div class="bg-zinc-900 border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div class="flex gap-3">
                <img
                  src="${image}"
                  alt="${name}"
                  class="w-16 h-16 rounded-xl object-cover bg-zinc-800 shrink-0 border border-white/10"
                  onerror="this.style.display='none'"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 font-medium">${category}</span>
                    <span class="text-[11px] text-zinc-400">${stockLabel}</span>
                  </div>
                  <h4 class="text-sm font-bold text-white truncate mt-1">${name}</h4>
                  <p class="text-[11px] text-zinc-400 truncate">${notes}</p>
                </div>
              </div>

              <div class="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                <div class="text-zinc-300">
                  <span>5ml: <strong class="text-amber-300">${currency} ${p5}</strong></span>
                  <span class="mx-1.5 text-zinc-600">|</span>
                  <span>10ml: <strong class="text-amber-300">${currency} ${p10}</strong></span>
                </div>
                <button
                  type="button"
                  onclick="deleteDecant('${id}', '${name}')"
                  class="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500 hover:text-white transition font-semibold text-xs"
                >
                  Delete
                </button>
              </div>
            </div>`;
        })
        .join("");
    } catch (err) {
      listEl.innerHTML = `<p class="text-xs text-rose-400">${escapeHtml(err.message)}</p>`;
    }
  };

  window.handleAddDecant = async function (event) {
    event.preventDefault();

    const name = (document.getElementById("decant-name")?.value || "").trim();
    const category = (document.getElementById("decant-category")?.value || "Unisex").trim();
    const price5ml = Number(document.getElementById("decant-price-5ml")?.value || 0);
    const price10ml = Number(document.getElementById("decant-price-10ml")?.value || 0);
    const notes = (document.getElementById("decant-notes")?.value || "").trim();
    const badge = (document.getElementById("decant-badge")?.value || "Decant").trim() || "Decant";
    const image = (document.getElementById("decant-image")?.value || "").trim();
    const description = (document.getElementById("decant-description")?.value || "").trim();
    const inStock = Boolean(document.getElementById("decant-in-stock")?.checked);

    if (!name || !notes || !image || !description) {
      setStatusMessage("Please fill all required fields.", true);
      return;
    }

    if (
      !Number.isFinite(price5ml) ||
      !Number.isFinite(price10ml) ||
      price5ml < 1 ||
      price10ml < 1 ||
      price5ml > MAX_DECANT_PRICE ||
      price10ml > MAX_DECANT_PRICE
    ) {
      setStatusMessage(`Prices must be between Rs. 1 and Rs. ${MAX_DECANT_PRICE.toLocaleString()}.`, true);
      return;
    }

    const submitBtn = document.getElementById("add-decant-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Adding...";
    }
    setStatusMessage("");

    const { supabaseUrl, supabaseAnonKey } = getConfig();
    const payload = {
      id: generateDecantId(name),
      name,
      category,
      notes,
      description,
      price_5ml: Math.round(price5ml),
      price_10ml: Math.round(price10ml),
      badge,
      image,
      in_stock: inStock
    };

    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/products`, {
        method: "POST",
        headers: getHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to add decant.");

      document.getElementById("add-decant-form")?.reset();
      const badgeInput = document.getElementById("decant-badge");
      if (badgeInput) badgeInput.value = "Decant";
      const stockInput = document.getElementById("decant-in-stock");
      if (stockInput) stockInput.checked = true;

      setStatusMessage(`"${name}" added successfully!`);
      await window.loadAdminDecants();
      if (typeof window.loadProducts === "function") {
        window.loadProducts();
      }
    } catch (err) {
      setStatusMessage(err.message || "Error adding decant.", true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "+ Add Decant";
      }
    }
  };

  window.deleteDecant = async function (decantId, decantName) {
    if (!decantId) return;
    if (!confirm(`Are you sure you want to delete "${decantName || decantId}"?`)) return;

    const { supabaseUrl, supabaseAnonKey } = getConfig();

    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(decantId)}`, {
        method: "DELETE",
        headers: getHeaders({ Prefer: "return=minimal" })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Failed to delete decant.");
      }

      setStatusMessage(`Deleted "${decantName || decantId}".`);
      await window.loadAdminDecants();
      if (typeof window.loadProducts === "function") {
        window.loadProducts();
      }
    } catch (err) {
      setStatusMessage(err.message || "Error deleting decant.", true);
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("admin-decants-list")) {
      window.loadAdminDecants();
    }
  });
})();