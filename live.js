// Adds new items and stock levels from store.json to the shop.
const STOCK = {};
function stockKey(i, n) {
  const p = PETAL_PRODUCTS[i], v = (PETAL_CATALOG[i] || [])[n] || {};
  return p.stockId || `${p.title}|${v.label || v.name || ""}`;
}
function stockLeft(i, n) {
  const s = STOCK[stockKey(i, n)];
  if (!s) return Infinity;
  if (!s.available) return 0;
  return s.qty == null ? Infinity : s.qty;
}
function addItem(item) {
  PETAL_PRODUCTS.push({ title: item.title, desc: item.description, choose: "", pricing: { single: Number(item.price) },
    stockId: `item-${item.id}`, hidden: item.hidden });
  PETAL_CATALOG.push([{ name: item.title, photos: item.photos.map((src, k) => [`Photo ${k + 1}`, src]) }]);
}
function applyStore(store) {
  Object.assign(STOCK, store.stock);
  store.items.forEach(addItem);
}
async function loadLive() {
  try {
    const r = await fetch(`store.json?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (r.ok) applyStore(await r.json());
  } catch (e) { console.warn("Live stock unavailable", e); }
}

const baseCard = makeCard;
makeCard = function (i) {
  const card = baseCard(i), options = getProductOptions(i);
  if (PETAL_PRODUCTS[i].hidden) card.style.display = "none";
  if (options.length && options.every(o => stockLeft(i, o.variantIndex) === 0)) {
    const b = card.querySelector(".btn");
    b.textContent = "Out of stock"; b.disabled = true; b.style.opacity = .5;
  }
  return card;
};
const baseChoice = openChoice;
openChoice = function (i, preferred) {
  baseChoice(i, preferred);
  document.querySelectorAll("#choice-options input").forEach(box => {
    const left = stockLeft(i, Number(box.value)), hint = box.parentElement.querySelector("small");
    if (left === 0) { box.checked = false; box.disabled = true; hint.textContent = "Out of stock"; }
    else if (left !== Infinity) hint.textContent += ` · ${left} left`;
  });
  updateChoicePrice();
};
const baseSave = saveCart;
saveCart = function (cart) {
  const used = {};
  let trimmed = false;
  const kept = cart.filter(item => {
    if (!PETAL_PRODUCTS[item.product]) return true;
    const ns = item.priceType === "bundle" ? getProductOptions(item.product).map(o => o.variantIndex) : [item.variant];
    const max = Math.min(...ns.map(n => stockLeft(item.product, n) - (used[stockKey(item.product, n)] || 0)));
    if (item.qty > max) { item.qty = Math.max(max, 0); trimmed = true; }
    ns.forEach(n => used[stockKey(item.product, n)] = (used[stockKey(item.product, n)] || 0) + item.qty);
    return item.qty > 0;
  });
  baseSave(kept);
  if (trimmed) alert("Some items are limited, so your cart was set to the available quantity.");
};

// Live availability from the database
const storeLoad = loadLive;
loadLive = async function () {
  await storeLoad();
  try {
    const r = await fetch(`${SB_URL}/rest/v1/products?select=sku,available,stock`, { headers: { apikey: SB_KEY } });
    if (r.ok) (await r.json()).forEach(p => STOCK[p.sku] = { available: p.available, qty: p.stock });
  } catch (e) { console.warn(e); }
};
checkout = () => { location.href = "account.html#checkout"; };
