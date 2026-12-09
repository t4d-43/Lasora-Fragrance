// JavaScript source code
// =========================================================
// LASORA FRAGRANCE - CUSTOMER AUTH & MY ORDERS MODULE
// =========================================================
(function () {
  const SESSION_KEY = "lasora_customer_session_v1";
  let currentCustomerUser = null;
  let authMode = "login";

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

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id && parsed.email ? parsed : null;
    } catch (_) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }

  function saveSession(sessionObj) {
    if (sessionObj) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }

  function updateNavButton() {
    const btn = document.getElementById("customer-auth-btn");
    if (!btn) return;
    btn.textContent = currentCustomerUser ? "My Orders" : "Login / My Orders";
  }

  window.getActiveCustomerUserId = function () {
    return currentCustomerUser && currentCustomerUser.id ? currentCustomerUser.id : null;
  };

  window.openCustomerPortal = function () {
    const modal = document.getElementById("customer-portal-modal");
    if (!modal) return;
    modal.classList.remove("hidden");

    if (currentCustomerUser && currentCustomerUser.id) {
      showOrdersView();
    } else {
      switchAuthTab("login");
      document.getElementById("customer-orders-view")?.classList.add("hidden");
      document.getElementById("customer-auth-view")?.classList.remove("hidden");
    }
  };

  window.closeCustomerPortal = function () {
    document.getElementById("customer-portal-modal")?.classList.add("hidden");
  };

  window.switchAuthTab = function (mode) {
    authMode = mode === "signup" ? "signup" : "login";
    const loginBtn = document.getElementById("tab-login-btn");
    const signupBtn = document.getElementById("tab-signup-btn");
    const nameWrap = document.getElementById("signup-name-wrap");
    const submitBtn = document.getElementById("cust-auth-submit");
    const errEl = document.getElementById("cust-auth-error");

    if (errEl) errEl.classList.add("hidden");

    if (authMode === "signup") {
      if (signupBtn) signupBtn.className = "flex-1 py-2 rounded-xl text-xs font-semibold bg-amber-400 text-black";
      if (loginBtn) loginBtn.className = "flex-1 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-zinc-300 border border-white/10";
      if (nameWrap) nameWrap.classList.remove("hidden");
      if (submitBtn) submitBtn.textContent = "Create Account";
    } else {
      if (loginBtn) loginBtn.className = "flex-1 py-2 rounded-xl text-xs font-semibold bg-amber-400 text-black";
      if (signupBtn) signupBtn.className = "flex-1 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-zinc-300 border border-white/10";
      if (nameWrap) nameWrap.classList.add("hidden");
      if (submitBtn) submitBtn.textContent = "Login";
    }
  };

  window.handleCustomerAuth = async function (event) {
    event.preventDefault();
    const { supabaseUrl, supabaseAnonKey } = getConfig();
    const email = (document.getElementById("cust-auth-email")?.value || "").trim();
    const password = document.getElementById("cust-auth-password")?.value || "";
    const fullName = (document.getElementById("cust-auth-name")?.value || "").trim();
    const errEl = document.getElementById("cust-auth-error");
    const submitBtn = document.getElementById("cust-auth-submit");

    if (errEl) errEl.classList.add("hidden");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Please wait...";
    }

    try {
      const endpoint =
        authMode === "signup"
          ? `${supabaseUrl}/auth/v1/signup`
          : `${supabaseUrl}/auth/v1/token?grant_type=password`;

      const payload =
        authMode === "signup"
          ? { email, password, data: { full_name: fullName } }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || data.error_description || data.message || "Authentication failed.");
      }

      const user = data.user || (data.id ? data : null);
      if (!user || !user.id) {
        throw new Error("Account created! Please login with your email and password.");
      }

      currentCustomerUser = {
        id: user.id,
        email: user.email || email,
        fullName: user.user_metadata?.full_name || fullName || "",
        accessToken: data.access_token || ""
      };

      saveSession(currentCustomerUser);
      updateNavButton();
      await showOrdersView();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Authentication failed.";
        errEl.classList.remove("hidden");
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = authMode === "signup" ? "Create Account" : "Login";
      }
    }
  };

  window.logoutCustomer = function () {
    currentCustomerUser = null;
    saveSession(null);
    updateNavButton();
    document.getElementById("customer-orders-view")?.classList.add("hidden");
    document.getElementById("customer-auth-view")?.classList.remove("hidden");
  };

  async function showOrdersView() {
    if (!currentCustomerUser || !currentCustomerUser.id) return;

    document.getElementById("customer-auth-view")?.classList.add("hidden");
    document.getElementById("customer-orders-view")?.classList.remove("hidden");

    const emailLabel = document.getElementById("cust-logged-email");
    if (emailLabel) emailLabel.textContent = currentCustomerUser.email;

    const listEl = document.getElementById("customer-orders-list");
    if (!listEl) return;
    listEl.innerHTML = `<p class="text-xs text-zinc-400">Loading your orders...</p>`;

    const { supabaseUrl, supabaseAnonKey, currency } = getConfig();

    try {
      const url = `${supabaseUrl}/rest/v1/orders?user_id=eq.${encodeURIComponent(currentCustomerUser.id)}&order=created_at.desc`;
      const res = await fetch(url, {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${currentCustomerUser.accessToken || supabaseAnonKey}`
        }
      });

      const orders = await res.json();
      if (!res.ok) throw new Error(orders.message || "Could not load your orders.");

      if (!Array.isArray(orders) || !orders.length) {
        listEl.innerHTML = `
          <div class="p-4 rounded-xl bg-zinc-900/80 border border-white/10 text-center">
            <p class="text-sm text-zinc-300 mb-1">No orders found for your account</p>
            <p class="text-xs text-zinc-500">Orders placed while logged in will appear here with live status.</p>
          </div>`;
        return;
      }

      listEl.innerHTML = orders
        .map((o) => {
          const statusText = String(o.status || "Pending");
          const isConfirmed = statusText.toLowerCase().includes("confirm");
          const badgeStyle = isConfirmed
            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
            : "bg-amber-500/20 text-amber-300 border-amber-500/30";

          return `
            <div class="p-4 rounded-xl bg-zinc-900 border border-white/10 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-white">#${String(o.id || "").replace(/^#+/, "")}</span>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyle}">${statusText}</span>
              </div>
              <pre class="text-xs text-zinc-300 whitespace-pre-wrap font-sans bg-black/40 p-2.5 rounded-lg">${o.summary_text || ""}</pre>
              <div class="flex items-center justify-between text-xs text-zinc-400 pt-1">
                <span>${o.payment_method || ""}</span>
                <span class="font-semibold text-amber-300">${currency} ${Number(o.grand_total || 0).toLocaleString()}</span>
              </div>
            </div>`;
        })
        .join("");
    } catch (err) {
      listEl.innerHTML = `<p class="text-xs text-rose-400">${err.message}</p>`;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    currentCustomerUser = loadSession();
    updateNavButton();
  });
})();