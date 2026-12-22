import "./style.css";
import { origins, products as seedProducts, seedOrders, stations } from "./pdv/data";
import type { Order, Origin, Product, StationId } from "./pdv/data";

type View = "pdv" | "cozinha" | "pedidos" | "delivery" | "mesas" | "cardapio" | "loja" | "estoque" | "financeiro" | "clientes" | "feedbacks" | "gerencia" | "ajustes";
type Tab = "novo" | "pedidos" | "finalizados";

interface Table { id: number; customer?: string; people: number; openedAt?: number; totalCents: number }
interface Customer { id: string; name: string; email: string; phone: string; cpf: string; cashbackCents: number; top: string }
interface Stock { id: string; name: string; qty: number; unit: string; min: number }
interface Finance { id: string; label: string; cents: number; kind: "entrada" | "saida"; when: string }
interface Feedback { id: string; name: string; stars: number; text: string }
interface Settings { brand: string; color: string; cashbackPct: number; payCounter: boolean; payCard: boolean; payPix: boolean; pixKey: string; feedbackEmail: string }

interface State {
  orders: Order[]; products: Product[]; tables: Table[]; customers: Customer[];
  stock: Stock[]; finance: Finance[]; feedbacks: Feedback[]; settings: Settings;
  notifications: string[]; seq: number;
}

const seedState = (): State => ({
  orders: seedOrders(),
  products: seedProducts.map((p) => ({ ...p })),
  tables: Array.from({ length: 12 }, (_, i) => {
    const busy: Record<number, Partial<Table>> = {
      2: { customer: "Patricia", people: 1, totalCents: 3090, openedAt: Date.now() - 24 * 60000 },
      4: { customer: "Pamela", people: 2, totalCents: 10170, openedAt: Date.now() - 38 * 60000 },
      7: { customer: "Maria Clara", people: 1, totalCents: 5460, openedAt: Date.now() - 16 * 60000 },
      9: { customer: "Carol", people: 3, totalCents: 13800, openedAt: Date.now() - 55 * 60000 },
    };
    return { id: i + 1, people: 0, totalCents: 0, ...busy[i + 1] };
  }),
  customers: [
    { id: "c1", name: "Maria Clara", email: "maria@exemplo.com", phone: "(34) 90000-0001", cpf: "***.***.***-01", cashbackCents: 1240, top: "Croissant de Parma" },
    { id: "c2", name: "Laura", email: "laura@exemplo.com", phone: "(34) 90000-0002", cpf: "***.***.***-02", cashbackCents: 560, top: "Cappuccino da Casa" },
  ],
  stock: [
    { id: "s1", name: "Farinha de trigo", qty: 18, unit: "kg", min: 10 },
    { id: "s2", name: "Café em grãos", qty: 4, unit: "kg", min: 5 },
    { id: "s3", name: "Leite", qty: 22, unit: "L", min: 12 },
    { id: "s4", name: "Chocolate", qty: 3, unit: "kg", min: 4 },
  ],
  finance: [
    { id: "f1", label: "Vendas do dia, balcão", cents: 48620, kind: "entrada", when: "Hoje" },
    { id: "f2", label: "Delivery iFood", cents: 21340, kind: "entrada", when: "Hoje" },
    { id: "f3", label: "Compra de insumos", cents: -18900, kind: "saida", when: "Ontem" },
  ],
  feedbacks: [
    { id: "fb1", name: "Cliente exemplo", stars: 5, text: "Atendimento rápido e croissant ótimo." },
    { id: "fb2", name: "Visitante exemplo", stars: 4, text: "Ambiente limpo, voltarei." },
  ],
  settings: { brand: "Sabor e Brasa", color: "#0f766e", cashbackPct: 5, payCounter: true, payCard: true, payPix: true, pixKey: "loja@exemplo.com", feedbackEmail: "contato@exemplo.com" },
  notifications: [],
  seq: 1048,
});

const KEY = "erp-restaurante-v2";
let state: State = load();
let view: View = "pdv";
let station: StationId = (localStorage.getItem("erp-station") as StationId) || "atendimento";
let tab: Tab = "pedidos";
let originFilter: Origin | "Todas" = "Todas";
let search = "";
let cart = new Map<string, number>();
let newOrigin: Origin = "Mesa";
let role: "atendente" | "gerente" = "gerente";

function load(): State {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...seedState(), ...JSON.parse(raw) }; } catch { /* usa exemplo */ }
  return seedState();
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
const money = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const orderTotal = (o: Order) => o.items.reduce((a, i) => a + i.qty * i.priceCents, 0);
const elapsed = (t: number) => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}min ${String(s % 60).padStart(2, "0")}s`; };

const nav: { id: View; label: string; manager?: boolean }[] = [
  { id: "pdv", label: "PDV" }, { id: "cozinha", label: "Cozinha" }, { id: "pedidos", label: "Pedidos" },
  { id: "delivery", label: "Delivery" }, { id: "mesas", label: "Mesas e balcão" }, { id: "cardapio", label: "Cardápio" },
  { id: "loja", label: "Loja do cliente" }, { id: "clientes", label: "Clientes e VIP" }, { id: "feedbacks", label: "Feedbacks" },
  { id: "estoque", label: "Estoque", manager: true }, { id: "financeiro", label: "Financeiro", manager: true },
  { id: "gerencia", label: "Gerência", manager: true }, { id: "ajustes", label: "Marca e ajustes", manager: true },
];

function orderCard(o: Order, actions = true): string {
  const done = o.items.filter((i) => i.done).length;
  const pct = o.items.length ? Math.round((done / o.items.length) * 100) : 0;
  return `<article class="card">
    <header><strong>${o.code}</strong><span class="badge ${o.status}">${o.status === "novo" ? "Novo" : o.status === "em_preparo" ? "Em preparo" : "Finalizado"}</span>
    <span class="timer" data-timer="${o.createdAt}">${elapsed(o.createdAt)}</span></header>
    <p class="muted">${esc(o.table ?? o.origin)} · ${esc(o.customer)} · ${o.origin}</p>
    <ul class="items">${o.items.map((i, idx) => `<li><label><input type="checkbox" data-check="${o.id}:${idx}" ${i.done ? "checked" : ""} ${o.status === "finalizado" ? "disabled" : ""}/> ${i.qty}x ${esc(i.name)} ${i.paused ? '<span class="paused">pausado</span>' : ""}</label><span>${money(i.qty * i.priceCents)}</span>${i.note ? `<small>${esc(i.note)}</small>` : ""}</li>`).join("")}</ul>
    <div class="progress"><span style="width:${pct}%"></span></div>
    <footer><strong>${money(orderTotal(o))}</strong><span class="muted">${done}/${o.items.length} itens</span></footer>
    ${actions && o.status !== "finalizado" ? `<div class="actions">
      ${o.status === "novo" ? `<button class="primary big" data-accept="${o.id}">Aceitar pedido</button>` : ""}
      <button class="finish big" data-finish="${o.id}">Finalizar pedido</button></div>` : ""}
  </article>`;
}

function pdvView(): string {
  const mine = state.orders.filter((o) => o.station === station);
  const active = mine.filter((o) => o.status !== "finalizado");
  const finished = mine.filter((o) => o.status === "finalizado");
  const filtered = (tab === "finalizados" ? finished : active).filter((o) =>
    (originFilter === "Todas" || o.origin === originFilter) &&
    (`${o.code} ${o.table ?? ""} ${o.customer}`.toLowerCase().includes(search.toLowerCase())));
  const products = state.products.filter((p) => p.station === station);
  const cartTotal = [...cart].reduce((a, [id, q]) => a + (state.products.find((p) => p.id === id)?.priceCents ?? 0) * q, 0);
  return `<section>
    <div class="station-row">${stations.map((s) => `<button class="station ${station === s.id ? "on" : ""}" data-station="${s.id}"><strong>${s.label}</strong><small>${s.hint}</small></button>`).join("")}</div>
    <div class="tabs">
      <button class="${tab === "novo" ? "on" : ""}" data-tab="novo">Novo pedido</button>
      <button class="${tab === "pedidos" ? "on" : ""}" data-tab="pedidos">Pedidos <b>${active.length}</b></button>
      <button class="${tab === "finalizados" ? "on" : ""}" data-tab="finalizados">Finalizados <b>${finished.length}</b></button>
    </div>
    ${tab === "novo" ? `<div class="split"><div class="grid products">${products.map((p) => `
      <button class="product" data-add="${p.id}"><strong>${esc(p.name)}</strong><span>${money(p.priceCents)} · ${p.prepMinutes} min</span>${p.paused ? '<span class="paused">Pausado, atendente pode lançar</span>' : ""}<b>${cart.get(p.id) ?? ""}</b></button>`).join("")}</div>
      <aside class="panel"><h3>Novo pedido, ${stations.find((s) => s.id === station)!.label}</h3>
      <label>Origem <select id="new-origin">${origins.map((o) => `<option ${o === newOrigin ? "selected" : ""}>${o}</option>`).join("")}</select></label>
      <label>Mesa ou identificação <input id="new-table" placeholder="Mesa 5" /></label>
      <label>Cliente <input id="new-customer" placeholder="Nome do cliente" /></label>
      <p class="muted">${[...cart].map(([id, q]) => `${q}x ${esc(state.products.find((p) => p.id === id)!.name)}`).join("<br>") || "Toque nos produtos para montar o pedido."}</p>
      <p class="total">Total ${money(cartTotal)}</p>
      <button class="primary big full" id="create-order" ${cart.size ? "" : "disabled"}>Lançar pedido</button>
      <button class="ghost full" id="clear-cart">Limpar</button></aside></div>`
    : `<div class="toolbar"><input id="search" placeholder="Buscar por número, mesa ou cliente" value="${esc(search)}" />
      <div class="chips"><button class="${originFilter === "Todas" ? "on" : ""}" data-origin="Todas">Todas</button>${origins.map((o) => `<button class="${originFilter === o ? "on" : ""}" data-origin="${o}">${o}</button>`).join("")}</div></div>
      <div class="grid cards">${filtered.map((o) => orderCard(o)).join("") || '<p class="empty">Nenhum pedido aqui.</p>'}</div>`}
  </section>`;
}

function mesasView(): string {
  const closed = state.orders.filter((o) => o.status === "finalizado");
  return `<div class="toolbar"><input id="search" placeholder="Buscar mesa" value="${esc(search)}" />
    <button class="ghost" id="join-tables">Unir comandas</button><button class="ghost" data-goto="delivery">Pedir como delivery</button>
    <button class="primary" data-goto="pdv">Modo balcão</button></div>
  <div class="split wide"><div class="grid tables">${state.tables.filter((t) => !search || String(t.id).includes(search)).map((t) => `
    <article class="table ${t.customer ? "busy" : "free"}"><header><strong>Mesa ${t.id}</strong><span>${t.customer ? `${t.people} pessoa(s)` : "Livre"}</span></header>
    ${t.customer ? `<p>${esc(t.customer)}</p><p class="muted">Em andamento · <span data-timer="${t.openedAt}">${elapsed(t.openedAt!)}</span></p><p class="total">${money(t.totalCents)}</p>
      <button class="primary full" data-close-table="${t.id}">Fechar conta</button>` : `<p class="muted">Pronta para receber</p><button class="ghost full" data-open-table="${t.id}">Abrir mesa</button>`}
    </article>`).join("")}</div>
  <aside class="panel"><h3>Fechadas e pedidos</h3>${closed.map((o) => `<p><strong>${o.code}</strong> ${esc(o.customer)}<br><span class="muted">${o.origin} · ${money(orderTotal(o))}</span><br>
    <button class="ghost" data-reopen="${o.id}">Reabrir</button> <button class="ghost" onclick="window.print()">Imprimir</button></p>`).join("") || '<p class="muted">Nada fechado ainda.</p>'}
    <h3>Caixa do dia</h3><p class="total">${money(state.finance.filter((f) => f.cents > 0).reduce((a, f) => a + f.cents, 0))}</p></aside></div>`;
}

function lojaView(): string {
  const visible = state.products.filter((p) => !p.paused);
  return `<div class="split"><section class="panel store"><h2>${esc(state.settings.brand)}</h2><p class="muted">Cardápio do cliente. Produto pausado não aparece aqui.</p>
    ${stations.map((s) => `<h3>${s.label}</h3>${visible.filter((p) => p.station === s.id).map((p) => `<p class="line"><span>${esc(p.name)}</span><strong>${money(p.priceCents)}</strong></p>`).join("")}`).join("")}
    <h3>Como fechar a conta</h3>
    ${state.settings.payCounter ? "<p>Ir ao balcão para pagar.</p>" : ""}${state.settings.payCard ? "<p>Maquininha de crédito ou débito na mesa ou no balcão.</p>" : ""}
    ${state.settings.payPix ? `<p>Pix, chave <strong>${esc(state.settings.pixKey)}</strong></p>` : ""}
    <h3>Clube VIP</h3><p>Ganhe ${state.settings.cashbackPct}% de cashback, saldo vinculado ao seu telefone.</p>
    <h3>Feedback</h3><label>Seu nome <input id="fb-name" /></label><label>Nota <select id="fb-stars"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
    <label>Comentário <input id="fb-text" /></label><button class="primary" id="send-feedback">Enviar feedback</button></section>
    <aside class="panel center"><h3>QR Code da loja</h3><div class="qr" aria-label="QR Code de exemplo">${Array.from({ length: 121 }, (_, i) => `<i class="${(i * 37 + Math.floor(i / 11) * 13) % 3 === 0 ? "on" : ""}"></i>`).join("")}</div>
    <p class="muted">Exemplo visual. Na versão de produto, este QR leva só ao cardápio de itens ativos, sem acesso à gestão. QR geral e por mesa usam o mesmo cardápio.</p></aside></div>`;
}

function simpleList(title: string, body: string) { return `<section class="panel"><h2>${title}</h2>${body}</section>`; }

function render() {
  document.documentElement.style.setProperty("--brand", state.settings.color);
  const titles: Record<View, string> = { pdv: "PDV por estação", cozinha: "Cozinha", pedidos: "Pedidos", delivery: "Delivery", mesas: "Mesas e balcão", cardapio: "Cardápio", loja: "Loja do cliente", estoque: "Estoque e insumos", financeiro: "Financeiro", clientes: "Clientes e clube VIP", feedbacks: "Feedbacks", gerencia: "Gerência", ajustes: "Marca e ajustes" };
  let body = "";
  if (view === "pdv") body = pdvView();
  else if (view === "cozinha") body = `<div class="grid cards">${state.orders.filter((o) => o.station === "cozinha" && o.status !== "finalizado").map((o) => orderCard(o)).join("") || '<p class="empty">Fila da cozinha vazia.</p>'}</div>`;
  else if (view === "pedidos") body = `<div class="grid cards">${state.orders.filter((o) => o.status !== "finalizado").map((o) => orderCard(o)).join("")}</div>`;
  else if (view === "delivery") body = `<div class="grid cards">${state.orders.filter((o) => ["Delivery", "iFood", "99Food"].includes(o.origin) && o.status !== "finalizado").map((o) => orderCard(o)).join("") || '<p class="empty">Sem delivery ativo.</p>'}</div>`;
  else if (view === "mesas") body = mesasView();
  else if (view === "loja") body = lojaView();
  else if (view === "cardapio") body = simpleList("Produtos", state.products.map((p) => `<p class="line"><span><strong>${esc(p.name)}</strong><br><small>${stations.find((s) => s.id === p.station)!.label} · ${money(p.priceCents)}</small></span>
    <button class="ghost" data-toggle-paused="${p.id}">${p.paused ? "Reativar para cliente" : "Pausar para cliente"}</button></p>`).join("") +
    '<p class="muted">Produto pausado continua lançável pelo atendente no PDV, marcado como pausado, e some da loja do cliente e do QR Code.</p>');
  else if (view === "estoque") body = simpleList("Insumos", state.stock.map((s) => `<p class="line"><span>${esc(s.name)} ${s.qty <= s.min ? '<span class="paused">abaixo do mínimo</span>' : ""}</span><span><button class="ghost" data-stock="${s.id}:-1">-</button> ${s.qty} ${s.unit} <button class="ghost" data-stock="${s.id}:1">+</button></span></p>`).join(""));
  else if (view === "financeiro") body = simpleList("Financeiro", state.finance.map((f) => `<p class="line"><span>${esc(f.label)}<br><small>${f.when}</small></span><strong class="${f.cents < 0 ? "neg" : ""}">${money(f.cents)}</strong></p>`).join("") +
    `<p class="total">Saldo ${money(state.finance.reduce((a, f) => a + f.cents, 0))}</p>`);
  else if (view === "clientes") body = `<div class="split"><section class="panel"><h2>Clientes</h2>${state.customers.map((c) => `<p class="line"><span><strong>${esc(c.name)}</strong><br><small>${esc(c.email)} · ${esc(c.phone)} · CPF ${esc(c.cpf)}<br>Mais consumido: ${esc(c.top)}</small></span><strong>VIP ${money(c.cashbackCents)}</strong></p>`).join("")}</section>
    <aside class="panel"><h3>Cadastrar cliente</h3><label>Nome <input id="cu-name" /></label><label>E-mail <input id="cu-email" /></label>
    <label>Celular com DDD <input id="cu-phone" placeholder="(34) 90000-0000" /></label><label>CPF <input id="cu-cpf" /></label>
    <button class="primary full" id="add-customer">Cadastrar no clube VIP</button><p class="muted">Cashback de ${state.settings.cashbackPct}%, saldo vinculado ao telefone, sem duplicar por telefone, e-mail ou CPF.</p></aside></div>`;
  else if (view === "feedbacks") body = simpleList(`Feedbacks, média ${(state.feedbacks.reduce((a, f) => a + f.stars, 0) / Math.max(1, state.feedbacks.length)).toFixed(1)}`,
    state.feedbacks.map((f) => `<p><strong>${"★".repeat(f.stars)}</strong> ${esc(f.name)}<br><span class="muted">${esc(f.text)}</span></p>`).join("") +
    `<p class="muted">Feedback por e-mail configurável em Marca e ajustes: ${esc(state.settings.feedbackEmail)}</p>`);
  else if (view === "gerencia") body = `<div class="grid cards">
    <article class="card"><h3>Vendas de hoje</h3><p class="total">${money(state.finance.filter((f) => f.cents > 0).reduce((a, f) => a + f.cents, 0))}</p></article>
    <article class="card"><h3>Pedidos ativos</h3><p class="total">${state.orders.filter((o) => o.status !== "finalizado").length}</p></article>
    <article class="card"><h3>Mesas ocupadas</h3><p class="total">${state.tables.filter((t) => t.customer).length}/${state.tables.length}</p></article>
    <article class="card"><h3>Insumos em alerta</h3><p class="total">${state.stock.filter((s) => s.qty <= s.min).length}</p></article></div>
    <p class="muted">Área de gerência separada dos atendentes. Use o seletor de perfil no topo para ver o que o atendente enxerga.</p>`;
  else if (view === "ajustes") body = `<section class="panel narrow"><h2>Marca e ajustes</h2>
    <label>Nome do restaurante <input id="set-brand" value="${esc(state.settings.brand)}" /></label>
    <label>Cor da marca <input id="set-color" type="color" value="${state.settings.color}" /></label>
    <label>Cashback do clube VIP, % <input id="set-cashback" type="number" min="0" max="50" value="${state.settings.cashbackPct}" /></label>
    <label><input type="checkbox" id="set-counter" ${state.settings.payCounter ? "checked" : ""} /> Fechamento no balcão</label>
    <label><input type="checkbox" id="set-card" ${state.settings.payCard ? "checked" : ""} /> Maquininha crédito ou débito</label>
    <label><input type="checkbox" id="set-pix" ${state.settings.payPix ? "checked" : ""} /> Pix</label>
    <label>Chave Pix <input id="set-pixkey" value="${esc(state.settings.pixKey)}" /></label>
    <label>E-mail de feedback <input id="set-feedback" value="${esc(state.settings.feedbackEmail)}" /></label>
    <button class="primary full" id="save-settings">Salvar ajustes</button>
    <button class="ghost full" id="reset-demo">Restaurar dados de exemplo</button></section>`;

  document.querySelector("#app")!.innerHTML = `<div class="layout">
    <aside class="sidebar"><h1>${esc(state.settings.brand)}</h1><p>ERP Restaurante</p>
      <label class="role">Perfil <select id="role"><option value="gerente" ${role === "gerente" ? "selected" : ""}>Gerente</option><option value="atendente" ${role === "atendente" ? "selected" : ""}>Atendente</option></select></label>
      <nav>${nav.filter((n) => role === "gerente" || !n.manager).map((n) => `<button class="${view === n.id ? "on" : ""}" data-view="${n.id}">${n.label}</button>`).join("")}</nav></aside>
    <main><header class="top"><h2>${titles[view]}</h2>
      <div class="bell"><button class="ghost" id="bell">Notificações ${state.notifications.length ? `(${state.notifications.length})` : ""}</button>
      ${state.notifications.length ? `<div class="notes">${state.notifications.map((n) => `<p>${esc(n)}</p>`).join("")}<button class="ghost" id="clear-notes">Dar baixa em todas</button></div>` : ""}</div></header>
      ${body}</main></div>`;
  bind();
}

function bind() {
  const on = (sel: string, fn: (el: HTMLElement) => void) => document.querySelectorAll(sel).forEach((el) => el.addEventListener("click", () => fn(el as HTMLElement)));
  on("[data-view]", (el) => { view = el.dataset.view as View; search = ""; render(); });
  on("[data-goto]", (el) => { view = el.dataset.goto as View; render(); });
  on("[data-station]", (el) => { station = el.dataset.station as StationId; localStorage.setItem("erp-station", station); cart.clear(); render(); });
  on("[data-tab]", (el) => { tab = el.dataset.tab as Tab; render(); });
  on("[data-origin]", (el) => { originFilter = el.dataset.origin as Origin | "Todas"; render(); });
  on("[data-add]", (el) => { cart.set(el.dataset.add!, (cart.get(el.dataset.add!) ?? 0) + 1); render(); });
  on("[data-accept]", (el) => { const o = state.orders.find((x) => x.id === el.dataset.accept)!; o.status = "em_preparo"; save(); render(); });
  on("[data-finish]", (el) => { const o = state.orders.find((x) => x.id === el.dataset.finish)!; o.status = "finalizado"; o.items.forEach((i) => (i.done = true)); save(); render(); });
  on("[data-reopen]", (el) => { const o = state.orders.find((x) => x.id === el.dataset.reopen)!; o.status = "em_preparo"; save(); render(); });
  on("[data-toggle-paused]", (el) => { const p = state.products.find((x) => x.id === el.dataset.togglePaused)!; p.paused = !p.paused; save(); render(); });
  on("[data-stock]", (el) => { const [id, d] = el.dataset.stock!.split(":"); const s = state.stock.find((x) => x.id === id)!; s.qty = Math.max(0, s.qty + Number(d)); save(); render(); });
  on("[data-open-table]", (el) => { const t = state.tables.find((x) => x.id === Number(el.dataset.openTable))!; t.customer = "Cliente"; t.people = 2; t.openedAt = Date.now(); t.totalCents = 0; save(); render(); });
  on("[data-close-table]", (el) => {
    const t = state.tables.find((x) => x.id === Number(el.dataset.closeTable))!;
    const ways = [state.settings.payCounter && "balcão", state.settings.payCard && "maquininha", state.settings.payPix && "Pix"].filter(Boolean).join(", ");
    state.notifications.unshift(`Pagamento para conferir: Mesa ${t.id}, ${money(t.totalCents)}, formas aceitas: ${ways}.`);
    state.finance.unshift({ id: `f${Date.now()}`, label: `Mesa ${t.id} fechada`, cents: t.totalCents, kind: "entrada", when: "Agora" });
    t.customer = undefined; t.people = 0; t.totalCents = 0; t.openedAt = undefined; save(); render();
  });
  document.querySelectorAll("[data-check]").forEach((el) => el.addEventListener("change", () => {
    const [id, idx] = (el as HTMLInputElement).dataset.check!.split(":");
    const o = state.orders.find((x) => x.id === id)!; o.items[Number(idx)].done = (el as HTMLInputElement).checked; save(); render();
  }));
  const searchEl = document.querySelector<HTMLInputElement>("#search");
  searchEl?.addEventListener("input", () => { search = searchEl.value; const pos = searchEl.selectionStart; render(); const n = document.querySelector<HTMLInputElement>("#search"); n?.focus(); n?.setSelectionRange(pos, pos); });
  document.querySelector("#role")?.addEventListener("change", (e) => { role = (e.target as HTMLSelectElement).value as typeof role; if (role === "atendente" && nav.find((n) => n.id === view)?.manager) view = "pdv"; render(); });
  document.querySelector("#new-origin")?.addEventListener("change", (e) => { newOrigin = (e.target as HTMLSelectElement).value as Origin; });
  document.querySelector("#clear-cart")?.addEventListener("click", () => { cart.clear(); render(); });
  document.querySelector("#clear-notes")?.addEventListener("click", () => { state.notifications = []; save(); render(); });
  document.querySelector("#join-tables")?.addEventListener("click", () => { state.notifications.unshift("Unir comandas: selecione as mesas ocupadas na versão de produto. Na demonstração, as contas já aparecem somadas por mesa."); save(); render(); });
  document.querySelector("#create-order")?.addEventListener("click", () => {
    const customer = document.querySelector<HTMLInputElement>("#new-customer")!.value.trim() || "Cliente";
    const table = document.querySelector<HTMLInputElement>("#new-table")!.value.trim() || undefined;
    const items = [...cart].map(([id, qty]) => { const p = state.products.find((x) => x.id === id)!; return { productId: id, name: p.name, qty, priceCents: p.priceCents, done: false, paused: p.paused }; });
    state.orders.unshift({ id: `o${Date.now()}`, code: `#${state.seq++}`, station, origin: newOrigin, table, customer, status: "novo", createdAt: Date.now(), items });
    cart.clear(); tab = "pedidos"; save(); render();
  });
  document.querySelector("#add-customer")?.addEventListener("click", () => {
    const name = document.querySelector<HTMLInputElement>("#cu-name")!.value.trim();
    const email = document.querySelector<HTMLInputElement>("#cu-email")!.value.trim();
    const phone = document.querySelector<HTMLInputElement>("#cu-phone")!.value.trim();
    const cpf = document.querySelector<HTMLInputElement>("#cu-cpf")!.value.trim();
    if (!name || !phone) return;
    if (state.customers.some((c) => c.phone === phone || (email && c.email === email) || (cpf && c.cpf === cpf))) { state.notifications.unshift("Cliente já cadastrado, cadastro não duplicado."); }
    else state.customers.unshift({ id: `c${Date.now()}`, name, email, phone, cpf: cpf ? "***.***.***-" + cpf.slice(-2) : "", cashbackCents: 0, top: "Novo cliente" });
    save(); render();
  });
  document.querySelector("#send-feedback")?.addEventListener("click", () => {
    const name = document.querySelector<HTMLInputElement>("#fb-name")!.value.trim() || "Cliente";
    const text = document.querySelector<HTMLInputElement>("#fb-text")!.value.trim();
    const stars = Number(document.querySelector<HTMLSelectElement>("#fb-stars")!.value);
    if (text) state.feedbacks.unshift({ id: `fb${Date.now()}`, name, stars, text });
    save(); view = "feedbacks"; render();
  });
  document.querySelector("#save-settings")?.addEventListener("click", () => {
    state.settings = {
      brand: document.querySelector<HTMLInputElement>("#set-brand")!.value.trim() || state.settings.brand,
      color: document.querySelector<HTMLInputElement>("#set-color")!.value,
      cashbackPct: Number(document.querySelector<HTMLInputElement>("#set-cashback")!.value) || 0,
      payCounter: document.querySelector<HTMLInputElement>("#set-counter")!.checked,
      payCard: document.querySelector<HTMLInputElement>("#set-card")!.checked,
      payPix: document.querySelector<HTMLInputElement>("#set-pix")!.checked,
      pixKey: document.querySelector<HTMLInputElement>("#set-pixkey")!.value.trim(),
      feedbackEmail: document.querySelector<HTMLInputElement>("#set-feedback")!.value.trim(),
    };
    save(); render();
  });
  document.querySelector("#reset-demo")?.addEventListener("click", () => { state = seedState(); save(); render(); });
}

render();
setInterval(() => document.querySelectorAll<HTMLElement>("[data-timer]").forEach((el) => { el.textContent = elapsed(Number(el.dataset.timer)); }), 1000);
