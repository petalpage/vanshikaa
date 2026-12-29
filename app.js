const IG_URL = "https://ig.me/m/_.petalpage.co._";
let pending = null;

function getCart() {
  try { return JSON.parse(localStorage.getItem("petalCart") || "[]"); }
  catch (e) { return []; }
}
function saveCart(cart) {
  localStorage.setItem("petalCart", JSON.stringify(cart));
  updateCount();
}
function updateCount() {
  const el = document.getElementById("cart-count");
  if (el) el.textContent = getCart().reduce((n, item) => n + (Number(item.qty) || 0), 0);
}
function imageFor(productIndex, variantIndex = 0) {
  const variants = PETAL_CATALOG[productIndex] || [];
  const variant = variants[Math.min(variantIndex, variants.length - 1)];
  return variant?.photos?.[0]?.[1] || "";
}
function getProductOptions(i) {
  const product = PETAL_PRODUCTS[i];
  const variants = PETAL_CATALOG[i] || [];
  if (product.selectionMode === "single") {
    const preferred = variants.findIndex(v => /both sides|both designs|set of|combo/i.test(v.label || v.name || ""));
    return [{ variantIndex: preferred >= 0 ? preferred : 0, variant: variants[preferred >= 0 ? preferred : 0] }].filter(x => x.variant);
  }
  return variants.map((variant, variantIndex) => ({ variant, variantIndex })).filter(({ variant }) => {
    const label = (variant.label || variant.name || "").toLowerCase();
    return !/^(all three|all four|set of \d+|both designs|both sides|we bare bears combo|fruit pack)/i.test(label);
  });
}
function money(value) { return "₹" + Number(value).toLocaleString("en-IN"); }
function productPriceLabel(product) {
  const p = product.pricing || {};
  if (p.bundle != null && p.single != null) return `${money(p.bundle)} combo · ${money(p.single)} each`;
  if (p.bundle != null) return `${money(p.bundle)} bundle`;
  if (p.single != null) return `${money(p.single)} each`;
  return "Price to be confirmed";
}
// Arrows and dots for products with more than one photo.
function addGalleryControls(gallery, track) {
  const make = (cls, label, text) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = text; b.setAttribute("aria-label", label);
    return b;
  };
  const prev = make("gallery-arrow prev", "Previous photo", "‹"), next = make("gallery-arrow next", "Next photo", "›");
  const dots = document.createElement("div"); dots.className = "gallery-dots";
  const step = () => track.clientWidth + 8;
  const current = () => Math.round(track.scrollLeft / step()) || 0;
  const go = n => track.scrollTo({ left: ((n + track.children.length) % track.children.length) * step(), behavior: "smooth" });
  const mark = () => [...dots.children].forEach((d, k) => d.classList.toggle("active", k === current()));
  const build = () => {
    const count = track.children.length;
    prev.hidden = next.hidden = dots.hidden = count < 2;
    dots.replaceChildren(...Array.from({ length: count }, (_, k) => {
      const d = make("", `Photo ${k + 1}`, ""); d.onclick = () => go(k); return d;
    }));
    track.scrollLeft = 0; mark();
  };
  prev.onclick = () => go(current() - 1);
  next.onclick = () => go(current() + 1);
  track.addEventListener("scroll", mark);
  new MutationObserver(build).observe(track, { childList: true });
  gallery.append(prev, next); gallery.after(dots);
  build();
}

function makeCard(i) {
  const p = PETAL_PRODUCTS[i], variants = PETAL_CATALOG[i] || [];
  const card = document.createElement("article");
  card.className = "card"; card.dataset.index = i; card.dataset.variant = 0;
  const gallery = document.createElement("div"); gallery.className = "gallery-shell";
  const track = document.createElement("div"); track.className = "gallery";
  // Sets with one group photo (bears, fruit) show every design in the same slider.
  const allInOne = variants.length > 1 && variants[0].photos.length === 1;
  (allInOne ? variants.flatMap(v => v.photos) : variants[0]?.photos || []).forEach(([label, src]) => {
    const img = document.createElement("img"); img.src = src; img.alt = p.title + " - " + label; track.append(img);
  });
  gallery.append(track); card.append(gallery); addGalleryControls(gallery, track);
  const h = document.createElement("h3"); h.textContent = p.title; card.append(h);
  const price = document.createElement("div"); price.className = "product-price"; price.textContent = productPriceLabel(p); card.append(price);
  const ul = document.createElement("ul");
  p.desc.forEach(d => { const li = document.createElement("li"); li.textContent = d; ul.append(li); });
  card.append(ul);
  if (variants.length > 1 && p.selectionMode !== "single") {
    const label = document.createElement("div"); label.className = "variant-label"; label.textContent = p.choose || "Available designs"; card.append(label);
    const row = document.createElement("div"); row.className = "variants";
    getProductOptions(i).forEach(({ variant, variantIndex }, optionIndex) => {
      const b = document.createElement("button"); b.className = "variant" + (optionIndex === 0 ? " active" : "");
      b.textContent = variant.label || variant.name;
      b.onclick = () => {
        card.dataset.variant = variantIndex;
        row.querySelectorAll("button").forEach(x => x.classList.remove("active"));
        b.classList.add("active");
        if (allInOne) { track.scrollTo({ left: variantIndex * (track.clientWidth + 8), behavior: "smooth" }); return; }
        track.innerHTML = "";
        (variant.photos || []).forEach(([photoLabel, src]) => {
          const img = document.createElement("img"); img.src = src; img.alt = p.title + " - " + photoLabel; track.append(img);
        });
      };
      row.append(b);
    });
    card.append(row);
  }
  const btn = document.createElement("button"); btn.className = "btn"; btn.textContent = "Add to cart";
  btn.onclick = () => openChoice(i, Number(card.dataset.variant));
  card.append(btn);
  return card;
}

function ensureChoiceUI() {
  if (!document.getElementById("choice-modal")) {
    if (!document.querySelector('link[href="selection.css"]')) {
      const css = document.createElement("link");
      css.rel = "stylesheet"; css.href = "selection.css";
      document.head.append(css);
    }
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<div id="choice-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="choice-title">
      <div class="modal choice-modal">
        <button class="close" aria-label="Close" onclick="closeChoice()">×</button>
        <h2 id="choice-title">Choose your items</h2>
        <p id="choice-copy">Select the designs you want.</p>
        <div id="choice-options" class="choice-options"></div>
        <div id="choice-price" class="choice-price">Select at least one item</div>
        <div class="modal-actions">
          <button id="choice-add" class="btn choice-add" type="button" onclick="addChoice()" disabled>Add selected items to cart</button>
          <button class="btn secondary" type="button" onclick="closeChoice()">Cancel</button>
        </div>
      </div>
    </div>`;
    document.body.append(wrapper.firstElementChild);
  }
}

function renderShop() {
  ensureChoiceUI();
  const grid = document.getElementById("product-grid");
  if (!grid) return;
  PETAL_PRODUCTS.forEach((_, i) => grid.append(makeCard(i)));
  updateCount();
}
function renderFeatured() {
  ensureChoiceUI();
  const grid = document.getElementById("featured");
  if (!grid) return;
  [0, 1, 2, 4].forEach(i => grid.append(makeCard(i)));
  updateCount();
}
function openChoice(i, preferredVariant = 0) {
  const product = PETAL_PRODUCTS[i], options = getProductOptions(i);
  if (!options.length) return;
  pending = { i, options };
  const host = document.getElementById("choice-options");
  host.innerHTML = "";
  options.forEach(({ variant, variantIndex }, optionIndex) => {
    const label = document.createElement("label"); label.className = "choice-option";
    const checkbox = document.createElement("input"); checkbox.type = "checkbox";
    checkbox.value = String(variantIndex);
    checkbox.checked = options.length === 1 || variantIndex === preferredVariant || (preferredVariant === 0 && optionIndex === 0);
    checkbox.addEventListener("change", updateChoicePrice);
    const img = document.createElement("img"); img.src = variant.photos?.[0]?.[1] || ""; img.alt = variant.label || variant.name;
    const copy = document.createElement("span"); copy.className = "choice-option-copy";
    const name = document.createElement("strong"); name.textContent = variant.label || variant.name;
    const hint = document.createElement("small"); hint.textContent = product.pricing?.single == null ? "Select this design" : money(product.pricing.single);
    copy.append(name, hint); label.append(checkbox, img, copy); host.append(label);
  });
  document.getElementById("choice-title").textContent = "Choose your items";
  document.getElementById("choice-copy").textContent = `Select the ${product.title} designs you want. You can choose more than one.`;
  updateChoicePrice();
  document.getElementById("choice-modal").classList.add("show");
}
function selectedChoiceIndexes() {
  return [...document.querySelectorAll("#choice-options input[type=checkbox]:checked")].map(el => Number(el.value));
}
function calculateSelection(i, selected) {
  const product = PETAL_PRODUCTS[i], pricing = product.pricing || {};
  const all = pending?.options?.map(x => x.variantIndex) || [];
  if (pricing.bundle != null && selected.length === all.length && all.every(n => selected.includes(n))) {
    return { total: pricing.bundle, isBundle: true };
  }
  if (pricing.single != null) return { total: pricing.single * selected.length, isBundle: false };
  return { total: null, isBundle: false };
}
function updateChoicePrice() {
  if (!pending) return;
  const selected = selectedChoiceIndexes();
  const result = calculateSelection(pending.i, selected);
  const el = document.getElementById("choice-price");
  if (!selected.length) el.textContent = "Select at least one item";
  else if (result.total == null) el.textContent = "Price: please confirm with the seller";
  else el.textContent = `Selected total: ${money(result.total)}${result.isBundle ? " · combo price" : ""}`;
  const add = document.getElementById("choice-add");
  if (add) add.disabled = selected.length === 0;
}
function closeChoice() {
  document.getElementById("choice-modal")?.classList.remove("show");
  pending = null;
}
function addChoice() {
  if (!pending) return;
  const { i, options } = pending, selected = selectedChoiceIndexes();
  if (!selected.length) return;
  const product = PETAL_PRODUCTS[i], pricing = product.pricing || {};
  const cart = getCart(), result = calculateSelection(i, selected);
  if (result.isBundle) {
    const key = `${i}-bundle`;
    const found = cart.find(x => x.key === key);
    if (found) found.qty += 1;
    else cart.push({
      key, product: i, variant: selected[0], name: product.title,
      variantName: product.bundleLabel || "Combo", qty: 1,
      image: imageFor(i, selected[0]), price: result.total, priceType: "bundle",
      selectedNames: selected.map(n => options.find(x => x.variantIndex === n)?.variant.label || options.find(x => x.variantIndex === n)?.variant.name || "")
    });
  } else {
    selected.forEach(n => {
      const option = options.find(x => x.variantIndex === n);
      const v = option?.variant;
      const key = `${i}-${n}`;
      const found = cart.find(x => x.key === key);
      if (found) found.qty += 1;
      else cart.push({
        key, product: i, variant: n, name: product.title,
        variantName: v?.label || v?.name || "Selected design", qty: 1,
        image: v?.photos?.[0]?.[1] || "", price: pricing.single ?? null, priceType: "single"
      });
    });
  }
  saveCart(cart); closeChoice();
  alert("Your selected item(s) have been added to the cart!");
}
function renderCart() {
  const host = document.getElementById("cart-items"), summary = document.getElementById("cart-summary");
  if (!host || !summary) return;
  const cart = getCart(); host.innerHTML = "";
  if (!cart.length) {
    host.innerHTML = '<div class="empty"><h2>Your cart is waiting for something lovely</h2><p class="muted">You have not added anything yet.</p><a class="btn" href="shop.html">Explore products</a></div>';
    summary.innerHTML = ""; updateCount(); return;
  }
  let total = 0, hasUnknown = false;
  cart.forEach((item, index) => {
    const row = document.createElement("div"); row.className = "cart-row";
    const img = document.createElement("img"); img.src = item.image || imageFor(item.product, item.variant || 0); img.alt = item.name; row.append(img);
    const info = document.createElement("div"); info.className = "info";
    const title = document.createElement("strong"); title.textContent = item.name;
    const detail = document.createElement("div"); detail.className = "muted";
    detail.textContent = `${item.variantName || "Selected design"} · Qty ${item.qty}`;
    const price = document.createElement("div"); price.className = "cart-item-price";
    if (item.price == null) { price.textContent = "Price to be confirmed"; hasUnknown = true; }
    else { price.textContent = `${money(item.price)} × ${item.qty} = ${money(item.price * item.qty)}`; total += item.price * item.qty; }
    detail.textContent = item.variantName || "Selected design";
    const stepper = document.createElement("div"); stepper.className = "qty";
    const step = (text, change, name) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.setAttribute("aria-label", name);
      b.disabled = item.qty + change < 1;
      b.onclick = () => { const next = getCart(); next[index].qty += change; saveCart(next); renderCart(); };
      return b;
    };
    const count = document.createElement("span"); count.textContent = item.qty;
    stepper.append(step("−", -1, "Decrease quantity"), count, step("+", 1, "Increase quantity"));
    info.append(title, detail, stepper, price); row.append(info);
    const remove = document.createElement("button"); remove.className = "remove"; remove.textContent = "Remove";
    remove.onclick = () => { const next = getCart(); next.splice(index, 1); saveCart(next); renderCart(); };
    row.append(remove); host.append(row);
  });
  summary.innerHTML = "";
  const totalLine = document.createElement("div"); totalLine.className = "total";
  totalLine.textContent = hasUnknown ? `Known subtotal: ${money(total)} · Some prices need confirmation` : `Total: ${money(total)}`;
  const actions = document.createElement("div"); actions.className = "cart-actions";
  actions.innerHTML = '<a class="btn secondary" href="shop.html">Continue shopping</a><button class="btn" type="button" onclick="checkout()">Checkout (Cash on Delivery)</button>';
  summary.append(totalLine, actions); updateCount();
}
function checkout() {
  const cart = getCart(); if (!cart.length) return;
  const lines = cart.map(x => `- ${x.name} — ${x.variantName} × ${x.qty}${x.price == null ? " · price to confirm" : ` @ ${money(x.price)} = ${money(x.price * x.qty)}`}`);
  const knownTotal = cart.reduce((sum, x) => sum + (x.price == null ? 0 : x.price * x.qty), 0);
  const unknown = cart.some(x => x.price == null);
  const totalLine = unknown ? `Known subtotal: ${money(knownTotal)} (please confirm remaining prices)` : `Total: ${money(knownTotal)}`;
  const message = `Hi! I would like to place an order from Petal Page:\n${lines.join("\n")}\n${totalLine}\nPlease share payment details.`;
  showOrder(message);
}
function showOrder(message) {
  document.getElementById("order-modal")?.remove();
  const modal = document.createElement("div"); modal.id = "order-modal"; modal.className = "modal-backdrop show";
  modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `<div class="modal choice-modal">
    <button class="close" type="button" aria-label="Close">×</button>
    <h2>Your order message</h2>
    <p><strong>1.</strong> Tap the button below to copy this message.<br><strong>2.</strong> In the Instagram chat, press and hold the message box, tap <strong>Paste</strong>, then <strong>Send</strong>.</p>
    <textarea class="order-text" readonly rows="9"></textarea>
    <p class="order-status" aria-live="polite"></p>
    <div class="modal-actions"><button class="btn order-go" type="button">Copy message &amp; open Instagram</button></div>
  </div>`;
  document.body.append(modal);
  const text = modal.querySelector("textarea"); text.value = message;
  modal.querySelector(".close").onclick = () => modal.remove();
  modal.querySelector(".order-go").onclick = () => {
    const status = modal.querySelector(".order-status");
    const failed = () => { text.focus(); text.select(); status.textContent = "Could not copy. Please copy the message above by hand."; };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(message).then(() => { status.textContent = "Copied ✓ Now paste it in the chat and send."; }, failed);
    else failed();
    window.open(IG_URL, "_blank", "noopener");
  };
}
document.addEventListener("DOMContentLoaded", updateCount);
