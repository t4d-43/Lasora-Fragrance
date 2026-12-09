// ==========================================
// 1. STORE, SUPABASE & EMAILJS SETTINGS
// ==========================================
const STORE_CONFIG = {
  brandName: "Lasora Fragrance",
  whatsappNumber: "94703620050",
  orderEmail: "lasorafragrance@gmail.com",
  currency: "Rs.",
  deliveryFee: 350,
  bankDetails:
    "Bank: Commercial Bank / Sampath Bank\n" +
    "Account Name: Lasora Fragrance\n" +
    "Account No: 0000 0000 0000\n" +
    "Branch: Colombo",

  // Separate PINs: Owner (Full Control) & Friend/Staff (Order Confirm Only)
  ownerPin: "9999",
  staffPin: "1234",

  // Supabase Project Settings
  supabaseUrl: "https://zzslhxnzpeagywxtfjlc.supabase.co",
  supabaseAnonKey: "sb_publishable_HWvhQ16LtLjpyGZvq82IoA_UBGXigpl", 

  // EmailJS Settings (Customer Order Confirmed Auto Email)
  emailjs: {
    enabled: true,
    publicKey: "ctORVvFoN-ntFK5OY",
    serviceId: "service_3867c86",
    templateId: "template_vnhv62h"
  }
};

// ==========================================
// 2. SAMPLE PERFUME DECANTS (DB + Fallback)
// ==========================================
let PRODUCTS = [
  {
    id: "lasora-01",
    name: "Sauvage Elixir Inspired",
    category: "Men",
    notes: "Grapefruit, Cinnamon, Lavender & Amber",
    description: "Strong, spicy, and long-lasting evening scent. Decanted fresh from original sealed bottle.",
    price5ml: 550,
    price10ml: 950,
    badge: "Best Seller",
    image: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=600&q=80",
    inStock: true
  },
  {
    id: "lasora-02",
    name: "Baccarat Rouge 540 Type",
    category: "Unisex",
    notes: "Saffron, Jasmine, Amberwood & Cedar",
    description: "Sweet, airy, and luxurious crystal-amber aroma that turns heads everywhere.",
    price5ml: 600,
    price10ml: 1000,
    badge: "Luxury Pick",
    image: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=600&q=80",
    inStock: true
  },
  {
    id: "lasora-03",
    name: "YSL Libre Intense Inspired",
    category: "Women",
    notes: "Mandarin, French Lavender, Vanilla & Tonka",
    description: "Warm floral elegance with rich Madagascar vanilla dry-down.",
    price5ml: 500,
    price10ml: 900,
    badge: "Top Rated",
    image: "https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?auto=format&fit=crop&w=600&q=80",
    inStock: true
  },
  {
    id: "lasora-04",
    name: "Bleu de Chanel Parfum Type",
    category: "Men",
    notes: "Lemon Zest, Mint, Sandalwood & Cedar",
    description: "Clean, fresh, woody scent ideal for office, university, and daily wear.",
    price5ml: 500,
    price10ml: 900,
    badge: "Daily Wear",
    image: "https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=600&q=80",
    inStock: true
  },
  {
    id: "lasora-05",
    name: "Miss Dior Blooming Bouquet",
    category: "Women",
    notes: "Damask Rose, Peony & White Musk",
    description: "Soft, romantic, fresh floral bouquet in a sleek travel atomizer.",
    price5ml: 450,
    price10ml: 850,
    badge: "Fresh",
    image: "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=600&q=80",
    inStock: true
  },
  {
    id: "lasora-06",
    name: "Oud Wood Tom Ford Type",
    category: "Unisex",
    notes: "Rare Oud, Cardamom, Sandalwood & Vanilla",
    description: "Smoky, exotic woody blend crafted for special nights and formal occasions.",
    price5ml: 600,
    price10ml: 1000,
    badge: "Limited",
    image: "https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=600&q=80",
    inStock: true
  }
];

// ==========================================
// 3. CART, PAYMENT, DB & ORDER LOGIC
// ==========================================
let cart = [];
let orders = [];
let adminRole = sessionStorage.getItem("lasora_admin_role") || "";

try {
  cart = JSON.parse(localStorage.getItem("lasora_cart")) || [];
  orders = JSON.parse(localStorage.getItem("lasora_orders")) || [];
} catch (err) {
  cart = [];
  orders = [];
}

let selectedSizes = {};
let selectedPaymentMethod = "Cash on Delivery";

function initDefaultSizes() {
  PRODUCTS.forEach(p => {
    if (!selectedSizes[p.id]) {
      selectedSizes[p.id] = "5ml";
    }
  });
}

initDefaultSizes();

function isAdminLoggedIn() {
  return adminRole === "owner" || adminRole === "staff";
}

function hasSupabaseConfig() {
  return Boolean(STORE_CONFIG.supabaseUrl && STORE_CONFIG.supabaseAnonKey);
}

async function sbRequest(path, method = "GET", body = null) {
  const baseUrl = STORE_CONFIG.supabaseUrl.replace(/\/+$/, "");
  const headers = {
    apikey: STORE_CONFIG.supabaseAnonKey,
    Authorization: `Bearer ${STORE_CONFIG.supabaseAnonKey}`,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };

  const options = { method, headers };
  if (body !== null) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}/rest/v1/${path}`, options);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase error (${res.status}): ${errText}`);
  }
  return res.json();
}

function mapRowToProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    notes: row.notes,
    description: row.description,
    price5ml: Number(row.price_5ml),
    price10ml: Number(row.price_10ml),
    badge: row.badge || "Decant",
    image: row.image,
    inStock: row.in_stock !== false
  };
}

async function fetchProductsFromCloud() {
  if (!hasSupabaseConfig()) {
    initDefaultSizes();
    renderAdminProductsList();
    return;
  }

  try {
    const rows = await sbRequest("products?select=*&order=created_at.asc");
    if (Array.isArray(rows) && rows.length > 0) {
      PRODUCTS = rows.map(mapRowToProduct);
      initDefaultSizes();
    }
  } catch (err) {
    console.warn("Could not load products from Supabase, using default list:", err.message);
    initDefaultSizes();
  }
  renderAdminProductsList();
}

async function addDecantToDatabase(event) {
  event.preventDefault();
  if (adminRole !== "owner") {
    alert("Only the Owner can add new decants to the database.");
    return;
  }

  const name = document.getElementById("new-prod-name")?.value.trim() || "";
  const category = document.getElementById("new-prod-category")?.value || "Unisex";
  const notes = document.getElementById("new-prod-notes")?.value.trim() || "";
  const description = document.getElementById("new-prod-desc")?.value.trim() || "";
  const price5ml = Number(document.getElementById("new-prod-5ml")?.value || 0);
  const price10ml = Number(document.getElementById("new-prod-10ml")?.value || 0);
  const badge = document.getElementById("new-prod-badge")?.value.trim() || "New";
  const image =
    document.getElementById("new-prod-image")?.value.trim() ||
    "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=600&q=80";

  if (!name || !notes || !description || price5ml <= 0 || price10ml <= 0) {
    alert("Please fill in Name, Notes, Description, and valid 5ml / 10ml prices.");
    return;
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const newId = `lasora-${slug || "decant"}-${Math.floor(100 + Math.random() * 900)}`;

  const newProduct = {
    id: newId,
    name,
    category,
    notes,
    description,
    price5ml,
    price10ml,
    badge,
    image,
    inStock: true
  };

  if (hasSupabaseConfig()) {
    try {
      await sbRequest("products", "POST", [{
        id: newProduct.id,
        name: newProduct.name,
        category: newProduct.category,
        notes: newProduct.notes,
        description: newProduct.description,
        price_5ml: newProduct.price5ml,
        price_10ml: newProduct.price10ml,
        badge: newProduct.badge,
        image: newProduct.image,
        in_stock: true
      }]);
    } catch (err) {
      alert("Could not save decant to Supabase: " + err.message);
      return;
    }
  }

  PRODUCTS.push(newProduct);
  initDefaultSizes();
  renderAdminProductsList();
  event.target.reset();
  alert(`Added "${newProduct.name}" to the decants menu!`);
}

async function toggleDecantStock(productId) {
  if (adminRole !== "owner") {
    alert("Only the Owner can change stock status.");
    return;
  }

  const prod = PRODUCTS.find(p => p.id === productId);
  if (!prod) return;

  const nextStock = !prod.inStock;

  if (hasSupabaseConfig()) {
    try {
      await sbRequest(`products?id=eq.${encodeURIComponent(productId)}`, "PATCH", {
        in_stock: nextStock
      });
    } catch (err) {
      alert("Could not update stock status in Supabase: " + err.message);
      return;
    }
  }

  prod.inStock = nextStock;
  renderAdminProductsList();
}

function renderAdminProductsList() {
  const container = document.getElementById("admin-products-list");
  if (!container) return;

  container.innerHTML = PRODUCTS.map(p => `
    <div class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-900/80 border border-stone-800 flex-wrap">
      <div class="flex items-center gap-3">
        <img src="${p.image}" alt="${p.name}" class="w-12 h-12 rounded-lg object-cover" />
        <div>
          <h4 class="text-xs font-bold text-white">${p.name} <span class="text-stone-400 font-normal">(${p.category})</span></h4>
          <p class="text-[11px] text-[#d4af37]">5ml: ${STORE_CONFIG.currency} ${p.price5ml} • 10ml: ${STORE_CONFIG.currency} ${p.price10ml}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span class="text-[11px] px-2.5 py-0.5 rounded-full ${
          p.inStock
            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
            : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
        }">
          ${p.inStock ? "In Stock" : "Out of Stock"}
        </span>
        ${
          adminRole === "owner"
            ? `<button onclick="toggleDecantStock('${p.id}')" class="px-3 py-1 rounded-lg text-[11px] bg-stone-800 text-stone-200 hover:bg-stone-700 transition">Toggle Stock</button>`
            : ""
        }
      </div>
    </div>
  `).join("");
}

function mapRowToOrder(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone || "Not provided",
    customerEmail: row.customer_email || "",
    customerAddress: row.customer_address,
    paymentMethod: row.payment_method,
    channel: row.channel,
    grandTotal: Number(row.grand_total) || 0,
    status: row.status || "Pending",
    summaryText: row.summary_text
  };
}

function saveLocalOrdersOnly() {
  try {
    localStorage.setItem("lasora_orders", JSON.stringify(orders));
  } catch (err) {}
}

async function fetchOrdersFromCloud() {
  if (!hasSupabaseConfig()) {
    renderOrdersList();
    return;
  }

  try {
    const rows = await sbRequest("orders?select=*&order=created_at.desc");
    orders = rows.map(mapRowToOrder);
    saveLocalOrdersOnly();
    renderOrdersList();
  } catch (err) {
    console.warn("Could not load orders from Supabase, using local cache:", err.message);
    renderOrdersList();
  }
}

function saveCart() {
  try {
    localStorage.setItem("lasora_cart", JSON.stringify(cart));
  } catch (err) {}
  updateCartUI();
}

function clearCart() {
  cart = [];
  try {
    localStorage.removeItem("lasora_cart");
  } catch (err) {}
  updateCartUI();
}

function selectSize(productId, size) {
  selectedSizes[productId] = size;
  const product = PRODUCTS.find(p => p.id === productId);
  const priceEl = document.getElementById(`price-${productId}`);
  const btn5 = document.getElementById(`btn-5ml-${productId}`);
  const btn10 = document.getElementById(`btn-10ml-${productId}`);

  if (priceEl && product) {
    const activePrice = size === "5ml" ? product.price5ml : product.price10ml;
    priceEl.textContent = `${STORE_CONFIG.currency} ${activePrice.toLocaleString()}`;
  }

  if (btn5 && btn10) {
    if (size === "5ml") {
      btn5.className = "px-3 py-1 text-xs rounded-full bg-[#d4af37] text-black font-semibold transition";
      btn10.className = "px-3 py-1 text-xs rounded-full bg-stone-800 text-stone-300 hover:bg-stone-700 transition";
    } else {
      btn10.className = "px-3 py-1 text-xs rounded-full bg-[#d4af37] text-black font-semibold transition";
      btn5.className = "px-3 py-1 text-xs rounded-full bg-stone-800 text-stone-300 hover:bg-stone-700 transition";
    }
  }
}

function selectPaymentMethod(method) {
  selectedPaymentMethod = method;
  const radioInputs = document.querySelectorAll('input[name="payment-method"]');
  radioInputs.forEach(input => {
    input.checked = input.value === method;
  });
  updatePaymentNoteUI();
}

function getCartTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const delivery = cart.length > 0 ? STORE_CONFIG.deliveryFee : 0;
  const grandTotal = subtotal + delivery;

  return { subtotal, delivery, grandTotal };
}

function updatePaymentNoteUI() {
  const noteEl = document.getElementById("payment-info-box");
  if (!noteEl) return;

  const { grandTotal } = getCartTotals();

  if (cart.length === 0) {
    noteEl.innerHTML = `<p class="text-stone-400">Add items to your bag to view payment details.</p>`;
    return;
  }

  if (selectedPaymentMethod === "Cash on Delivery") {
    noteEl.innerHTML =
      `<p class="text-[#d4af37] font-semibold mb-1">Cash on Delivery (COD)</p>` +
      `<p class="text-stone-300">Pay when your parcel arrives: <strong>${STORE_CONFIG.currency} ${grandTotal.toLocaleString()}</strong></p>`;
  } else {
    noteEl.innerHTML =
      `<p class="text-[#d4af37] font-semibold mb-1">Bank Transfer</p>` +
      `<p class="text-stone-300 mb-1">Transfer Total: <strong>${STORE_CONFIG.currency} ${grandTotal.toLocaleString()}</strong></p>` +
      `<pre class="text-[11px] text-stone-300 whitespace-pre-wrap bg-stone-950 p-2.5 rounded-lg border border-stone-800">${STORE_CONFIG.bankDetails}</pre>`;
  }
}

function addToCart(productId) {
  const product = PRODUCTS.find(p => p.id === productId);
  if (!product) return;

  if (!product.inStock) {
    alert("Sorry, this decant is currently Out of Stock.");
    return;
  }

  const size = selectedSizes[productId] || "5ml";
  const price = size === "5ml" ? product.price5ml : product.price10ml;

  const existingIndex = cart.findIndex(item => item.id === productId && item.size === size);
  if (existingIndex > -1) {
    cart[existingIndex].qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      size: size,
      price: price,
      image: product.image,
      qty: 1
    });
  }

  saveCart();
  openCart();
}

function updateQty(index, delta) {
  cart[index].qty += delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }
  saveCart();
}

function renderProducts(containerId, filterCategory = "All", searchQuery = "", limit = null) {
  const container = document.getElementById(containerId);
  if (!container) return;

  let filtered = PRODUCTS.filter(p => {
    const matchesCat = filterCategory === "All" || p.category === filterCategory;
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.notes.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  if (limit) {
    filtered = filtered.slice(0, limit);
  }

  if (filtered.length === 0) {
    container.innerHTML = `<p class="col-span-full text-center text-stone-400 py-10">No decants found matching your search.</p>`;
    return;
  }

  container.innerHTML = filtered.map(product => {
    const currentSize = selectedSizes[product.id] || "5ml";
    const currentPrice = currentSize === "5ml" ? product.price5ml : product.price10ml;

    return `
      <div class="bg-[#151414] border border-stone-800/80 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#d4af37]/50 transition group">
        <div>
          <div class="relative h-60 overflow-hidden bg-stone-900">
            <img src="${product.image}" alt="${product.name}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
            <span class="absolute top-3 left-3 bg-black/75 backdrop-blur-md text-[#d4af37] text-[11px] uppercase tracking-wider px-3 py-1 rounded-full border border-[#d4af37]/30">
              ${product.badge}
            </span>
            <span class="absolute top-3 right-3 bg-stone-900/85 text-stone-300 text-[11px] px-2.5 py-1 rounded-full">
              ${product.category}
            </span>
          </div>
          <div class="p-5">
            <h3 class="text-2xl font-semibold text-white mb-1">${product.name}</h3>
            <p class="text-xs text-[#d4af37] mb-2">${product.notes}</p>
            <p class="text-xs text-stone-400 leading-relaxed mb-4">${product.description}</p>
          </div>
        </div>

        <div class="px-5 pb-5 pt-2 border-t border-stone-800/60">
          <div class="flex items-center justify-between mb-4">
            <div class="flex gap-2">
              <button id="btn-5ml-${product.id}" onclick="selectSize('${product.id}', '5ml')" class="px-3 py-1 text-xs rounded-full ${currentSize === '5ml' ? 'bg-[#d4af37] text-black font-semibold' : 'bg-stone-800 text-stone-300'} transition">
                5ml
              </button>
              <button id="btn-10ml-${product.id}" onclick="selectSize('${product.id}', '10ml')" class="px-3 py-1 text-xs rounded-full ${currentSize === '10ml' ? 'bg-[#d4af37] text-black font-semibold' : 'bg-stone-800 text-stone-300'} transition">
                10ml
              </button>
            </div>
            <span id="price-${product.id}" class="text-lg font-bold text-white">
              ${STORE_CONFIG.currency} ${currentPrice.toLocaleString()}
            </span>
          </div>

          ${
            product.inStock
              ? `<button onclick="addToCart('${product.id}')" class="w-full gold-btn py-2.5 rounded-xl text-sm tracking-wide">Add Decant to Bag</button>`
              : `<button disabled class="w-full py-2.5 rounded-xl text-xs font-semibold bg-stone-800 text-stone-500 cursor-not-allowed">Out of Stock</button>`
          }
        </div>
      </div>
    `;
  }).join("");
}

function updateCartUI() {
  const countBadges = document.querySelectorAll(".cart-count-badge");
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  countBadges.forEach(el => (el.textContent = totalItems));

  const cartItemsEl = document.getElementById("cart-items-list");
  const cartSubtotalEl = document.getElementById("cart-subtotal");
  if (!cartItemsEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<div class="text-center py-12 text-stone-400 text-sm">Your decant bag is empty.</div>`;
    if (cartSubtotalEl) cartSubtotalEl.textContent = `${STORE_CONFIG.currency} 0`;
    updatePaymentNoteUI();
    return;
  }

  cartItemsEl.innerHTML = cart.map((item, idx) => {
    return `
      <div class="flex items-center gap-3 bg-stone-900/70 p-3 rounded-xl border border-stone-800">
        <img src="${item.image}" alt="${item.name}" class="w-14 h-14 rounded-lg object-cover" />
        <div class="flex-1">
          <h4 class="text-sm font-semibold text-white">${item.name}</h4>
          <p class="text-xs text-[#d4af37]">Size: ${item.size} Decant • ${STORE_CONFIG.currency} ${item.price}</p>
          <div class="flex items-center gap-2 mt-2">
            <button onclick="updateQty(${idx}, -1)" class="w-6 h-6 rounded bg-stone-800 text-white text-xs">-</button>
            <span class="text-xs font-medium">${item.qty}</span>
            <button onclick="updateQty(${idx}, 1)" class="w-6 h-6 rounded bg-stone-800 text-white text-xs">+</button>
          </div>
        </div>
      </div>
    `;
  }).join("");

  const { grandTotal } = getCartTotals();
  if (cartSubtotalEl) {
    cartSubtotalEl.textContent = `${STORE_CONFIG.currency} ${grandTotal.toLocaleString()}`;
  }
  updatePaymentNoteUI();
}

function openCart() {
  const drawer = document.getElementById("cart-drawer");
  if (drawer) drawer.classList.remove("hidden");
  updatePaymentNoteUI();
}

function closeCart() {
  const drawer = document.getElementById("cart-drawer");
  if (drawer) drawer.classList.add("hidden");
}

function buildOrderSummary(orderId, customerName, customerAddress, customerPhone, customerEmail, paymentMethod, statusLabel = "Pending Confirmation") {
  let lines = [];
  cart.forEach((item, i) => {
    const lineTotal = item.price * item.qty;
    lines.push(`${i + 1}. ${item.name} (${item.size}) x ${item.qty} = ${STORE_CONFIG.currency} ${lineTotal}`);
  });

  const { subtotal, delivery, grandTotal } = getCartTotals();

  let paymentBreakdown = `Payment Method: ${paymentMethod}`;
  if (paymentMethod === "Bank Transfer") {
    paymentBreakdown += `\nBank Details:\n${STORE_CONFIG.bankDetails}`;
  }

  return {
    subtotal,
    grandTotal,
    textSummary:
      `${STORE_CONFIG.brandName} - Order #${orderId}\n` +
      `Status: ${statusLabel}\n` +
      `--------------------------------\n` +
      lines.join("\n") +
      `\n--------------------------------\n` +
      `Subtotal: ${STORE_CONFIG.currency} ${subtotal}\n` +
      `Delivery: ${STORE_CONFIG.currency} ${delivery}\n` +
      `Total: ${STORE_CONFIG.currency} ${grandTotal}\n` +
      `${paymentBreakdown}\n\n` +
      `Customer Name: ${customerName}\n` +
      `Phone: ${customerPhone}\n` +
      `Email: ${customerEmail || "Not provided"}\n` +
      `Address: ${customerAddress}`
  };
}

async function sendConfirmationEmailToCustomer(order) {
  if (!order.customerEmail) return;

  const ej = STORE_CONFIG.emailjs;
  if (!ej?.enabled || !ej.publicKey || !ej.serviceId || !ej.templateId) {
    console.log("EmailJS not enabled yet. Would send confirmation email to:", order.customerEmail);
    return;
  }

  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: ej.serviceId,
        template_id: ej.templateId,
        user_id: ej.publicKey,
        template_params: {
          to_email: order.customerEmail,
          customer_name: order.customerName,
          order_id: order.id,
          payment_method: order.paymentMethod,
          grand_total: `${STORE_CONFIG.currency} ${Number(order.grandTotal).toLocaleString()}`,
          order_summary: order.summaryText
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn("EmailJS error:", errText);
    }
  } catch (err) {
    console.warn("Failed to send confirmation email:", err.message);
  }
}

async function trackOrderById() {
  const input = document.getElementById("track-order-input");
  const resultBox = document.getElementById("track-order-result");
  if (!input || !resultBox) return;

  const queryId = input.value.trim().toUpperCase();
  if (!queryId) {
    resultBox.innerHTML = `<p class="text-xs text-amber-300">Please enter an Order ID (e.g., LSR-123456).</p>`;
    return;
  }

  resultBox.innerHTML = `<p class="text-xs text-stone-400">Checking order status...</p>`;

  let found = orders.find(o => o.id.toUpperCase() === queryId);

  if (hasSupabaseConfig()) {
    try {
      const rows = await sbRequest(`orders?id=eq.${encodeURIComponent(queryId)}&select=*`);
      if (rows && rows.length > 0) {
        found = mapRowToOrder(rows[0]);
      }
    } catch (err) {
      console.warn("Supabase track error:", err.message);
    }
  }

  if (!found) {
    resultBox.innerHTML = `<p class="text-xs text-rose-400">No order found with ID <strong>${queryId}</strong>.</p>`;
    return;
  }

  const isConfirmed = found.status === "Confirmed";
  resultBox.innerHTML = `
    <div class="p-3.5 rounded-xl bg-stone-950 border border-stone-800 space-y-1.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold text-[#d4af37]">#${found.id}</span>
        <span class="text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
          isConfirmed
            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
            : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
        }">
          ${isConfirmed ? "Order Confirmed" : "Pending Confirmation"}
        </span>
      </div>
      <p class="text-xs text-stone-300">Customer: <strong>${found.customerName}</strong> • Total: <strong>${STORE_CONFIG.currency} ${found.grandTotal.toLocaleString()}</strong></p>
      <p class="text-[11px] text-stone-400">Payment: ${found.paymentMethod} • Via ${found.channel}</p>
    </div>
  `;
}

function unlockAdminPanel() {
  const pinInput = document.getElementById("admin-pin-input");
  const errorEl = document.getElementById("admin-pin-error");
  if (!pinInput) return;

  const enteredPin = pinInput.value.trim();

  if (enteredPin === STORE_CONFIG.ownerPin) {
    adminRole = "owner";
  } else if (enteredPin === STORE_CONFIG.staffPin) {
    adminRole = "staff";
  } else {
    if (errorEl) errorEl.textContent = "Incorrect PIN. Please try again.";
    return;
  }

  sessionStorage.setItem("lasora_admin_role", adminRole);
  if (errorEl) errorEl.textContent = "";
  pinInput.value = "";
  syncAdminSectionVisibility();
  renderAdminProductsList();
  fetchOrdersFromCloud();
}

function lockAdminPanel() {
  adminRole = "";
  sessionStorage.removeItem("lasora_admin_role");
  syncAdminSectionVisibility();
}

function syncAdminSectionVisibility() {
  const loginBox = document.getElementById("admin-login-box");
  const dashboardBox = document.getElementById("admin-dashboard-box");
  const roleBadge = document.getElementById("admin-role-badge");
  const addDecantSection = document.getElementById("owner-add-decant-section");
  if (!loginBox || !dashboardBox) return;

  if (isAdminLoggedIn()) {
    loginBox.classList.add("hidden");
    dashboardBox.classList.remove("hidden");

    if (addDecantSection) {
      if (adminRole === "owner") {
        addDecantSection.classList.remove("hidden");
      } else {
        addDecantSection.classList.add("hidden");
      }
    }

    if (roleBadge) {
      if (adminRole === "owner") {
        roleBadge.textContent = "Owner Access (Full Control)";
        roleBadge.className = "text-[11px] px-3 py-1 rounded-full bg-[#d4af37]/20 text-[#d4af37] border border-[#d4af37]/40";
      } else {
        roleBadge.textContent = "Staff Access (Order Confirm Only)";
        roleBadge.className = "text-[11px] px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40";
      }
    }
  } else {
    loginBox.classList.remove("hidden");
    dashboardBox.classList.add("hidden");
  }
}

async function confirmOrderByAdmin(orderId) {
  if (!isAdminLoggedIn()) {
    alert("Please unlock the panel with your PIN first.");
    return;
  }

  const target = orders.find(o => o.id === orderId);
  if (!target) return;

  const updatedSummary = target.summaryText.replace(
    "Status: Pending Confirmation",
    "Status: Order Confirmed"
  );

  if (hasSupabaseConfig()) {
    try {
      await sbRequest(`orders?id=eq.${encodeURIComponent(orderId)}`, "PATCH", {
        status: "Confirmed",
        summary_text: updatedSummary
      });
    } catch (err) {
      alert("Could not update status in Supabase: " + err.message);
      return;
    }
  }

  target.status = "Confirmed";
  target.summaryText = updatedSummary;
  saveLocalOrdersOnly();
  renderOrdersList();

  await sendConfirmationEmailToCustomer(target);

  showOrderConfirmedModal(
    target.id,
    target.channel,
    target.paymentMethod,
    updatedSummary,
    target.grandTotal
  );
}

async function deleteOrderByOwner(orderId) {
  if (adminRole !== "owner") {
    alert("Only the Owner can delete orders.");
    return;
  }

  if (!confirm(`Delete order #${orderId}?`)) return;

  if (hasSupabaseConfig()) {
    try {
      await sbRequest(`orders?id=eq.${encodeURIComponent(orderId)}`, "DELETE");
    } catch (err) {
      alert("Could not delete order from Supabase: " + err.message);
      return;
    }
  }

  orders = orders.filter(o => o.id !== orderId);
  saveLocalOrdersOnly();
  renderOrdersList();
}

function renderOrdersList() {
  const listEl = document.getElementById("orders-history-list");
  if (!listEl) return;

  if (orders.length === 0) {
    listEl.innerHTML = `<p class="text-xs text-stone-400 text-center py-6">No orders found yet.</p>`;
    return;
  }

  listEl.innerHTML = orders.map(o => {
    const isConfirmed = o.status === "Confirmed";
    const deleteBtn =
      adminRole === "owner"
        ? `<button onclick="deleteOrderByOwner('${o.id}')" class="px-3 py-1.5 rounded-lg text-xs bg-stone-900 text-rose-400 border border-stone-800 hover:border-rose-500/40 transition">Delete</button>`
        : "";

    return `
      <div class="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <span class="text-xs font-bold text-[#d4af37]">#${o.id}</span>
            <span class="text-xs font-semibold text-white ml-2">${o.customerName}</span>
            <span class="text-[11px] text-stone-400 ml-2">(${o.customerPhone})</span>
          </div>
          <span class="text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
            isConfirmed
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
              : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
          }">
            ${isConfirmed ? "Order Confirmed" : "Pending"}
          </span>
        </div>
        <p class="text-[11px] text-stone-400">Address: ${o.customerAddress}${o.customerEmail ? ` • Email: ${o.customerEmail}` : ""}</p>
        <p class="text-[11px] text-stone-300">${o.paymentMethod} • Total: <strong class="text-[#d4af37]">${STORE_CONFIG.currency} ${o.grandTotal.toLocaleString()}</strong></p>
        <div class="flex items-center justify-between pt-1 gap-2 flex-wrap">
          <span class="text-[11px] text-stone-500">Via ${o.channel}</span>
          <div class="flex items-center gap-2">
            ${deleteBtn}
            ${
              !isConfirmed
                ? `<button onclick="confirmOrderByAdmin('${o.id}')" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-black hover:bg-emerald-400 transition">Confirm Order</button>`
                : `<button onclick="showOrderConfirmedModal('${o.id}', '${o.channel}', '${o.paymentMethod}', decodeURIComponent('${encodeURIComponent(o.summaryText)}'), ${o.grandTotal})" class="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-stone-800 text-[#d4af37] hover:bg-stone-700 transition">View Confirmed</button>`
            }
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function showOrderConfirmedModal(orderId, channelLabel, paymentMethod, summaryText, grandTotal) {
  const modal = document.getElementById("order-confirmed-modal");
  if (!modal) {
    alert(`Order #${orderId} Confirmed (${paymentMethod}) via ${channelLabel}! Total: ${STORE_CONFIG.currency} ${grandTotal}`);
    return;
  }

  document.getElementById("conf-order-id").textContent = `#${orderId}`;
  document.getElementById("conf-channel").textContent = channelLabel;
  document.getElementById("conf-payment").textContent = paymentMethod;
  document.getElementById("conf-total").textContent = `${STORE_CONFIG.currency} ${grandTotal.toLocaleString()}`;
  document.getElementById("conf-summary-box").textContent = summaryText;

  closeCart();
  modal.classList.remove("hidden");
}

function closeOrderConfirmedModal() {
  const modal = document.getElementById("order-confirmed-modal");
  if (modal) modal.classList.add("hidden");
}

async function placeOrder(channel) {
  if (cart.length === 0) {
    alert("Your bag is empty! Please add at least one decant first.");
    return;
  }

  const nameInput = document.getElementById("cust-name");
  const phoneInput = document.getElementById("cust-phone");
  const emailInput = document.getElementById("cust-email");
  const addressInput = document.getElementById("cust-address");

  const customerName = nameInput?.value.trim() || "";
  const customerPhone = phoneInput?.value.trim() || "";
  const customerEmail = emailInput?.value.trim() || "";
  const customerAddress = addressInput?.value.trim() || "";

  if (!customerName || !customerAddress) {
    alert("Please enter your Name and Delivery Address before placing the order.");
    return;
  }

  const orderId = "LSR-" + Math.floor(100000 + Math.random() * 900000);
  const { grandTotal } = getCartTotals();
  const channelText = channel === "whatsapp" ? "WhatsApp" : "Email";

  const summary = buildOrderSummary(
    orderId,
    customerName,
    customerAddress,
    customerPhone || "Not provided",
    customerEmail,
    selectedPaymentMethod,
    "Pending Confirmation"
  );

  const newOrder = {
    id: orderId,
    customerName,
    customerPhone: customerPhone || "Not provided",
    customerEmail,
    customerAddress,
    paymentMethod: selectedPaymentMethod,
    channel: channelText,
    grandTotal,
    status: "Pending",
    summaryText: summary.textSummary
  };

  if (hasSupabaseConfig()) {
    try {
      await sbRequest("orders", "POST", [{
        id: newOrder.id,
        customer_name: newOrder.customerName,
        customer_phone: newOrder.customerPhone,
        customer_email: newOrder.customerEmail || null,
        customer_address: newOrder.customerAddress,
        payment_method: newOrder.paymentMethod,
        channel: newOrder.channel,
        grand_total: newOrder.grandTotal,
        status: "Pending",
        summary_text: newOrder.summaryText
      }]);
    } catch (err) {
      alert("Could not save order to Supabase: " + err.message);
      return;
    }
  }

  orders.unshift(newOrder);
  saveLocalOrdersOnly();
  renderOrdersList();

  if (channel === "whatsapp") {
    const waUrl = `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${encodeURIComponent(summary.textSummary)}`;
    window.open(waUrl, "_blank");
  } else if (channel === "email") {
    const subject = encodeURIComponent(`New Decant Order ${orderId} (${selectedPaymentMethod}) - ${STORE_CONFIG.brandName}`);
    const body = encodeURIComponent(summary.textSummary);
    window.location.href = `mailto:${STORE_CONFIG.orderEmail}?subject=${subject}&body=${body}`;
  }

  clearCart();

  if (nameInput) nameInput.value = "";
  if (phoneInput) phoneInput.value = "";
  if (emailInput) emailInput.value = "";
  if (addressInput) addressInput.value = "";

  closeCart();
  alert(`Order #${orderId} placed via ${channelText}! Bag cleared. Save your Order ID (${orderId}) to track status until confirmed.`);
}

function toggleMobileMenu() {
  const menu = document.getElementById("mobile-menu");
  if (menu) menu.classList.toggle("hidden");
}

document.addEventListener("DOMContentLoaded", async () => {
  updateCartUI();
  syncAdminSectionVisibility();
  initDefaultSizes();

  await fetchProductsFromCloud();

  const featuredContainer = document.getElementById("featured-products");
  if (featuredContainer) {
    renderProducts("featured-products", "All", "", 3);
  }

  const shopContainer = document.getElementById("shop-products-grid");
  if (shopContainer) {
    const q = document.getElementById("search-input")?.value || "";
    const cat = typeof currentCategory !== "undefined" ? currentCategory : "All";
    renderProducts("shop-products-grid", cat, q);
  }

  fetchOrdersFromCloud();
});