// =========================================================
// LASORA FRAGRANCE - ADMIN DECANTS (STRICT OWNER PERMISSIONS)
// =========================================================
(function () {
  const MAX_DECANT_PRICE = 88000;
  const OWNER_ROLE_LABEL = "Owner (Full Control)";
  let cachedAdminDecants = [];
  let editingDecantId = null;

  function getActiveRoleSafe() {
    if (typeof window.getCurrentAdminRole === "function") {
      const r = window.getCurrentAdminRole();
      if (r) return r;
    }
    return sessionStorage.getItem("lasora_admin_role") || "";
  }

  function isOwner() {
    return getActiveRoleSafe() === OWNER_ROLE_LABEL;
  }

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

  function escapeText(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ensureEditModalExists() {
    if (document.getElementById("edit-decant-modal")) return;

    const modalHtml = `
      <div id="edit-decant-modal" class="hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-zinc-950 border border-white/15 rounded-2xl max-w-lg w-full p-6 text-white max-h-[90vh] overflow-y-auto relative space-y-4">
          <div class="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 class="text-lg font-bold text-amber-300">Edit Decant</h3>
            <button
              type="button"
              onclick="closeEditDecantModal()"
              aria-label="Close"
              class="text-zinc-400 hover:text-white text-2xl leading-none"
            >&times;</button>
          </div>

          <form id="edit-decant-form" onsubmit="submitEditDecant(event)" class="space-y-3 text-xs">
            <div>
              <label for="edit-decant-name" class="block text-zinc-400 mb-1">Decant Name *</label>
              <input
                type="text"
                id="edit-decant-name"
                required
                class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="edit-decant-category" class="block text-zinc-400 mb-1">Category *</label>
                <select
                  id="edit-decant-category"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="Men">Men</option>
                  <option value="Women">Women</option>
                  <option value="Unisex">Unisex</option>
                </select>
              </div>

              <div>
                <label for="edit-decant-badge" class="block text-zinc-400 mb-1">Badge</label>
                <input
                  type="text"
                  id="edit-decant-badge"
                  placeholder="Best Seller / Luxury"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="edit-decant-price-5ml" class="block text-zinc-400 mb-1">5ml Price (Max Rs. 8,000) *</label>
                <input
                  type="number"
                  id="edit-decant-price-5ml"
                  min="1"
                  max="88000"
                  required
                  class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label for="edit-decant-price-10ml" class="block text-zinc-400 mb-1">10ml Price (Max Rs. 8,000) *</label>
                <input
                  type="number"
                  id="edit-decant-price-10ml"
                  min="1"
                  max="88000"
                  required
                  class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label for="edit-decant-notes" class="block text-zinc-400 mb-1">Fragrance Notes *</label>
              <input
                type="text"
                id="edit-decant-notes"
                required
                class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label for="edit-decant-image" class="block text-zinc-400 mb-1">Image URL *</label>
              <input
                type="url"
                id="edit-decant-image"
                required
                class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label for="edit-decant-description" class="block text-zinc-400 mb-1">Description *</label>
              <textarea
                id="edit-decant-description"
                rows="2"
                required
                class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
              ></textarea>
            </div>

            <label class="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
              <input type="checkbox" id="edit-decant-in-stock" class="w-4 h-4 accent-amber-400" />
              <span class="text-sm text-zinc-200 font-medium">In Stock (Available for ordering)</span>
            </label>

            <p id="edit-decant-error" class="text-xs text-rose-400 hidden"></p>

            <div class="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onclick="closeEditDecantModal()"
                class="px-4 py-2.5 rounded-xl bg-zinc-900 border border-white/15 text-zinc-300 font-semibold hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                id="save-edit-decant-btn"
                class="px-5 py-2.5 rounded-xl bg-amber-400 text-black font-bold hover:bg-amber-300 transition"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      </div>`;

    document.body.insertAdjacentHTML("beforeend", modalHtml);
  }

  window.openEditDecantModal = function (decantId) {
    if (!isOwner()) {
      setStatusMessage("Owner permission required to edit decants.", true);
      return;
    }

    ensureEditModalExists();
    const item = cachedAdminDecants.find((d) => String(d.id) === String(decantId));
    if (!item) return;

    editingDecantId = item.id;
    document.getElementById("edit-decant-name").value = item.name || "";
    document.getElementById("edit-decant-category").value = item.category || "Unisex";
    document.getElementById("edit-decant-badge").value = item.badge || "Decant";
    document.getElementById("edit-decant-price-5ml").value = Number(item.price_5ml || 0);
    document.getElementById("edit-decant-price-10ml").value = Number(item.price_10ml || 0);
    document.getElementById("edit-decant-notes").value = item.notes || "";
    document.getElementById("edit-decant-image").value = item.image || "";
    document.getElementById("edit-decant-description").value = item.description || "";
    document.getElementById("edit-decant-in-stock").checked = item.in_stock !== false;

    const errEl = document.getElementById("edit-decant-error");
    if (errEl) {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }

    document.getElementById("edit-decant-modal")?.classList.remove("hidden");
  };

  window.closeEditDecantModal = function () {
    editingDecantId = null;
    document.getElementById("edit-decant-modal")?.classList.add("hidden");
  };

  window.submitEditDecant = async function (event) {
    event.preventDefault();
    if (!isOwner()) {
      setStatusMessage("Owner permission required to update decants.", true);
      return;
    }
    if (!editingDecantId) return;

    const errEl = document.getElementById("edit-decant-error");
    const saveBtn = document.getElementById("save-edit-decant-btn");

    const name = (document.getElementById("edit-decant-name")?.value || "").trim();
    const category = (document.getElementById("edit-decant-category")?.value || "Unisex").trim();
    const badge = (document.getElementById("edit-decant-badge")?.value || "Decant").trim() || "Decant";
    const price5ml = Number(document.getElementById("edit-decant-price-5ml")?.value || 0);
    const price10ml = Number(document.getElementById("edit-decant-price-10ml")?.value || 0);
    const notes = (document.getElementById("edit-decant-notes")?.value || "").trim();
    const image = (document.getElementById("edit-decant-image")?.value || "").trim();
    const description = (document.getElementById("edit-decant-description")?.value || "").trim();
    const inStock = Boolean(document.getElementById("edit-decant-in-stock")?.checked);

    if (!name || !notes || !image || !description) {
      if (errEl) {
        errEl.textContent = "Please fill all required fields.";
        errEl.classList.remove("hidden");
      }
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
      if (errEl) {
        errEl.textContent = `Prices must be between Rs. 1 and Rs. ${MAX_DECANT_PRICE.toLocaleString()}.`;
        errEl.classList.remove("hidden");
      }
      return;
    }

    if (errEl) errEl.classList.add("hidden");
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }

    const { supabaseUrl } = getConfig();
    const updatePayload = {
      name,
      category,
      badge,
      price_5ml: Math.round(price5ml),
      price_10ml: Math.round(price10ml),
      notes,
      image,
      description,
      in_stock: inStock
    };

    try {
      const res = await fetch(
        `${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(editingDecantId)}`,
        {
          method: "PATCH",
          headers: getHeaders({ Prefer: "return=representation" }),
          body: JSON.stringify(updatePayload)
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to update decant.");
      }

      window.closeEditDecantModal();
      setStatusMessage(`Updated "${name}" successfully!`);
      await window.loadAdminDecants();
      if (typeof window.loadProducts === "function") {
        window.loadProducts();
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Error updating decant.";
        errEl.classList.remove("hidden");
      }
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Changes";
      }
    }
  };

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

      cachedAdminDecants = Array.isArray(items) ? items : [];

      if (!cachedAdminDecants.length) {
        listEl.innerHTML = `<p class="text-xs text-zinc-400">No decants found. Add your first decant above.</p>`;
        return;
      }

      const owner = isOwner();

      listEl.innerHTML = cachedAdminDecants
        .map((p) => {
          const id = escapeText(p.id);
          const name = escapeText(p.name);
          const category = escapeText(p.category || "Unisex");
          const notes = escapeText(p.notes || "");
          const image = escapeText(p.image || "");
          const p5 = Number(p.price_5ml || 0).toLocaleString();
          const p10 = Number(p.price_10ml || 0).toLocaleString();
          const isInStock = p.in_stock !== false;

          const stockBadgeClass = isInStock
            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
            : "bg-rose-500/15 text-rose-300 border border-rose-500/30";

          const toggleBtnClass = isInStock
            ? "bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400 hover:text-black"
            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500 hover:text-black";

          const controlsHtml =
            owner === true
              ? `
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onclick="toggleDecantStock('${id}', ${!isInStock}, '${name}')"
                    class="flex-1 px-3 py-1.5 rounded-lg transition font-semibold text-xs ${toggleBtnClass}"
                  >
                    ${isInStock ? "Out of Stock" : "In Stock"}
                  </button>

                  <button
                    type="button"
                    onclick="openEditDecantModal('${id}')"
                    class="px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500 hover:text-black transition font-semibold text-xs"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onclick="deleteDecant('${id}', '${name}')"
                    class="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500 hover:text-white transition font-semibold text-xs"
                  >
                    Delete
                  </button>
                </div>`
              : `<span class="inline-block text-[11px] text-zinc-500">Add only (Staff)</span>`;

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
                    <span class="text-[11px] px-2 py-0.5 rounded-full font-semibold ${stockBadgeClass}">
                      ${isInStock ? "In Stock" : "Out of Stock"}
                    </span>
                  </div>
                  <h4 class="text-sm font-bold text-white truncate mt-1">${name}</h4>
                  <p class="text-[11px] text-zinc-400 truncate">${notes}</p>
                </div>
              </div>

              <div class="pt-2 border-t border-white/10 text-xs space-y-2.5">
                <div class="text-zinc-300">
                  <span>5ml: <strong class="text-amber-300">${currency} ${p5}</strong></span>
                  <span class="mx-1.5 text-zinc-600">|</span>
                  <span>10ml: <strong class="text-amber-300">${currency} ${p10}</strong></span>
                </div>

                ${controlsHtml}
              </div>
            </div>`;
        })
        .join("");
    } catch (err) {
      listEl.innerHTML = `<p class="text-xs text-rose-400">${escapeText(err.message)}</p>`;
    }
  };

  window.toggleDecantStock = async function (decantId, nextInStock, decantName) {
    if (!isOwner()) {
      setStatusMessage("Owner permission required to change stock status.", true);
      return;
    }
    if (!decantId) return;

    const { supabaseUrl } = getConfig();

    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(decantId)}`, {
        method: "PATCH",
        headers: getHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({ in_stock: Boolean(nextInStock) })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to update stock status.");
      }

      setStatusMessage(
        `"${decantName || decantId}" marked as ${nextInStock ? "In Stock" : "Out of Stock"}.`
      );
      await window.loadAdminDecants();
      if (typeof window.loadProducts === "function") {
        window.loadProducts();
      }
    } catch (err) {
      setStatusMessage(err.message || "Error updating stock status.", true);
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

    const { supabaseUrl } = getConfig();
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
    if (!isOwner()) {
      setStatusMessage("Owner permission required to delete decants.", true);
      return;
    }
    if (!decantId) return;
    if (!confirm(`Are you sure you want to delete "${decantName || decantId}"?`)) return;

    const { supabaseUrl } = getConfig();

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