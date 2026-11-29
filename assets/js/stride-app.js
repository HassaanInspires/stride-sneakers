/* ==========================================================================
   STRIDE — Shopping Bag Store, Promo Code, Free-Shipping Progress & Checkout
   ========================================================================== */
(function () {
  "use strict";

  const BAG_KEY = "stride_bag_v1";
  const FREE_SHIP_THRESHOLD = 150;

  function loadState() {
    try {
      const raw = localStorage.getItem(BAG_KEY);
      if (!raw) return { items: [], promo: null };
      const parsed = JSON.parse(raw);
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        promo: parsed.promo || null
      };
    } catch {
      return { items: [], promo: null };
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
    renderBag(state);
  }

  window.StrideStore = {
    getState: loadState,
    addItem(item) {
      const state = loadState();
      const existing = state.items.find(
        (i) => i.id === item.id && i.colorway === item.colorway && i.size === item.size
      );
      if (existing) {
        existing.qty += item.qty || 1;
      } else {
        state.items.push(Object.assign({ qty: 1 }, item));
      }
      saveState(state);
      openDrawer("bagDrawer");
    },
    updateQty(idx, delta) {
      const state = loadState();
      if (!state.items[idx]) return;
      state.items[idx].qty += delta;
      if (state.items[idx].qty <= 0) {
        state.items.splice(idx, 1);
      }
      saveState(state);
    },
    removeItem(idx) {
      const state = loadState();
      state.items.splice(idx, 1);
      saveState(state);
    },
    applyPromo(code) {
      const clean = (code || "").trim().toUpperCase();
      const state = loadState();
      if (clean === "STRIDE10") {
        state.promo = { code: "STRIDE10", rate: 0.1 };
        saveState(state);
        return { ok: true, msg: "STRIDE10 applied — 10% off your order." };
      }
      return { ok: false, msg: "Code not recognized. Try STRIDE10 for 10% off." };
    },
    clearPromo() {
      const state = loadState();
      state.promo = null;
      saveState(state);
    },
    clearBag() {
      saveState({ items: [], promo: null });
    }
  };

  function openDrawer(id) {
    document.getElementById("drawerBackdrop")?.classList.add("is-open");
    document.getElementById(id)?.classList.add("is-open");
  }

  function closeDrawers() {
    document.getElementById("drawerBackdrop")?.classList.remove("is-open");
    document.querySelectorAll(".side-drawer").forEach((d) => d.classList.remove("is-open"));
  }

  window.openStrideDrawer = openDrawer;

  function renderBag(state) {
    const count = state.items.reduce((sum, i) => sum + i.qty, 0);
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = String(count);
    });

    const listEl = document.getElementById("bagItemsList");
    const shipText = document.getElementById("bagShipText");
    const shipFill = document.getElementById("bagShipFill");
    const subEl = document.getElementById("bagSubtotal");
    const discRow = document.getElementById("bagDiscountRow");
    const discEl = document.getElementById("bagDiscountVal");
    const totalEl = document.getElementById("bagTotal");
    if (!listEl) return;

    const subtotal = state.items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const pct = Math.min(100, Math.round((subtotal / FREE_SHIP_THRESHOLD) * 100));

    if (shipFill) {
      shipFill.style.width = `${pct}%`;
      shipFill.style.backgroundColor = subtotal >= FREE_SHIP_THRESHOLD ? "var(--success)" : "var(--ink-primary)";
    }
    if (shipText) {
      if (subtotal >= FREE_SHIP_THRESHOLD) {
        shipText.innerHTML = `<span style="color:var(--success); font-weight:600;">Unlocked: Free Express Shipping</span>`;
      } else {
        const rem = (FREE_SHIP_THRESHOLD - subtotal).toFixed(0);
        shipText.textContent = `Add $${rem} more for Free Express Shipping`;
      }
    }

    if (!state.items.length) {
      listEl.innerHTML = `<p style="padding-block:2rem; color:var(--ink-secondary); font-size:0.92rem;">Your bag is empty. Add a pair of sneakers or streetwear to get started.</p>`;
    } else {
      listEl.innerHTML = state.items
        .map(
          (item, idx) => `
          <div style="display:flex; gap:0.85rem; padding-block:1rem; border-bottom:1px solid var(--border-hairline); align-items:center;">
            <img src="${item.img}" alt="${item.name}" width="72" height="72" style="width:72px; height:72px; object-fit:cover; border-radius:12px; background:var(--surface-gray);">
            <div style="flex:1; min-width:0;">
              <div style="font-weight:700; font-size:0.95rem;">${item.name}</div>
              <div style="font-size:0.8rem; color:var(--ink-secondary);">${item.colorway} · ${item.size}</div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-top:0.5rem;">
                <div class="qty-stepper">
                  <button type="button" class="qty-btn" data-qty-idx="${idx}" data-qty-delta="-1" aria-label="Decrease quantity">−</button>
                  <span class="t-num" style="padding-inline:0.5rem; font-size:0.85rem; font-weight:600;">${item.qty}</span>
                  <button type="button" class="qty-btn" data-qty-idx="${idx}" data-qty-delta="1" aria-label="Increase quantity">+</button>
                </div>
                <span class="t-num" style="font-weight:700;">$${(item.price * item.qty).toFixed(0)}</span>
              </div>
            </div>
          </div>`
        )
        .join("");

      listEl.querySelectorAll("[data-qty-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          window.StrideStore.updateQty(
            Number(btn.getAttribute("data-qty-idx")),
            Number(btn.getAttribute("data-qty-delta"))
          );
        });
      });
    }

    const shipRowEl = document.getElementById("bagShippingVal");
    const discount = state.promo ? subtotal * state.promo.rate : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const shippingFee = state.items.length === 0 ? 0 : subtotal >= FREE_SHIP_THRESHOLD ? 0 : 12;
    const total = afterDiscount + shippingFee;

    if (subEl) subEl.textContent = `$${subtotal.toFixed(2)}`;
    if (shipRowEl) {
      shipRowEl.textContent = state.items.length === 0 ? "$0.00" : shippingFee === 0 ? "FREE" : `$${shippingFee.toFixed(2)}`;
      shipRowEl.style.color = shippingFee === 0 && state.items.length > 0 ? "var(--success)" : "var(--ink-primary)";
    }
    if (discRow && discEl) {
      discRow.style.display = discount > 0 ? "flex" : "none";
      discEl.textContent = `-$${discount.toFixed(2)} (${state.promo?.code || ""})`;
    }
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderBag(loadState());

    document.querySelectorAll("[data-open-bag]").forEach((btn) => {
      btn.addEventListener("click", () => openDrawer("bagDrawer"));
    });
    document.getElementById("drawerBackdrop")?.addEventListener("click", closeDrawers);
    document.querySelectorAll("[data-close-drawer]").forEach((btn) => {
      btn.addEventListener("click", closeDrawers);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawers();
        const mob = document.getElementById("mobileDrawer");
        const mobToggle = document.querySelector("[data-mobile-menu]");
        if (mob?.classList.contains("is-open")) {
          mob.classList.remove("is-open");
          mobToggle?.setAttribute("aria-expanded", "false");
          if (mobToggle) mobToggle.textContent = "Menu";
        }
      }
    });

    // Mobile Menu
    const mobBtn = document.querySelector("[data-mobile-menu]");
    const mobDrawer = document.getElementById("mobileDrawer");
    if (mobBtn && mobDrawer) {
      mobBtn.addEventListener("click", () => {
        const open = mobDrawer.classList.toggle("is-open");
        mobBtn.setAttribute("aria-expanded", open ? "true" : "false");
        mobBtn.textContent = open ? "Close" : "Menu";
      });
    }

    // Promo Code
    document.getElementById("bagPromoBtn")?.addEventListener("click", () => {
      const code = document.getElementById("bagPromoInput")?.value || "";
      const res = window.StrideStore.applyPromo(code);
      const msg = document.getElementById("bagPromoMsg");
      if (msg) {
        msg.style.display = "block";
        msg.style.color = res.ok ? "var(--success)" : "var(--signal)";
        msg.textContent = res.msg;
      }
    });

    // Bag Checkout Validation & Confirmation
    document.getElementById("bagCheckoutForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const state = loadState();
      const status = document.getElementById("bagCheckoutMsg");
      if (!state.items.length) {
        if (status) {
          status.style.display = "block";
          status.style.color = "var(--signal)";
          status.textContent = "Your bag is empty. Add an item before checking out.";
        }
        return;
      }

      const nameEl = document.getElementById("chkName");
      const emailEl = document.getElementById("chkEmail");
      const addrEl = document.getElementById("chkAddress");
      const name = nameEl?.value.trim() || "";
      const email = emailEl?.value.trim() || "";
      const addr = addrEl?.value.trim() || "";

      const nameBad = name.length < 2;
      const emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
      const addrBad = addr.length < 5;

      nameEl?.setAttribute("aria-invalid", nameBad ? "true" : "false");
      emailEl?.setAttribute("aria-invalid", emailBad ? "true" : "false");
      addrEl?.setAttribute("aria-invalid", addrBad ? "true" : "false");

      if (nameBad || emailBad || addrBad) {
        if (status) {
          status.style.display = "block";
          status.style.color = "var(--signal)";
          status.textContent = "Please enter your full name, valid email, and delivery address.";
        }
        e.target.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }

      const ref = `STR-${Math.floor(10000 + Math.random() * 90000)}`;
      window.StrideStore.clearBag();
      e.target.reset();
      if (status) {
        status.style.display = "block";
        status.style.color = "var(--success)";
        status.textContent = `Order #${ref} confirmed for ${name}. Dispatching within 24 hours to ${addr}. Confirmation sent to ${email}.`;
      }
    });

    // FAQ Accordions
    document.querySelectorAll(".faq-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const row = btn.closest(".faq-row");
        const open = row.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        const icon = btn.querySelector("[data-faq-icon]");
        if (icon) icon.textContent = open ? "−" : "+";
      });
    });

    // Smooth Scroll (Lenis)
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof window.Lenis === "function") {
      const lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, syncTouch: false });
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }
  });
})();
