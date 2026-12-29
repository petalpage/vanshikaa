const db = supabase.createClient(SB_URL, SB_KEY), app = document.getElementById("app"), here = location.href.split(/[?#]/)[0];
const want = location.hash === "#checkout"; let recovering = location.hash.includes("type=recovery"), user, editing = null;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = id => document.getElementById(id), val = id => $(id).value.trim();
const btn = (t, a) => `<button class="btn" data-a="${a}">${t}</button>`;
const STAGES = ["Order Received","Order Accepted","Making Your Order","Quality Check","Packaging","Ready for Delivery","Out for Delivery","Delivered"];
const PAY = { awaiting: "Awaiting COD Collection", collected: "Payment Collected", issue: "Payment Issue" };
const FIELDS = { label: "Label (Home, School)", full_name: "Full name", phone: "Phone", house: "House / flat no.", street: "Street and area", city: "City", state: "State", pin: "PIN code", landmark: "Landmark (optional)", instructions: "Delivery instructions (optional)" };
const must = r => { if (r.error) throw r.error; return r.data; };

function loginView() {
  app.innerHTML = `<div class="box"><h2>Sign in</h2><input id="nm" placeholder="Full name (new accounts)"><input id="em" type="email" placeholder="Email"><input id="pw" type="password" placeholder="Password"><input id="pw2" type="password" placeholder="Confirm password (new accounts)">${btn("Sign in","in")}${btn("Create account","up")}${btn("Continue with Google","google")}${btn("Forgot password","forgot")}</div>`;
}
async function view() {
  if (!user) return loginView();
  if (recovering) return app.innerHTML = `<div class="box"><h2>New password</h2><input id="pw" type="password">${btn("Save password","newpw")}</div>`;
  await loadLive();
  const [addr, orders, set, prods] = (await Promise.all([db.from("addresses").select(), db.from("orders").select("*,order_items(*),tracking_history(*),cancellations(*)").eq("user_id", user.id).order("ticket", { ascending: false }), db.from("settings").select().single(), db.from("products").select()])).map(must);
  view.addr = addr;
  let missing = false, sub = 0;
  view.items = getCart().map(c => {
    const sku = c.priceType === "bundle" ? PETAL_PRODUCTS[c.product].title + "|__bundle__" : stockKey(c.product, c.variant);
    const p = prods.find(x => x.sku === sku && x.available);
    if (p) sub += p.price * c.qty; else missing = true;
    return { sku, qty: c.qty, line: `<li>${esc(c.name)} (${esc(c.variantName)}) × ${c.qty}: ${p ? money(p.price) + " each" : "<b>unavailable online</b>"}</li>` };
  });
  const fee = set.delivery_charge, disc = orders.length ? 0 : Math.min(5, fee), a = addr.find(x => x.id === editing) || {};
  app.innerHTML = `<div class="box"><b>${esc(user.user_metadata.full_name)}</b><br>${esc(user.email)} ${btn("Log out","out")}</div>
  <div class="box"><h2>Checkout</h2>${view.items.length ? `<ul>${view.items.map(i => i.line).join("")}</ul><p>Subtotal ${money(sub)}<br>Delivery ${fee ? money(fee) : "Free"}${disc ? `<br>First-order discount −${money(disc)}` : ""}<br><b>Total ${money(sub + fee - disc)}</b><br>Payment: Cash on Delivery</p><select id="ad">${addr.map(x => `<option value="${x.id}">${esc([x.label, x.full_name, x.phone, x.house, x.street, x.city, x.state, x.pin].join(", "))}</option>`).join("")}</select>${missing ? "Remove unavailable items from your cart, or message us on Instagram." : addr.length ? btn("Confirm order","order") : "Add an address below first."}` : "Your cart is empty."}</div>
  <div class="box"><h2>Addresses</h2>${addr.map(x => `<p>${esc(x.label)}: ${esc(x.house)}, ${esc(x.city)} ${btn("Edit","edit:" + x.id)}${btn("Delete","del:" + x.id)}</p>`).join("")}${Object.entries(FIELDS).map(([k, t]) => `<input id="f_${k}" placeholder="${t}" value="${esc(a[k])}">`).join("")}${btn("Save address","save")}</div>
  <h2>My orders</h2>${orders.map(o => { const c = o.cancellations.at(-1); return `<div class="box"><b>#${String(o.ticket).padStart(3, "0")}</b> · ${money(o.total)} · ${new Date(o.created_at).toLocaleString()}<br>${o.order_items.map(i => `${esc(i.title)} × ${i.qty}`).join(", ")}<br><b>${o.cancelled ? "Cancelled" : STAGES[o.stage - 1]}</b> · ${PAY[o.payment_status]}<ul>${o.tracking_history.sort((x, y) => x.id - y.id).map(h => `<li>${STAGES[h.stage - 1]}: ${new Date(h.at).toLocaleString()}</li>`).join("")}</ul>${c ? `Cancellation request: ${c.status}` : ""}${!o.cancelled && o.stage < 7 && c?.status !== "pending" ? btn("Request cancellation","cancel:" + o.id) + `<input id="r_${o.id}" placeholder="Reason for cancelling">` : ""}</div>`; }).join("") || "No orders yet."}`;
}
const safeView = () => view().catch(e => app.textContent = "Could not load: " + e.message);

app.onclick = async e => {
  const [a, id] = (e.target.dataset.a || "").split(":"); if (!a) return;
  e.target.disabled = true;
  try {
    if (a === "in") must(await db.auth.signInWithPassword({ email: val("em"), password: $("pw").value }));
    if (a === "up") {
      if (!val("nm") || $("pw").value !== $("pw2").value) throw Error("Enter your name and matching passwords");
      const d = must(await db.auth.signUp({ email: val("em"), password: $("pw").value, options: { data: { full_name: val("nm") }, emailRedirectTo: here } }));
      alert(d.user?.identities?.length === 0 ? "This email may already have an account. Please sign in." : "Check your email to verify your account.");
    }
    if (a === "google") must(await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: here } }));
    if (a === "forgot") { must(await db.auth.resetPasswordForEmail(val("em"), { redirectTo: here })); alert("If that account exists, a reset link has been sent."); }
    if (a === "newpw") { must(await db.auth.updateUser({ password: $("pw").value })); recovering = false; alert("Password changed"); }
    if (a === "out") await db.auth.signOut();
    if (a === "save") { const row = Object.fromEntries(Object.keys(FIELDS).map(k => [k, val("f_" + k) || null])); must(await (editing ? db.from("addresses").update(row).eq("id", editing) : db.from("addresses").insert(row))); editing = null; }
    if (a === "edit") editing = id;
    if (a === "del" && confirm("Delete this address?")) must(await db.from("addresses").delete().eq("id", id));
    if (a === "order" && confirm("Place this Cash on Delivery order?")) {
      const req = sessionStorage.req ||= crypto.randomUUID();
      const t = must(await db.rpc("place_order", { p_request: req, p_address: val("ad"), p_items: view.items.map(({ sku, qty }) => ({ sku, qty })) }));
      sessionStorage.removeItem("req"); saveCart([]); alert("Order placed! Ticket #" + String(t).padStart(3, "0"));
    }
    if (a === "cancel") must(await db.rpc("request_cancel", { p_order: id, p_reason: val("r_" + id) }));
    if (user) await safeView();
  } catch (err) { alert(err.message); }
  e.target.disabled = false;
};
db.auth.onAuthStateChange((ev, s) => setTimeout(() => {
  if (ev === "PASSWORD_RECOVERY") recovering = true;
  const changed = user?.id !== s?.user?.id; user = s?.user;
  if (ev === "INITIAL_SESSION" || ev === "PASSWORD_RECOVERY" || changed) safeView().then(() => want && scrollTo(0, 0));
}));
db.channel("mine").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => user && safeView()).on("postgres_changes", { event: "*", schema: "public", table: "cancellations" }, () => user && safeView()).subscribe();
