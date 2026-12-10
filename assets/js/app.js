// =========================================================
// LASORA FRAGRANCE - MAIN STOREFRONT & ADMIN CORE (app.js)
// =========================================================
const STORE_CONFIG = {
  brandName: "Lasora Fragrance",
  whatsappNumber: "94703620050",
  orderEmail: "lasorafragrance@gmail.com",
  currency: "Rs.",
  deliveryFee: 350,
  maxDecantPrice: 88000,
  ownerPin: "0088",
  staffPin: "0131",
  supabaseUrl: "https://vvxvnvmoshlcivfexllh.supabase.co",
  supabaseAnonKey: "sb_publishable_epyr09ilkRwxOikgucsYuQ_8siVYtsI",
  emailjs: {
    enabled: true,
    publicKey: "ctORVvFoN-ntFK5OY",
    serviceId: "service_iaknwhx",
    templateId: "template_kr8or44"
  }
};

let allProducts = [];
let activeCategory = "All";
let cart = [];
let adminRole = null;

function getCurrentAdminRole() {
  if (adminRole === "Owner (Full Control)" || adminRole === "Staff (Add Decant & Confirm Order)") {
    return adminRole;
  }
  const saved = sessionStorage.getItem("lasora_admin_role");
  if (saved === "Owner (Full Control)" || saved === "Staff (Add Decant & Confirm Order)") {
    adminRole = saved;
    return adminRole;
  }
  return null;
}

function isOwnerAdmin() {
  return getCurrentAdminRole() === "Owner (Full Control)";
}

window.getCurrentAdminRole = getCurrentAdminRole;
window.isOwnerAdmin = isOwnerAdmin;

function sbHeaders(extra = {}) {
  return {
    "Content-Type": "application/json",
    apikey: STORE_CONFIG.supabaseAnonKey,
    Authorization: `Bearer ${STORE_CONFIG.supabaseAnonKey}`,
    ...extra
  };
}

function escapeText(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(amount) {
  return `${STORE_CONFIG.currency} ${Number(amount || 0).toLocaleString()}`;
}

function generateOrderId() {
  const randomSix = Math.floor(100000 + Math.random() * 900000);
  return `LSR-${randomSix}`;
}

// =========================================================
// PRODUCTS / DECANTS (STOREFRONT)
// =========================================================
async function loadProducts() {
  const grid = document.getElementById("products-grid");
  if (!grid) return;

  grid.innerHTML = `<p class="text-sm text-zinc-400">Loading decants...</p>`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `${STORE_CONFIG.supabaseUrl}/rest/v1/products?select=*&order=created_at.desc`;
    const res = await fetch(url, {
      headers: sbHeaders(),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const rows = await res.json();
    if (!res.ok) throw new Error(rows.message || "Failed to load decants.");

    allProducts = Array.isArray(rows)
      ? rows.map((p) => ({
          ...p,
          price_5ml: Math.min(Number(p.price_5ml || 0), STORE_CONFIG.maxDecantPrice),
          price_10ml: Math.min(Number(p.price_10ml || 0), STORE_CONFIG.maxDecantPrice)
        }))
      : [];

    renderProducts();
  } catch (err) {
    clearTimeout(timeoutId);
    allProducts = [
      {
        id: "lsr-bleu-001",
        name: "Bleu de Chanel Inspired",
        category: "Men",
        notes: "Grapefruit, Lemon, Incense, Ginger, Sandalwood",
        description: "Fresh, woody and versatile daily & evening decant.",
        price_5ml: 1450,
        price_10ml: 2700,
        badge: "Best Seller",
        image: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=800&q=80",
        in_stock: true
      },
      {
        id: "lsr-baccarat-002",
        name: "Baccarat Rouge 540 Style",
        category: "Unisex",
        notes: "Saffron, Jasmine, Amberwood, Cedar",
        description: "Warm, sweet and radiant luxury decant.",
        price_5ml: 1950,
        price_10ml: 3700,
        badge: "Luxury",
        image: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=800&q=80",
        in_stock: true
      }
    ];
    renderProducts();
  }
}

function setCategoryFilter(category) {
  activeCategory = category;
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.toggle("active-filter", btn.dataset.filter === category);
  });
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("products-grid");
  if (!grid) return;

  const filtered =
    activeCategory === "All"
      ? allProducts
      : allProducts.filter((p) => String(p.category || "").toLowerCase() === activeCategory.toLowerCase());

  if (!filtered.length) {
    grid.innerHTML = `<p class="text-sm text-zinc-400">No decants available in this category.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const outOfStock = p.in_stock === false;
      return `
        <div class="bg-zinc-950 border border-white/10 rounded-3xl overflow-hidden flex flex-col justify-between">
          <div>
            <div class="relative aspect-[4/3] bg-zinc-900 overflow-hidden">
              <img
                src="${escapeText(p.image)}"
                alt="${escapeText(p.name)}"
                class="w-full h-full object-cover"
                onerror="this.src='https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=800&q=80'"
              />
              <span class="absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-semibold bg-black/75 text-amber-300 border border-amber-400/30">
                ${escapeText(p.badge || "Decant")}
              </span>
              <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/75 text-zinc-200">
                ${escapeText(p.category || "Unisex")}
              </span>
            </div>

            <div class="p-5 space-y-2">
              <h3 class="text-lg font-bold text-white">${escapeText(p.name)}</h3>
              <p class="text-xs text-amber-300/90">${escapeText(p.notes || "")}</p>
              <p class="text-xs text-zinc-400 line-clamp-2">${escapeText(p.description || "")}</p>
            </div>
          </div>

          <div class="px-5 pb-5 pt-2 border-t border-white/10 space-y-2.5">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="text-zinc-300">5ml: <strong class="text-amber-300">${formatMoney(p.price_5ml)}</strong></span>
              <button
                type="button"
                ${outOfStock ? "disabled" : ""}
                onclick="addToCart('${escapeText(p.id)}', '5ml')"
                class="px-3 py-1.5 rounded-lg font-semibold ${
                  outOfStock
                    ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                    : "bg-zinc-900 border border-amber-400/40 text-amber-300 hover:bg-amber-400 hover:text-black transition"
                }"
              >
                ${outOfStock ? "Sold Out" : "+ Add 5ml"}
              </button>
            </div>

            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="text-zinc-300">10ml: <strong class="text-amber-300">${formatMoney(p.price_10ml)}</strong></span>
              <button
                type="button"
                ${outOfStock ? "disabled" : ""}
                onclick="addToCart('${escapeText(p.id)}', '10ml')"
                class="px-3 py-1.5 rounded-lg font-semibold ${
                  outOfStock
                    ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                    : "bg-amber-400 text-black hover:bg-amber-300 transition"
                }"
              >
                ${outOfStock ? "Sold Out" : "+ Add 10ml"}
              </button>
            </div>
          </div>
        </div>`;
    })
    .join("");
}

// =========================================================
// CART & CHECKOUT
// =========================================================
function loadCart() {
  try {
    const saved = localStorage.getItem("lasora_cart_v1");
    cart = saved ? JSON.parse(saved) : [];
  } catch (_) {
    cart = [];
  }
  updateCartUI();
}

function saveCart() {
  localStorage.setItem("lasora_cart_v1", JSON.stringify(cart));
  updateCartUI();
}

function addToCart(productId, size) {
  const product = allProducts.find((p) => String(p.id) === String(productId));
  if (!product) return;

  const rawPrice = size === "10ml" ? Number(product.price_10ml) : Number(product.price_5ml);
  const unitPrice = Math.min(rawPrice, STORE_CONFIG.maxDecantPrice);
  const key = `${product.id}__${size}`;

  const existing = cart.find((item) => item.key === key);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      key,
      productId: product.id,
      name: product.name,
      size,
      unitPrice,
      qty: 1
    });
  }

  saveCart();
  openCart();
}

function changeCartQty(key, delta) {
  const item = cart.find((i) => i.key === key);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => i.key !== key);
  }
  saveCart();
}

function updateCartUI() {
  const countBadge = document.getElementById("cart-count-badge");
  const container = document.getElementById("cart-items-container");
  const subtotalEl = document.getElementById("cart-subtotal");
  const deliveryEl = document.getElementById("cart-delivery");
  const totalEl = document.getElementById("cart-grand-total");

  const totalQty = cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = cart.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  const delivery = cart.length > 0 ? STORE_CONFIG.deliveryFee : 0;
  const grandTotal = subtotal + delivery;

  if (countBadge) countBadge.textContent = String(totalQty);
  if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
  if (deliveryEl) deliveryEl.textContent = formatMoney(delivery);
  if (totalEl) totalEl.textContent = formatMoney(grandTotal);

  if (!container) return;
  if (!cart.length) {
    container.innerHTML = `<p class="text-sm text-zinc-400 py-8 text-center">Your cart is empty.</p>`;
    return;
  }

  container.innerHTML = cart
    .map(
      (item) => `
      <div class="p-3.5 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-between gap-3">
        <div>
          <p class="text-sm font-semibold text-white">${escapeText(item.name)}</p>
          <p class="text-xs text-zinc-400">${escapeText(item.size)} • ${formatMoney(item.unitPrice)} each</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="changeCartQty('${escapeText(item.key)}', -1)" class="w-7 h-7 rounded-lg bg-zinc-800 text-white font-bold">-</button>
          <span class="text-xs font-bold w-5 text-center">${item.qty}</span>
          <button type="button" onclick="changeCartQty('${escapeText(item.key)}', 1)" class="w-7 h-7 rounded-lg bg-zinc-800 text-white font-bold">+</button>
        </div>
      </div>`
    )
    .join("");
}

function openCart() {
  document.getElementById("cart-modal")?.classList.remove("hidden");
}

function closeCart() {
  document.getElementById("cart-modal")?.classList.add("hidden");
}

function closeOrderPlacedModal() {
  document.getElementById("order-placed-modal")?.classList.add("hidden");
}

async function submitOrder(event) {
  event.preventDefault();
  const errEl = document.getElementById("checkout-error");
  const submitBtn = document.getElementById("place-order-btn");

  if (!cart.length) {
    if (errEl) {
      errEl.textContent = "Please add at least one decant to your cart.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  const customerName = (document.getElementById("checkout-name")?.value || "").trim();
  const customerPhone = (document.getElementById("checkout-phone")?.value || "").trim();
  const customerEmail = (document.getElementById("checkout-email")?.value || "").trim();
  const customerAddress = (document.getElementById("checkout-address")?.value || "").trim();
  const paymentMethod = document.getElementById("checkout-payment")?.value || "Cash on Delivery";

  const subtotal = cart.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  const deliveryFee = STORE_CONFIG.deliveryFee;
  const grandTotal = subtotal + deliveryFee;
  const orderId = generateOrderId();

  const summaryText = cart
    .map((i) => `- ${i.name} (${i.size}) x${i.qty} = ${formatMoney(i.unitPrice * i.qty)}`)
    .join("\n");

  const activeUserId = typeof window.getActiveCustomerUserId === "function" ? window.getActiveCustomerUserId() : null;

  if (errEl) errEl.classList.add("hidden");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Placing Order...";
  }

  const whatsappMessage = [
    `*${STORE_CONFIG.brandName} - New Order*`,
    `Order ID: *${orderId}*`,
    `Name: ${customerName}`,
    `Phone: ${customerPhone}`,
    `Email: ${customerEmail}`,
    `Address: ${customerAddress}`,
    `Payment: ${paymentMethod}`,
    ``,
    `*Items:*`,
    summaryText,
    `Delivery: ${formatMoney(deliveryFee)}`,
    `*Grand Total: ${formatMoney(grandTotal)}*`
  ].join("\n");

  const cleanWaNumber = String(STORE_CONFIG.whatsappNumber || "").replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${cleanWaNumber}?text=${encodeURIComponent(whatsappMessage)}`;

  const payload = {
    id: orderId,
    user_id: activeUserId,
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_email: customerEmail,
    customer_address: customerAddress,
    channel: "Website",
    payment_method: paymentMethod,
    status: "Pending",
    summary_text: summaryText,
    subtotal,
    delivery_fee: deliveryFee,
    grand_total: grandTotal
  };

  try {
    const res = await fetch(`${STORE_CONFIG.supabaseUrl}/rest/v1/orders`, {
      method: "POST",
      headers: sbHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "Could not place order.");
    }

    cart = [];
    saveCart();
    document.getElementById("checkout-form")?.reset();
    closeCart();

    const idEl = document.getElementById("placed-order-id");
    const sumEl = document.getElementById("placed-order-summary");
    if (idEl) idEl.textContent = orderId;
    if (sumEl) {
      sumEl.textContent = `${summaryText}\nDelivery: ${formatMoney(deliveryFee)}\nTotal: ${formatMoney(grandTotal)}\nStatus: Pending`;
    }
    document.getElementById("order-placed-modal")?.classList.remove("hidden");

    window.open(whatsappUrl, "_blank");
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Place Order";
    }
  }
}

// =========================================================
// ORDER TRACKING (# AUTO-CLEANED)
// =========================================================
async function trackOrderById(event) {
  event.preventDefault();
  const input = document.getElementById("track-order-input");
  const resultEl = document.getElementById("track-order-result");
  if (!input || !resultEl) return;

  const queryId = input.value.trim().replace(/^#+/, "").toUpperCase();
  if (!queryId) return;

  resultEl.innerHTML = `<p class="text-xs text-zinc-400">Checking order status...</p>`;

  try {
    const url = `${STORE_CONFIG.supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(queryId)}&select=*`;
    const res = await fetch(url, { headers: sbHeaders() });
    const rows = await res.json();
    if (!res.ok) throw new Error(rows.message || "Failed to check order.");

    if (!Array.isArray(rows) || !rows.length) {
      resultEl.innerHTML = `<p class="text-sm text-rose-400">No order found with ID ${escapeText(queryId)}.</p>`;
      return;
    }

    const o = rows[0];
    const isConfirmed = String(o.status || "").toLowerCase().includes("confirm");
    const badgeClass = isConfirmed
      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
      : "bg-amber-500/20 text-amber-300 border-amber-500/30";

    resultEl.innerHTML = `
      <div class="p-4 rounded-2xl bg-zinc-900 border border-white/10 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-bold text-white">#${escapeText(o.id)}</span>
          <span class="px-3 py-1 rounded-full text-xs font-semibold border ${badgeClass}">${escapeText(o.status)}</span>
        </div>
        <pre class="text-xs text-zinc-300 whitespace-pre-wrap font-sans bg-black/40 p-3 rounded-xl">${escapeText(o.summary_text || "")}</pre>
        <div class="flex items-center justify-between text-xs text-zinc-400">
          <span>Payment: ${escapeText(o.payment_method || "")}</span>
          <span class="font-bold text-amber-300">${formatMoney(o.grand_total)}</span>
        </div>
      </div>`;
  } catch (err) {
    resultEl.innerHTML = `<p class="text-sm text-rose-400">${escapeText(err.message)}</p>`;
  }
}

// =========================================================
// EMAILJS AUTO CONFIRMATION EMAIL SENDER
// =========================================================
function initEmailJS() {
  if (STORE_CONFIG.emailjs?.enabled && typeof emailjs !== "undefined" && STORE_CONFIG.emailjs.publicKey) {
    emailjs.init({ publicKey: STORE_CONFIG.emailjs.publicKey });
  }
}

async function sendOrderConfirmationEmail(order) {
  if (!STORE_CONFIG.emailjs?.enabled || typeof emailjs === "undefined") {
    return { sent: false, reason: "EmailJS disabled or SDK missing" };
  }
  if (!order.customer_email) {
    return { sent: false, reason: "Missing customer email" };
  }

  const templateParams = {
    to_email: order.customer_email,
    customer_email: order.customer_email,
    customer_name: order.customer_name || "Valued Customer",
    order_id: order.id,
    order_status: "Order Confirmed",
    payment_method: order.payment_method || "Cash on Delivery",
    order_summary: order.summary_text || "",
    grand_total: formatMoney(order.grand_total),
    brand_name: STORE_CONFIG.brandName,
    reply_to: STORE_CONFIG.orderEmail
  };

  await emailjs.send(
    STORE_CONFIG.emailjs.serviceId,
    STORE_CONFIG.emailjs.templateId,
    templateParams,
    { publicKey: STORE_CONFIG.emailjs.publicKey }
  );

  return { sent: true };
}

// =========================================================
// ADMIN AUTH, ORDER CONFIRMATION, ORDER DELETE & AUTO-LOCK
// =========================================================
function handleAdminPinLogin(event) {
  event.preventDefault();
  const pinInput = document.getElementById("admin-pin-input");
  const errEl = document.getElementById("admin-pin-error");
  const entered = (pinInput?.value || "").trim();

  if (entered === STORE_CONFIG.ownerPin) {
    adminRole = "Owner (Full Control)";
  } else if (entered === STORE_CONFIG.staffPin) {
    adminRole = "Staff (Add Decant & Confirm Order)";
  } else {
    if (errEl) {
      errEl.textContent = "Invalid PIN. Please try again.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) {
    errEl.textContent = "";
    errEl.classList.add("hidden");
  }

  sessionStorage.setItem("lasora_admin_role", adminRole);
  showAdminDashboard();
}

function showAdminDashboard() {
  document.getElementById("admin-lock-screen")?.classList.add("hidden");
  document.getElementById("admin-dashboard")?.classList.remove("hidden");
  const badge = document.getElementById("admin-role-badge");
  if (badge) badge.textContent = `Logged in as: ${adminRole}`;
  loadAdminOrders();
  if (typeof window.loadAdminDecants === "function") {
    window.loadAdminDecants();
  }
}

function lockAdminImmediately() {
  adminRole = null;
  sessionStorage.removeItem("lasora_admin_role");
  if (typeof window.closeEditDecantModal === "function") {
    window.closeEditDecantModal();
  }
  document.getElementById("admin-dashboard")?.classList.add("hidden");
  document.getElementById("admin-lock-screen")?.classList.remove("hidden");
  const pinInput = document.getElementById("admin-pin-input");
  if (pinInput) pinInput.value = "";
}

function logoutAdmin() {
  lockAdminImmediately();
}

async function loadAdminOrders() {
  const container = document.getElementById("admin-orders-list");
  if (!container) return;

  container.innerHTML = `<p class="text-xs text-zinc-400">Loading orders...</p>`;

  try {
    const res = await fetch(`${STORE_CONFIG.supabaseUrl}/rest/v1/orders?select=*&order=created_at.desc`, {
      headers: sbHeaders()
    });
    const orders = await res.json();
    if (!res.ok) throw new Error(orders.message || "Failed to load orders.");

    if (!Array.isArray(orders) || !orders.length) {
      container.innerHTML = `<p class="text-xs text-zinc-400">No orders yet.</p>`;
      return;
    }

    const canDeleteOrders = isOwnerAdmin();

    container.innerHTML = orders
      .map((o) => {
        const isConfirmed = String(o.status || "").toLowerCase().includes("confirm");
        const badgeStyle = isConfirmed
          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
          : "bg-amber-500/20 text-amber-300 border-amber-500/30";

        return `
          <div class="p-4 rounded-2xl bg-zinc-900 border border-white/10 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="text-sm font-bold text-white">#${escapeText(o.id)}</span>
                <span class="text-xs text-zinc-400 ml-2">${escapeText(o.customer_name || "")} (${escapeText(o.customer_phone || "")})</span>
              </div>
              <span class="px-3 py-1 rounded-full text-xs font-semibold border ${badgeStyle}">${escapeText(o.status || "Pending")}</span>
            </div>

            <p class="text-xs text-zinc-400">Email: ${escapeText(o.customer_email || "-")} • Address: ${escapeText(o.customer_address || "-")}</p>
            <pre class="text-xs text-zinc-200 whitespace-pre-wrap font-sans bg-black/50 p-3 rounded-xl">${escapeText(o.summary_text || "")}</pre>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span class="text-sm font-bold text-amber-300">${escapeText(o.payment_method || "")} • ${formatMoney(o.grand_total)}</span>

              <div class="flex flex-wrap items-center gap-2">
                ${
                  !isConfirmed
                    ? `<button type="button" onclick="confirmOrderByAdmin('${escapeText(o.id)}')" class="px-4 py-2 rounded-xl bg-emerald-400 text-black font-bold text-xs hover:bg-emerald-300 transition">Confirm Order &amp; Send Email</button>`
                    : `<span class="text-xs text-emerald-400 font-semibold">Confirmed</span>`
                }

                ${
                  canDeleteOrders
                    ? `<button type="button" onclick="deleteOrderByAdmin('${escapeText(o.id)}')" class="px-3.5 py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500 hover:text-white font-bold text-xs transition">Delete Order</button>`
                    : ""
                }
              </div>
            </div>
          </div>`;
      })
      .join("");
  } catch (err) {
    container.innerHTML = `<p class="text-xs text-rose-400">${escapeText(err.message)}</p>`;
  }
}

async function confirmOrderByAdmin(orderId) {
  if (!orderId) return;

  try {
    const patchRes = await fetch(
      `${STORE_CONFIG.supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: "PATCH",
        headers: sbHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({
          status: "Order Confirmed",
          confirmed_at: new Date().toISOString()
        })
      }
    );

    const updatedRows = await patchRes.json();
    if (!patchRes.ok) throw new Error(updatedRows.message || "Failed to confirm order.");

    const updatedOrder = Array.isArray(updatedRows) && updatedRows[0] ? updatedRows[0] : null;
    if (updatedOrder) {
      try {
        await sendOrderConfirmationEmail(updatedOrder);
        alert(`Order #${orderId} confirmed and confirmation email sent to ${updatedOrder.customer_email}!`);
      } catch (emailErr) {
        alert(`Order #${orderId} confirmed, but email failed: ${emailErr.message || emailErr}`);
      }
    }

    await loadAdminOrders();
  } catch (err) {
    alert(err.message || "Error confirming order.");
  }
}

async function deleteOrderByAdmin(orderId) {
  if (!isOwnerAdmin()) {
    alert("Only the Owner can delete customer orders.");
    return;
  }
  if (!orderId) return;
  if (!confirm(`Delete customer order #${orderId}? This cannot be undone.`)) return;

  try {
    const res = await fetch(
      `${STORE_CONFIG.supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: "DELETE",
        headers: sbHeaders({ Prefer: "return=minimal" })
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || "Failed to delete order.");
    }

    alert(`Order #${orderId} deleted.`);
    await loadAdminOrders();
  } catch (err) {
    alert(err.message || "Error deleting order.");
  }
}

if (document.getElementById("admin-lock-screen")) {
  lockAdminImmediately();
}

document.addEventListener("DOMContentLoaded", () => {
  initEmailJS();
  loadCart();
  loadProducts();

  if (document.getElementById("admin-lock-screen")) {
    lockAdminImmediately();
  }

  window.addEventListener("pageshow", () => {
    if (document.getElementById("admin-lock-screen")) {
      lockAdminImmediately();
    }
  });

  window.addEventListener("pagehide", () => {
    if (document.getElementById("admin-lock-screen")) {
      lockAdminImmediately();
    }
  });

  window.addEventListener("popstate", () => {
    if (document.getElementById("admin-lock-screen")) {
      lockAdminImmediately();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && document.getElementById("admin-lock-screen")) {
      lockAdminImmediately();
    }
  });
});