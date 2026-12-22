import "./style.css";
import { origins, products as seedProducts, seedOrders, stations } from "./pdv/data";
import type { Order, Origin, Product, StationId } from "./pdv/data";

interface User { id: string; name: string; pin: string; perms: View[] }
type View = "encomendas" | "relatorios" | "usuarios" | "novo" | "pdv" | "cozinha" | "pedidos" | "delivery" | "mesas" | "cardapio" | "loja" | "estoque" | "financeiro" | "clientes" | "feedbacks" | "gerencia" | "ajustes";
type Tab = "novo" | "pedidos" | "finalizados";

interface Table { id: number; customer?: string; people: number; openedAt?: number; totalCents: number }
interface Customer { id: string; name: string; email: string; phone: string; cpf: string; cashbackCents: number; top: string }
interface Stock { id: string; name: string; qty: number; unit: string; min: number }
interface Finance { id: string; label: string; cents: number; kind: "entrada" | "saida"; when: string }
interface Feedback { id: string; name: string; stars: number; text: string }
interface Settings { brand: string; color: string; cashbackPct: number; payCounter: boolean; payCard: boolean; payPix: boolean; pixKey: string; feedbackEmail: string; clientSchedule: boolean; openAt: string; closeAt: string; weekDays: number[]; leadHours: number }

interface State {
  orders: Order[]; products: Product[]; tables: Table[]; customers: Customer[];
  stock: Stock[]; finance: Finance[]; feedbacks: Feedback[]; settings: Settings;
  stations: { id: string; label: string }[]; categories: string[]; boards: { id: string; label: string }[];
  notifications: string[]; seq: number; users: User[];
}

const seedState = (): State => ({
  orders: seedOrders(),
  boards: [{ id: "b1", label: "Encomendas" }],
  categories: ["Croissants", "Doces", "Pratos e lanches", "Bebidas"],
  products: seedProducts.map((p) => ({ ...p, category: p.id.startsWith("croissant") ? "Croissants" : ["cookie", "brownie"].includes(p.id) ? "Doces" : p.station === "cozinha" ? "Pratos e lanches" : "Bebidas" })),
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
  settings: { brand: "Sabor e Brasa", color: "#0f766e", cashbackPct: 5, payCounter: true, payCard: true, payPix: true, pixKey: "loja@exemplo.com", feedbackEmail: "contato@exemplo.com", clientSchedule: false, openAt: "08:00", closeAt: "18:00", weekDays: [1, 2, 3, 4, 5, 6], leadHours: 24 },
  stations: stations.map((x) => ({ id: x.id, label: x.label })),
  notifications: [],
  users: [
    { id: "u1", name: "Gerente", pin: "1234", perms: ["encomendas", "mesas", "pdv", "delivery", "cardapio", "clientes", "loja", "feedbacks", "estoque", "financeiro", "gerencia", "ajustes", "usuarios", "relatorios"] },
    { id: "u2", name: "Atendente", pin: "0000", perms: ["encomendas", "mesas", "pdv", "delivery", "cardapio", "clientes"] },
  ],
  seq: 1048,
});

const KEY = "erp-restaurante-v5";
let state: State = load();
let view: View = "mesas";
let picking = false; // seletor de estação só aparece quando pedido
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
let station: StationId = (read("erp-station") as StationId) || "atendimento";
const emptyDraft = () => ({ table: "", customer: "", phone: "", address: "", when: "" });
let draft = emptyDraft();
let dtab: "delivery" | "agendados" | "novo" = "delivery";
const isClient = () => location.hash === "#pedir";
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
let period = 7; // dias do relatório (0 = tudo)
let sent = "";
const isoDay = (t: number) => new Date(t).toLocaleDateString("en-CA");
let from = isoDay(Date.now());
let to = isoDay(Date.now() + 30 * 86_400_000);
const brDay = (t: number) => new Date(t).toLocaleDateString("pt-BR");
// só encomendas no período, em ordem de horário (delivery, iFood e 99Food ficam fora)
const inRange = () => state.orders.filter((o) => { const d = isoDay(o.scheduledFor ?? o.createdAt); return o.origin === "Encomenda" && (o.board ?? "b1") === board && d >= from && d <= to; }).sort((a, b) => (a.scheduledFor ?? a.createdAt) - (b.scheduledFor ?? b.createdAt));
let exported = "";
let editProduct = ""; // produto aberto para edição
let photo = "";
let board = "b1"; // lista de encomendas aberta
let returning = ""; // pedido aguardando confirmação para voltar
let tab: Tab = "pedidos";
const isDelivery = (o: { origin: Origin }) => ["Delivery", "iFood", "99Food", "Encomenda"].includes(o.origin);
let originFilter: Origin | "Todas" = "Todas";
let search = "";
let cart = new Map<string, number>();
let newOrigin: Origin = "Mesa";
// Dois sites sobre os mesmos dados: operação (balcão) e gerenciamento (#gerencia)
const isManage = () => location.hash === "#gerencia";
let manage = isManage();
const opViews: View[] = ["mesas", "pdv", "delivery", "cardapio", "clientes", "loja", "encomendas"];
const manageViews: View[] = ["relatorios", "cardapio", "estoque", "financeiro", "gerencia", "clientes", "feedbacks", "ajustes", "usuarios"];
const allowed = (v: View) => can(v) && (manage ? manageViews : opViews).includes(v === "novo" ? "mesas" : v);
let userId = ""; // vazio = ninguém logado
let editing = ""; // usuário aberto para edição
let pinError = "";
const me = () => state.users.find((u) => u.id === userId);
const can = (v: View) => me()?.perms.includes(v === "novo" ? "mesas" : v) ?? false;

const digits = (v: string) => v.replace(/\D/g, "");
// Registra o pagamento de um pedido uma única vez e credita o cashback pelo celular
function settle(o: Order) {
  if (o.paid) return;
  o.paid = true;
  o.paidAt = Date.now();
  const c = state.customers.find((x) => o.phone && digits(x.phone) === digits(o.phone));
  if (c) c.cashbackCents += Math.round((orderTotal(o) * state.settings.cashbackPct) / 100);
}
function income(label: string, cents: number) {
  state.finance.unshift({ id: `f${Date.now()}`, label, cents, kind: "entrada", when: "Agora" });
}

function load(): State {
  try { const raw = read(KEY); if (raw) { const seed = seedState(), saved = JSON.parse(raw); return { ...seed, ...saved, settings: { ...seed.settings, ...saved.settings } }; } } catch { /* usa exemplo */ }
  return seedState();
}
function save() { write(KEY, JSON.stringify(state)); }
const money = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const orderTotal = (o: Order) => o.items.reduce((a, i) => a + i.qty * i.priceCents, 0);
const elapsed = (t: number) => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}min ${String(s % 60).padStart(2, "0")}s`; };

const nav: { id: View; label: string; }[] = [
  { id: "mesas", label: "Balcão" }, { id: "pdv", label: "PDV" }, { id: "delivery", label: "Delivery" }, { id: "encomendas", label: "Encomendas" }, { id: "cardapio", label: "Cardápio" },
  { id: "clientes", label: "Clientes e VIP" }, { id: "loja", label: "Loja do cliente" }, { id: "feedbacks", label: "Feedbacks" },
  { id: "relatorios", label: "Faturamento e vendas" }, { id: "estoque", label: "Estoque" }, { id: "financeiro", label: "Financeiro" },
  { id: "gerencia", label: "Gerência" }, { id: "ajustes", label: "Marca e ajustes" }, { id: "usuarios", label: "Usuários e permissões" },
];

function orderCard(o: Order, actions = true): string {
  const open = actions && o.status !== "finalizado";
  return `<article class="ticket">
    <header><div><strong>${o.code}</strong><span class="timer" data-timer="${o.createdAt}">${elapsed(o.createdAt)}</span><span class="badge ${o.status}">${o.status === "novo" ? "Novo" : o.status === "em_preparo" ? "Em preparo" : "Finalizado"}</span></div>
    <b>${esc(o.table ?? o.origin)}</b>${o.scheduledFor ? `<em class="paused">Agendado: ${new Date(o.scheduledFor).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</em>` : ""}${o.address ? `<small>${esc(o.address)}</small>` : ""}<small>${new Date(o.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · ${o.origin}</small><small>${esc(o.customer)}</small></header>
    <ul>${o.items.map((i, idx) => `<li><label><input type="checkbox" data-check="${o.id}:${idx}" ${i.done ? "checked" : ""} ${o.status === "finalizado" ? "disabled" : ""}/><span><strong>${i.qty}x ${esc(i.name)}</strong>${i.note ? `<em>${esc(i.note)}</em>` : ""}${i.paused ? '<em class="paused">pausado</em>' : ""}</span><small>${state.products.find((x) => x.id === i.productId)?.prepMinutes ?? "-"} min</small></label></li>`).join("")}</ul>
    ${open ? `<div class="actions">${o.status === "novo" ? `<button class="primary" data-accept="${o.id}">Aceitar</button>` : `<button class="finish" data-finish="${o.id}">Finalizar</button>`}</div>` : ""}
    ${actions && o.status === "finalizado" ? `<div class="actions"><button class="ghost" data-return="${o.id}">Retornar pedido</button></div>` : ""}
  </article>`;
}

function picker(): string {
  const all = state.stations;
  const current = all.find((x) => x.id === station)!;
  return `<div class="where"><strong>PDV ${esc(current.label)}</strong><button class="link" id="pick">${picking ? "Fechar" : "Trocar"}</button></div>
    ${picking ? `<div class="station-row">${all.map((x) => `<button class="station ${station === x.id ? "on" : ""}" data-station="${x.id}">${esc(x.label)}</button>`).join("")}</div>
    ${can("ajustes") ? `<div class="toolbar"><input id="pdv-name" placeholder="Nome do novo PDV" /><button class="outline" id="add-pdv">Criar PDV</button><button class="ghost neg" id="del-pdv">Excluir este PDV</button></div><p class="neg" id="pdv-error"></p>
    <section class="panel assign"><h3>Produtos deste PDV</h3>${byCategory(state.products, (x) => `<label class="perm"><input type="checkbox" data-assign="${x.id}" ${x.station === station ? "checked" : ""}/> ${esc(x.name)} <small>${x.station && x.station !== station ? `(hoje em ${esc(state.stations.find((y) => y.id === x.station)?.label ?? "")})` : ""}</small></label>`)}</section>` : ""}` : ""}`;
}

function encomendasView(): string {
  const list = inRange();
  const items = new Map<string, [number, number]>();
  for (const o of list) for (const i of o.items) { const v = items.get(i.name) ?? [0, 0]; items.set(i.name, [v[0] + i.qty, v[1] + (i.done || o.status === "finalizado" ? 0 : i.qty)]); }
  return `<div class="toolbar"><label>De <input id="from" type="date" value="${from}" /></label><label>Até <input id="to" type="date" value="${to}" /></label><button class="primary" id="export">Copiar para Excel</button></div>
    ${exported ? `<textarea id="export-text" rows="6" readonly>${esc(exported)}</textarea>` : ""}
    <section class="panel"><h3>O que fazer no período</h3><table><tr><th>Produto</th><th>Total</th><th>Falta</th></tr>${[...items].map(([n, [t, f]]) => `<tr><td>${esc(n)}</td><td>${t}</td><td>${f}</td></tr>`).join("") || '<tr><td colspan="3" class="muted">Nenhuma encomenda neste período.</td></tr>'}</table></section>
    <div class="tickets">${list.map((o) => orderCard(o)).join("")}</div>`;
}

// uma linha por item, pronta para virar tabela dinâmica
function exportRows(): string {
  const rows = inRange().flatMap((o) => o.items.map((i) => { const at = o.scheduledFor ?? o.createdAt; return [brDay(at), o.scheduledFor ? new Date(at).toLocaleTimeString("pt-BR", { timeStyle: "short" }) : "", o.code, o.customer, o.origin, i.name, i.qty, i.done || o.status === "finalizado" ? "feito" : "pendente"].join("\t"); }));
  return ["Data\tHora\tPedido\tCliente\tOrigem\tProduto\tQtd\tStatus", ...rows].join("\n");
}

function pdvView(): string {
  if (!state.stations.some((x) => x.id === station)) station = state.stations[0].id;
  const mine = state.orders.filter((o) => o.station === station && !isDelivery(o));
  const active = mine.filter((o) => o.status !== "finalizado");
  const finished = mine.filter((o) => o.status === "finalizado");
  const filtered = (tab === "finalizados" ? finished : active).filter((o) =>
    (originFilter === "Todas" || o.origin === originFilter) &&
    (`${o.code} ${o.table ?? ""} ${o.customer}`.toLowerCase().includes(search.toLowerCase())));
  return `<section>
    ${picker()}
    <div class="tabs">
      <button class="${tab === "pedidos" ? "on" : ""}" data-tab="pedidos">Pedidos <b>${active.length}</b></button>
      <button class="${tab === "finalizados" ? "on" : ""}" data-tab="finalizados">Finalizados <b>${finished.length}</b></button>
    </div>
    ${`<div class="toolbar"><input id="search" placeholder="Buscar por número, mesa ou cliente" value="${esc(search)}" />
      </div>
      <div class="tickets">${filtered.map((o) => orderCard(o)).join("") || '<p class="empty">Nenhum pedido aqui.</p>'}</div>`}
  </section>`;
}

function byCategory(list: Product[], item: (p: Product) => string): string {
  return ["", ...state.categories].map((c) => { const found = list.filter((p) => (state.categories.includes(p.category ?? "") ? p.category : "") === c); return found.length ? `<h3 class="cat">${esc(c || "Sem categoria")}</h3>${found.map(item).join("")}` : ""; }).join("");
}
const thumb = (p: Product) => (p.photo ? `<img class="thumb" src="${esc(p.photo)}" alt="" />` : "");

function cardapioView(): string {
  // na operação só dá para pausar ou reativar; cadastro é no gerenciamento
  if (!manage) return `<section class="panel">${byCategory(state.products, (x) => `<p class="line">${thumb(x)}<span><strong>${esc(x.name)}</strong><br><small>${money(x.priceCents)}</small></span><button class="ghost" data-toggle-paused="${x.id}">${x.paused ? "Reativar" : "Pausar"}</button></p>`)}</section>`;
  const p = state.products.find((x) => x.id === editProduct);
  const input = (id: string, label: string, value: string, extra = "") => `<label>${label} <input id="pr-${id}" value="${esc(value)}" ${extra} /></label>`;
  return `<div class="split"><section class="panel"><div class="toolbar"><input id="cat-name" placeholder="Nova categoria, ex.: Croissants" /><button class="outline" id="add-cat">Criar categoria</button></div>
    <div class="chips">${state.categories.map((c) => `<button data-del-cat="${esc(c)}" title="Excluir categoria">${esc(c)} ✕</button>`).join("")}</div>
    ${byCategory(state.products, (x) => `<p class="line">${thumb(x)}<span><strong>${esc(x.name)}</strong><br><small>${money(x.priceCents)}</small></span><span><button class="ghost" data-edit-product="${x.id}">Editar</button> <button class="ghost" data-toggle-paused="${x.id}">${x.paused ? "Reativar" : "Pausar"}</button></span></p>`)}</section>
    ${p ? '<div class="backdrop" data-edit-product=""></div>' : ""}<aside class="panel ${p ? "modal" : ""}"><h3>${p ? "Editar produto" : "Novo produto"}</h3>
    ${input("name", "Nome", p?.name ?? "")}${input("price", "Preço (R$)", p ? (p.priceCents / 100).toFixed(2).replace(".", ",") : "", 'inputmode="decimal"')}
    <label>Categoria <select id="pr-category">${state.categories.map((c) => `<option ${p?.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
    ${input("prep", "Preparo (min)", String(p?.prepMinutes ?? 10), 'inputmode="numeric"')}
    <label>Foto <input id="pr-photo" type="file" accept="image/*" /></label><img id="pr-preview" class="preview" src="${esc(photo)}" alt="" ${photo ? "" : "hidden"} />
    <h3>Dados para nota fiscal</h3>${input("ncm", "NCM", p?.ncm ?? "")}${input("cfop", "CFOP", p?.cfop ?? "")}${input("unit", "Unidade", p?.unit ?? "UN")}
    <p class="neg" id="pr-error"></p><button class="primary full" id="save-product">Salvar produto</button>
    ${p ? '<button class="ghost full" data-edit-product="">Cancelar</button><button class="ghost full neg" id="del-product">Excluir produto</button>' : ""}</aside></div>`;
}

type Mode = "balcao" | "delivery" | "loja" | "encomenda";
const modeOrigins: Record<Mode, Origin[]> = { balcao: ["Mesa", "Retirada"], delivery: ["Delivery", "Encomenda", "iFood", "99Food"], encomenda: ["Encomenda"], loja: ["Delivery", "Encomenda"] };

function orderForm(mode: Mode): string {
  const list = modeOrigins[mode].filter((o) => mode !== "loja" || o !== "Encomenda" || state.settings.clientSchedule);
  if (!list.includes(newOrigin)) newOrigin = list[0];
  const products = state.products.filter((p) => mode !== "loja" || !p.paused);
  const total = [...cart].reduce((a, [id, q]) => a + (state.products.find((p) => p.id === id)?.priceCents ?? 0) * q, 0);
  const field = (k: keyof typeof draft, label: string, type = "text") => `<label>${label} <input id="new-${k}" type="${type}" value="${esc(draft[k])}" /></label>`;
  const schedule = mode === "delivery" || mode === "encomenda" || (mode === "loja" && state.settings.clientSchedule);
  return `<div class="split"><div class="grid products">${byCategory(products, (p) => `<button class="product" data-add="${p.id}">${thumb(p)}<strong>${esc(p.name)}</strong><span>${money(p.priceCents)}</span>${p.paused ? '<span class="paused">Pausado</span>' : ""}<b>${cart.get(p.id) ?? ""}</b></button>`)}</div>
    <aside class="panel"><h3>Pedido</h3><label>Tipo <select id="new-origin">${list.map((o) => `<option ${o === newOrigin ? "selected" : ""}>${o}</option>`).join("")}</select></label>
    ${newOrigin === "Encomenda" && mode !== "loja" ? `<label>Lista <select id="new-board">${state.boards.map((b) => `<option value="${b.id}" ${b.id === board ? "selected" : ""}>${esc(b.label)}</option>`).join("")}</select></label>` : ""}
    ${mode === "balcao" ? field("table", "Mesa (1 a 12)") : ""}${field("customer", "Cliente")}${field("phone", "Celular", "tel")}${mode === "balcao" ? "" : field("address", "Endereço (se for entrega)")}
    ${schedule ? field("when", "Agendar para (opcional)", "datetime-local") : ""}
    <p class="muted">${[...cart].map(([id, q]) => `${q}x ${esc(state.products.find((p) => p.id === id)!.name)}`).join("<br>") || "Toque nos produtos."}</p>
    <p class="total">Total ${money(total)}</p><p class="neg" id="order-error"></p>
    <button class="primary full" id="create-order" data-mode="${mode}" ${cart.size ? "" : "disabled"}>${mode === "loja" ? "Enviar pedido" : "Lançar pedido"}</button>
    <button class="ghost full" id="clear-cart">Limpar</button></aside></div>`;
}

function novoView(): string {
  return `<button class="link" data-goto="mesas">← Voltar ao balcão</button>` + orderForm("balcao");
}

function encomendasTab(): string {
  if (!state.boards.some((b) => b.id === board)) board = state.boards[0].id;
  return `<div class="chips toolbar">${state.boards.map((b) => `<button class="${b.id === board ? "on" : ""}" data-board="${b.id}">${esc(b.label)}</button>`).join("")}</div>
    ${can("ajustes") ? `<div class="toolbar"><input id="board-name" placeholder="Nova lista, ex.: Encomendas de Natal" /><button class="outline" id="add-board">Criar</button>${state.boards.length > 1 ? '<button class="ghost neg" id="del-board">Excluir lista atual</button>' : ""}</div><p class="neg" id="board-error"></p>` : ""}
    ${encomendasView()}`;
}

function deliveryView(): string {
  const today = isoDay(Date.now());
  // agendado = encomenda ou pedido marcado para outro dia
  const isLater = (o: Order) => o.origin === "Encomenda" || (!!o.scheduledFor && isoDay(o.scheduledFor) > today);
  const all = state.orders.filter((o) => isDelivery(o) && (o.status !== "finalizado" || isoDay(o.paidAt ?? o.createdAt) === today));
  const later = all.filter(isLater), now = all.filter((o) => !isLater(o));
  const list = (dtab === "agendados" ? later : now).sort((a, b) => (a.scheduledFor ?? a.createdAt) - (b.scheduledFor ?? b.createdAt));
  const open = (l: Order[]) => l.filter((o) => o.status !== "finalizado").length;
  const columns = [["novo", "Novos pedidos"], ["em_preparo", "Em preparo"], ["finalizado", "Prontos / enviados"]];
  return `<div class="tabs">${([["delivery", `Delivery do dia <b>${open(now)}</b>`], ["agendados", `Agendados / encomendas <b>${open(later)}</b>`], ["novo", "Novo pedido"]] as const).map(([id, l]) => `<button class="${dtab === id ? "on" : ""}" data-dtab="${id}">${l}</button>`).join("")}</div>
    ${dtab === "novo" ? orderForm("delivery") : `<div class="columns">${columns.map(([st, title]) => { const col = list.filter((o) => o.status === st); return `<section><h3>${title} (${col.length})</h3>${col.map((o) => orderCard(o)).join("") || '<p class="empty">Vazio</p>'}</section>`; }).join("")}</div>`}`;
}

function relatoriosView(): string {
  const from = period ? new Date().setHours(0, 0, 0, 0) - (period - 1) * 86_400_000 : 0;
  const paid = state.orders.filter((o) => o.paid && (o.paidAt ?? 0) >= from);
  const revenue = paid.reduce((a, o) => a + orderTotal(o), 0);
  const group = (rows: [string, number, number][]) => [...rows.reduce((m, [k, q, c]) => { const v = m.get(k) ?? [0, 0]; return m.set(k, [v[0] + q, v[1] + c]); }, new Map<string, number[]>())].sort((a, b) => b[1][1] - a[1][1]);
  const table = (title: string, col: string, rows: [string, number, number][]) => `<section class="panel"><h3>${title}</h3><table><tr><th>${col}</th><th>Qtd.</th><th>Valor</th></tr>${group(rows).map(([k, [q, c]]) => `<tr><td>${esc(k)}</td><td>${q}</td><td>${money(c)}</td></tr>`).join("") || '<tr><td colspan="3" class="muted">Sem vendas no período.</td></tr>'}</table></section>`;
  return `<div class="chips toolbar">${([[1, "Hoje"], [7, "7 dias"], [30, "30 dias"], [0, "Tudo"]] as const).map(([d, l]) => `<button class="${period === d ? "on" : ""}" data-period="${d}">${l}</button>`).join("")}</div>
    <div class="grid cards">${[["Faturamento", money(revenue)], ["Pedidos pagos", String(paid.length)], ["Ticket médio", money(paid.length ? Math.round(revenue / paid.length) : 0)]].map(([a, b]) => `<article class="card"><h3>${a}</h3><p class="total">${b}</p></article>`).join("")}</div>
    <div class="grid cards">${table("Produtos vendidos", "Produto", paid.flatMap((o) => o.items.map((i) => [i.name, i.qty, i.qty * i.priceCents] as [string, number, number])))}${table("Vendas por origem", "Origem", paid.map((o) => [o.origin, 1, orderTotal(o)]))}</div>`;
}

function usuariosView(): string {
  const u = state.users.find((x) => x.id === editing);
  return `<div class="split"><section class="panel">${state.users.map((x) => `<p class="line"><span><strong>${esc(x.name)}</strong><br><small>${nav.filter((n) => x.perms.includes(n.id)).map((n) => n.label).join(", ")}</small></span><button class="ghost" data-edit="${x.id}">Editar</button></p>`).join("")}</section>
    ${u ? '<div class="backdrop" data-edit=""></div>' : ""}<aside class="panel ${u ? "modal" : ""}"><h3>${u ? "Editar usuário" : "Novo usuário"}</h3><label>Nome <input id="us-name" value="${esc(u?.name ?? "")}" /></label>
    <label>PIN de 4 números <input id="us-pin" type="password" inputmode="numeric" maxlength="4" value="${esc(u?.pin ?? "")}" /></label>
    ${nav.map((n) => `<label class="perm"><input type="checkbox" value="${n.id}" ${u?.perms.includes(n.id) ? "checked" : ""} ${u?.id === userId && n.id === "usuarios" ? "disabled" : ""}/> ${n.label}</label>`).join("")}
    <p class="neg" id="us-error"></p><button class="primary full" id="save-user">Salvar</button>
    ${u ? `<button class="ghost full" data-edit="">Cancelar</button>${u.id !== userId ? '<button class="ghost full neg" id="del-user">Excluir usuário</button>' : ""}` : ""}</aside></div>`;
}

function loginView(): string {
  return `<main><section class="panel narrow access"><h2>${esc(state.settings.brand)}</h2><p class="muted">${manage ? "Gerenciamento" : "Operação"}</p><label>Usuário <select id="who">${state.users.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join("")}</select></label>
    <label>PIN <input id="pin" type="password" inputmode="numeric" maxlength="4" /></label><p class="neg">${pinError}</p><button class="primary full" id="login">Entrar</button>
    <p class="muted">Demonstração: Gerente 1234, Atendente 0000.</p><p><a href="${manage ? "#" : "#gerencia"}">${manage ? "Ir para a operação" : "Ir para o site de gerenciamento"}</a></p></section></main>`;
}

function mesasView(): string {
  const closed = state.orders.filter((o) => o.status === "finalizado" && !isDelivery(o));
  const tables = state.tables.filter((t) => !search || String(t.id).includes(search)).sort((a, b) => Number(!a.customer) - Number(!b.customer) || a.id - b.id);
  return `<div class="floor"><section><div class="toolbar"><input id="search" inputmode="numeric" placeholder="Buscar mesa" value="${esc(search)}" />
    <button class="primary" data-goto="novo">Novo pedido</button></div>
  <div class="tables">${tables.map((t) => `<article class="table ${t.customer ? "busy" : "free"}"><header><strong>Mesa ${t.id}</strong>${t.customer ? `<span>👤 ${t.people}</span>` : ""}</header>
    ${t.customer ? `<div class="body"><span class="muted">👤 ${esc(t.customer)}</span><span>Em andamento</span><p><strong>${money(t.totalCents)}</strong><span class="pill" data-timer="${t.openedAt}">${elapsed(t.openedAt!)}</span></p><button class="outline" data-close-table="${t.id}">Fechar conta</button></div>` : `<button class="open" data-open-table="${t.id}">Livre</button>`}
    </article>`).join("")}</div></section>
  <aside class="closed"><p class="muted">Caixa do dia</p><p class="total">${money(state.finance.filter((f) => f.cents > 0).reduce((a, f) => a + f.cents, 0))}</p><h3>Fechadas</h3>${closed.map((o) => `<div class="entry"><b>${o.origin}</b><span>${o.code} · ${esc(o.customer)}</span><strong>${money(orderTotal(o))}</strong>
    <div><button class="ghost" data-reopen="${o.id}">Reabrir</button> <button class="ghost" onclick="window.print()">Imprimir</button></div></div>`).join("") || '<p class="muted">Nada fechado ainda.</p>'}</aside></div>`;
}

function lojaView(): string {
  const visible = state.products.filter((p) => !p.paused);
  return `<div class="split"><section class="panel store"><h2>${esc(state.settings.brand)}</h2><p class="muted">Cardápio do cliente. Produto pausado não aparece aqui.</p>
    ${byCategory(visible, (p) => `<p class="line">${thumb(p)}<span>${esc(p.name)}</span><strong>${money(p.priceCents)}</strong></p>`)}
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
  const titles: Record<View, string> = { novo: "Novo pedido", usuarios: "Usuários e permissões", pdv: "PDV", cozinha: "Cozinha", pedidos: "Pedidos", delivery: "Delivery", encomendas: "Encomendas", relatorios: "Faturamento e vendas", mesas: "Balcão", cardapio: "Cardápio", loja: "Loja do cliente", estoque: "Estoque e insumos", financeiro: "Financeiro", clientes: "Clientes e clube VIP", feedbacks: "Feedbacks", gerencia: "Gerência", ajustes: "Marca e ajustes" };
  if (isClient()) {
    const c = state.settings;
    document.querySelector("#app")!.innerHTML = `<header class="bar"><h1>${esc(c.brand)}</h1><a href="#">Área da equipe</a></header><main><h2>Delivery e encomendas</h2>
      <p class="muted">${c.clientSchedule ? `Agendamentos: ${c.weekDays.map((n) => DAYS[n]).join(", ")}, das ${c.openAt} às ${c.closeAt}, com ${c.leadHours}h de antecedência.` : "No momento aceitamos apenas pedidos para hoje."}</p><p>${sent}</p>${orderForm("loja")}</main>`;
    bind(); return;
  }
  if (!me()) { document.querySelector("#app")!.innerHTML = loginView(); bind(); return; }
  if (manage && !can("gerencia")) { userId = ""; pinError = "Este usuário não tem acesso ao gerenciamento."; document.querySelector("#app")!.innerHTML = loginView(); bind(); return; }
  if (!allowed(view)) view = nav.find((n) => allowed(n.id))?.id ?? "mesas";
  let body = "";
  if (view === "usuarios") body = usuariosView();
  else if (view === "novo") body = novoView();
  else if (view === "pdv") body = pdvView();
  else if (view === "cozinha") body = `<div class="tickets">${state.orders.filter((o) => o.station === "cozinha" && o.status !== "finalizado").map((o) => orderCard(o)).join("") || '<p class="empty">Fila da cozinha vazia.</p>'}</div>`;
  else if (view === "pedidos") body = `<div class="tickets">${state.orders.filter((o) => o.status !== "finalizado").map((o) => orderCard(o)).join("")}</div>`;
  else if (view === "delivery") body = deliveryView();
  else if (view === "encomendas") body = encomendasTab();
  else if (view === "relatorios") body = relatoriosView();
  else if (view === "mesas") body = mesasView();
  else if (view === "loja") body = `<p><a href="#pedir">Abrir a tela de pedidos do cliente</a></p>` + lojaView();
  else if (view === "cardapio") body = cardapioView();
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
    <p class="muted">Área de gerência separada dos atendentes. Permissões são definidas em Usuários e permissões.</p>`;
  else if (view === "ajustes") body = `<section class="panel narrow"><h2>Marca e ajustes</h2>
    <label>Nome do restaurante <input id="set-brand" value="${esc(state.settings.brand)}" /></label>
    <label>Cor da marca <input id="set-color" type="color" value="${state.settings.color}" /></label>
    <label>Cashback do clube VIP, % <input id="set-cashback" type="number" min="0" max="50" value="${state.settings.cashbackPct}" /></label>
    <label><input type="checkbox" id="set-counter" ${state.settings.payCounter ? "checked" : ""} /> Fechamento no balcão</label>
    <label><input type="checkbox" id="set-card" ${state.settings.payCard ? "checked" : ""} /> Maquininha crédito ou débito</label>
    <label><input type="checkbox" id="set-pix" ${state.settings.payPix ? "checked" : ""} /> Pix</label>
    <label>Chave Pix <input id="set-pixkey" value="${esc(state.settings.pixKey)}" /></label>
    <h3>Agendamento pelo cliente</h3><label class="perm"><input type="checkbox" id="set-schedule" ${state.settings.clientSchedule ? "checked" : ""} /> Cliente pode agendar</label>
    <label>Das <input id="set-open" type="time" value="${state.settings.openAt}" /></label><label>Até <input id="set-close" type="time" value="${state.settings.closeAt}" /></label>
    <label>Antecedência mínima (horas) <input id="set-lead" type="number" min="0" value="${state.settings.leadHours}" /></label>
    <div class="chips">${DAYS.map((d, i) => `<label class="perm"><input type="checkbox" class="set-day" value="${i}" ${state.settings.weekDays.includes(i) ? "checked" : ""}/> ${d}</label>`).join("")}</div>
    <p>Produtos que o cliente pode agendar:</p>${state.products.map((x) => `<label class="perm"><input type="checkbox" class="set-sched" value="${x.id}" ${x.schedulable === false ? "" : "checked"}/> ${esc(x.name)}</label>`).join("")}
    <label>E-mail de feedback <input id="set-feedback" value="${esc(state.settings.feedbackEmail)}" /></label>
    <button class="primary full" id="save-settings">Salvar ajustes</button>
    <button class="ghost full" id="reset-demo">Restaurar dados de exemplo</button></section>`;

  document.querySelector("#app")!.innerHTML = `<header class="bar"><details class="more"><summary>☰ Mais</summary><div class="drawer"><nav>${nav.filter((n) => allowed(n.id)).map((n) => `<button class="${view === n.id ? "on" : ""}" data-view="${n.id}">${n.label}</button>`).join("")}</nav><div class="login"><p>${esc(me()!.name)}</p><button class="ghost" id="logout">Sair</button>${can("gerencia") ? `<p><a href="${manage ? "#" : "#gerencia"}">${manage ? "Ir para a operação" : "Abrir gerenciamento"}</a></p>` : ""}</div></div></details>
      <h1>${titles[view]}</h1>
      <div class="bell"><button class="ghost" id="bell">Notificações ${state.notifications.length ? `(${state.notifications.length})` : ""}</button>
      ${state.notifications.length ? `<div class="notes">${state.notifications.map((n) => `<p>${esc(n)}</p>`).join("")}<button class="ghost" id="clear-notes">Dar baixa em todas</button></div>` : ""}</div></header>
      <main>${body}</main>${returning ? `<div class="backdrop" data-cancel-return></div><div class="panel modal"><h3>Retornar pedido ${state.orders.find((o) => o.id === returning)?.code}?</h3><p>Ele volta para os pedidos em preparo e os itens ficam pendentes.</p><button class="primary full" id="confirm-return">Sim, retornar</button><button class="ghost full" data-cancel-return>Cancelar</button></div>` : ""}`;
  bind();
}

function bind() {
  const on = (sel: string, fn: (el: HTMLElement) => void) => document.querySelectorAll(sel).forEach((el) => el.addEventListener("click", () => fn(el as HTMLElement)));
  on("[data-view]", (el) => { view = el.dataset.view as View; search = ""; cart.clear(); draft = emptyDraft(); sent = ""; editProduct = ""; photo = ""; render(); });
  on("[data-goto]", (el) => { view = el.dataset.goto as View; render(); });
  on("[data-station]", (el) => { station = el.dataset.station as StationId; picking = false; write("erp-station", station); render(); });
  on("[data-tab]", (el) => { tab = el.dataset.tab as Tab; render(); });
  on("[data-origin]", (el) => { originFilter = el.dataset.origin as Origin | "Todas"; render(); });
  on("[data-add]", (el) => { cart.set(el.dataset.add!, (cart.get(el.dataset.add!) ?? 0) + 1); render(); });
  on("[data-accept]", (el) => { const o = state.orders.find((x) => x.id === el.dataset.accept)!; o.status = "em_preparo"; save(); render(); });
  on("[data-finish]", (el) => { const o = state.orders.find((x) => x.id === el.dataset.finish)!; o.status = "finalizado"; o.items.forEach((i) => (i.done = true));
    // pedido de mesa é pago no fechamento da conta
    if (o.origin !== "Mesa" && !o.paid) { income(`${o.code} ${o.origin}`, orderTotal(o)); settle(o); }
    save(); render(); });
  on("[data-reopen]", (el) => { const o = state.orders.find((x) => x.id === el.dataset.reopen)!; o.status = "em_preparo"; save(); render(); });
  on("[data-toggle-paused]", (el) => { const p = state.products.find((x) => x.id === el.dataset.togglePaused)!; p.paused = !p.paused; save(); render(); });
  on("[data-stock]", (el) => { const [id, d] = el.dataset.stock!.split(":"); const s = state.stock.find((x) => x.id === id)!; s.qty = Math.max(0, s.qty + Number(d)); save(); render(); });
  on("[data-open-table]", (el) => { const t = state.tables.find((x) => x.id === Number(el.dataset.openTable))!; t.customer = "Cliente"; t.people = 2; t.openedAt = Date.now(); t.totalCents = 0; save(); render(); });
  on("[data-close-table]", (el) => {
    const t = state.tables.find((x) => x.id === Number(el.dataset.closeTable))!;
    const ways = [state.settings.payCounter && "balcão", state.settings.payCard && "maquininha", state.settings.payPix && "Pix"].filter(Boolean).join(", ");
    state.notifications.unshift(`Pagamento para conferir: Mesa ${t.id}, ${money(t.totalCents)}, formas aceitas: ${ways}.`);
    income(`Mesa ${t.id} fechada`, t.totalCents);
    state.orders.filter((o) => o.tableId === t.id).forEach(settle);
    t.customer = undefined; t.people = 0; t.totalCents = 0; t.openedAt = undefined; save(); render();
  });
  document.querySelectorAll("[data-check]").forEach((el) => el.addEventListener("change", () => {
    const [id, idx] = (el as HTMLInputElement).dataset.check!.split(":");
    const o = state.orders.find((x) => x.id === id)!; o.items[Number(idx)].done = (el as HTMLInputElement).checked; exported = ""; save(); render();
  }));
  on("[data-dtab]", (el) => { dtab = el.dataset.dtab as typeof dtab; cart.clear(); draft = emptyDraft(); render(); });
  on("[data-period]", (el) => { period = Number(el.dataset.period); render(); });
  (["table", "customer", "phone", "address", "when"] as const).forEach((k) => document.querySelector<HTMLInputElement>(`#new-${k}`)?.addEventListener("input", (e) => { draft[k] = (e.target as HTMLInputElement).value; }));
  document.querySelectorAll<HTMLInputElement>("[data-assign]").forEach((el) => el.addEventListener("change", () => { state.products.find((x) => x.id === el.dataset.assign)!.station = el.checked ? station : ""; save(); render(); }));
  const val = (id: string) => document.querySelector<HTMLInputElement>(`#pr-${id}`)!.value.trim();
  on("[data-edit-product]", (el) => { editProduct = el.dataset.editProduct!; photo = state.products.find((x) => x.id === editProduct)?.photo ?? ""; render(); });
  on("[data-del-cat]", (el) => { state.categories = state.categories.filter((c) => c !== el.dataset.delCat); save(); render(); });
  document.querySelector("#add-cat")?.addEventListener("click", () => {
    const name = document.querySelector<HTMLInputElement>("#cat-name")!.value.trim();
    if (name && !state.categories.some((c) => c.toLowerCase() === name.toLowerCase())) { state.categories.push(name); save(); render(); }
  });
  // reduz a foto antes de guardar no navegador
  document.querySelector("#pr-photo")?.addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const img = await createImageBitmap(file);
    const k = Math.min(1, 320 / Math.max(img.width, img.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    photo = canvas.toDataURL("image/jpeg", 0.8);
    const preview = document.querySelector<HTMLImageElement>("#pr-preview")!;
    preview.src = photo; preview.hidden = false;
  });
  document.querySelector("#save-product")?.addEventListener("click", () => {
    const priceCents = Math.round(Number(val("price").replace(/\./g, "").replace(",", ".")) * 100);
    if (!val("name") || !(priceCents > 0)) { document.querySelector("#pr-error")!.textContent = "Informe o nome e um preço válido."; return; }
    const data = { name: val("name"), priceCents, category: val("category"), prepMinutes: Number(val("prep")) || 0, photo, ncm: val("ncm"), cfop: val("cfop"), unit: val("unit") };
    const p = state.products.find((x) => x.id === editProduct);
    if (p) Object.assign(p, data); else state.products.push({ id: `p${Date.now()}`, station: "", ...data });
    editProduct = ""; photo = ""; save(); render();
  });
  document.querySelector("#del-product")?.addEventListener("click", () => { state.products = state.products.filter((x) => x.id !== editProduct); cart.delete(editProduct); editProduct = ""; photo = ""; save(); render(); });
  document.querySelector("#from")?.addEventListener("change", (e) => { from = (e.target as HTMLInputElement).value || from; if (to < from) to = from; exported = ""; render(); });
  document.querySelector("#to")?.addEventListener("change", (e) => { to = (e.target as HTMLInputElement).value || to; if (from > to) from = to; exported = ""; render(); });
  document.querySelector("#export")?.addEventListener("click", () => { exported = exportRows(); navigator.clipboard?.writeText(exported).catch(() => {}); render(); document.querySelector<HTMLTextAreaElement>("#export-text")!.select(); });
  document.querySelector("#add-pdv")?.addEventListener("click", () => {
    const label = document.querySelector<HTMLInputElement>("#pdv-name")!.value.trim();
    if (!label || [...state.stations.map((x) => x.label), "Encomendas"].some((x) => x.toLowerCase() === label.toLowerCase())) { document.querySelector("#pdv-error")!.textContent = "Digite um nome que ainda não exista."; return; }
    station = `s${Date.now()}`; state.stations.push({ id: station, label }); write("erp-station", station); picking = false; save(); render();
  });
  document.querySelector("#del-pdv")?.addEventListener("click", () => {
    if (state.stations.length === 1 || state.products.some((x) => x.station === station) || state.orders.some((o) => o.station === station && !isDelivery(o) && o.status !== "finalizado")) { document.querySelector("#pdv-error")!.textContent = "Antes, mova os produtos (em Cardápio) e finalize os pedidos deste PDV."; return; }
    state.stations = state.stations.filter((x) => x.id !== station); station = state.stations[0].id; write("erp-station", station); save(); render();
  });
  on("[data-return]", (el) => { returning = el.dataset.return!; render(); });
  on("[data-cancel-return]", () => { returning = ""; render(); });
  document.querySelector("#confirm-return")?.addEventListener("click", () => {
    const o = state.orders.find((x) => x.id === returning);
    if (o) { o.status = "em_preparo"; o.items.forEach((i) => (i.done = false)); }
    returning = ""; exported = ""; save(); render();
  });
  on("[data-board]", (el) => { board = el.dataset.board!; exported = ""; render(); });
  document.querySelector("#new-board")?.addEventListener("change", (e) => { board = (e.target as HTMLSelectElement).value; });
  document.querySelector("#add-board")?.addEventListener("click", () => {
    const label = document.querySelector<HTMLInputElement>("#board-name")!.value.trim();
    if (!label || state.boards.some((b) => b.label.toLowerCase() === label.toLowerCase())) { document.querySelector("#board-error")!.textContent = "Digite um nome que ainda não exista."; return; }
    board = `b${Date.now()}`; state.boards.push({ id: board, label }); exported = ""; save(); render();
  });
  document.querySelector("#del-board")?.addEventListener("click", () => {
    if (state.orders.some((o) => o.origin === "Encomenda" && (o.board ?? "b1") === board)) { document.querySelector("#board-error")!.textContent = "Esta lista tem encomendas e não pode ser excluída."; return; }
    state.boards = state.boards.filter((b) => b.id !== board); board = state.boards[0].id; save(); render();
  });
  document.querySelector("#pick")?.addEventListener("click", () => { picking = !picking; render(); });
  const searchEl = document.querySelector<HTMLInputElement>("#search");
  searchEl?.addEventListener("input", () => { search = searchEl.value; const pos = searchEl.selectionStart; render(); const n = document.querySelector<HTMLInputElement>("#search"); n?.focus(); n?.setSelectionRange(pos, pos); });
  document.querySelector("#login")?.addEventListener("click", () => {
    const u = state.users.find((x) => x.id === document.querySelector<HTMLSelectElement>("#who")!.value);
    if (u && u.pin === document.querySelector<HTMLInputElement>("#pin")!.value) { userId = u.id; view = manage ? "relatorios" : "mesas"; pinError = ""; } else pinError = "PIN incorreto";
    render();
  });
  document.querySelector("#logout")?.addEventListener("click", () => { userId = ""; editing = ""; cart.clear(); render(); });
  on("[data-edit]", (el) => { editing = el.dataset.edit!; render(); });
  document.querySelector("#save-user")?.addEventListener("click", () => {
    const name = document.querySelector<HTMLInputElement>("#us-name")!.value.trim();
    const pin = document.querySelector<HTMLInputElement>("#us-pin")!.value;
    const perms = [...document.querySelectorAll<HTMLInputElement>(".perm input:checked")].map((x) => x.value as View);
    if (!name || !/^\d{4}$/.test(pin) || !perms.length) { document.querySelector("#us-error")!.textContent = "Preencha o nome, um PIN de 4 números e ao menos uma permissão."; return; }
    const u = state.users.find((x) => x.id === editing);
    if (u) Object.assign(u, { name, pin, perms }); else state.users.push({ id: `u${Date.now()}`, name, pin, perms });
    editing = ""; save(); render();
  });
  document.querySelector("#del-user")?.addEventListener("click", () => { state.users = state.users.filter((x) => x.id !== editing); editing = ""; save(); render(); });
  document.querySelector("#new-origin")?.addEventListener("change", (e) => { newOrigin = (e.target as HTMLSelectElement).value as Origin; });
  document.querySelector("#clear-cart")?.addEventListener("click", () => { cart.clear(); render(); });
  document.querySelector("#clear-notes")?.addEventListener("click", () => { state.notifications = []; save(); render(); });
  document.querySelector("#join-tables")?.addEventListener("click", () => { state.notifications.unshift("Unir comandas: selecione as mesas ocupadas na versão de produto. Na demonstração, as contas já aparecem somadas por mesa."); save(); render(); });
  document.querySelector("#create-order")?.addEventListener("click", (e) => {
    const mode = (e.currentTarget as HTMLElement).dataset.mode as Mode;
    const fail = (msg: string) => { document.querySelector("#order-error")!.textContent = msg; };
    const t = newOrigin === "Mesa" ? state.tables.find((x) => x.id === Number(digits(draft.table))) : undefined;
    if (newOrigin === "Mesa" && !t) return fail("Informe uma mesa de 1 a 12.");
    const canSchedule = mode === "delivery" || mode === "encomenda" || (mode === "loja" && state.settings.clientSchedule);
    const scheduledFor = canSchedule && draft.when ? new Date(draft.when).getTime() : undefined;
    if (scheduledFor && scheduledFor <= Date.now()) return fail("Escolha um horário no futuro.");
    if (mode === "loja" && (!draft.customer.trim() || !draft.phone.trim())) return fail("Informe nome e celular.");
    if (mode === "loja") {
      const cfg = state.settings;
      if (newOrigin === "Encomenda" && !scheduledFor) return fail("Escolha a data e a hora da encomenda.");
      if (scheduledFor) {
        const d = new Date(scheduledFor), hour = d.toTimeString().slice(0, 5);
        const blocked = [...cart.keys()].map((id) => state.products.find((x) => x.id === id)!).filter((x) => x.schedulable === false);
        if (blocked.length) return fail(`Não aceita agendamento: ${blocked.map((x) => x.name).join(", ")}.`);
        if (scheduledFor < Date.now() + cfg.leadHours * 3_600_000) return fail(`Agende com pelo menos ${cfg.leadHours}h de antecedência.`);
        if (!cfg.weekDays.includes(d.getDay()) || hour < cfg.openAt || hour > cfg.closeAt) return fail(`Agendamento: ${cfg.weekDays.map((n) => DAYS[n]).join(", ")}, das ${cfg.openAt} às ${cfg.closeAt}.`);
      }
    }
    const customer = draft.customer.trim() || "Cliente";
    const items = [...cart].map(([id, qty]) => { const p = state.products.find((x) => x.id === id)!; return { productId: id, name: p.name, qty, priceCents: p.priceCents, done: false, paused: p.paused }; });
    // no balcão, um pedido por estação; delivery e encomenda ficam num pedido só
    const groups = mode === "balcao" ? [...state.stations, { id: "" }].map((st) => [st.id, items.filter((i) => state.products.find((x) => x.id === i.productId)!.station === st.id)] as const) : [[station, items] as const];
    for (const [st, part] of groups) {
      if (!part.length) continue;
      const order: Order = { id: `o${Date.now()}-${st}`, code: `#${state.seq++}`, station: st, origin: newOrigin, tableId: t?.id, table: t ? `Mesa ${t.id}` : undefined, phone: draft.phone.trim(), address: draft.address.trim() || undefined, scheduledFor, board: newOrigin === "Encomenda" ? board : undefined, customer, status: "novo", createdAt: Date.now(), items: part };
      // sem PDV: item pronto, não entra em fila de preparo
      if (mode === "balcao" && !st) { order.status = "finalizado"; if (!t) { income(`${order.code} ${order.origin}`, orderTotal(order)); settle(order); } }
      state.orders.unshift(order);
      if (t) t.totalCents += orderTotal(order);
    }
    if (t && !t.customer) { t.customer = customer; t.people = 1; t.openedAt = Date.now(); }
    cart.clear(); draft = emptyDraft();
    if (mode === "balcao") view = "mesas";
    else if (mode === "delivery") dtab = newOrigin === "Encomenda" || (scheduledFor && isoDay(scheduledFor) > isoDay(Date.now())) ? "agendados" : "delivery";
    else sent = "Pedido enviado. A loja vai confirmar.";
    save(); render();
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
    document.querySelectorAll<HTMLInputElement>(".set-sched").forEach((el) => { state.products.find((x) => x.id === el.value)!.schedulable = el.checked; });
    state.settings = {
      brand: document.querySelector<HTMLInputElement>("#set-brand")!.value.trim() || state.settings.brand,
      color: document.querySelector<HTMLInputElement>("#set-color")!.value,
      cashbackPct: Number(document.querySelector<HTMLInputElement>("#set-cashback")!.value) || 0,
      clientSchedule: document.querySelector<HTMLInputElement>("#set-schedule")!.checked,
      openAt: document.querySelector<HTMLInputElement>("#set-open")!.value || "00:00",
      closeAt: document.querySelector<HTMLInputElement>("#set-close")!.value || "23:59",
      leadHours: Number(document.querySelector<HTMLInputElement>("#set-lead")!.value) || 0,
      weekDays: [...document.querySelectorAll<HTMLInputElement>(".set-day:checked")].map((x) => Number(x.value)),
      payCounter: document.querySelector<HTMLInputElement>("#set-counter")!.checked,
      payCard: document.querySelector<HTMLInputElement>("#set-card")!.checked,
      payPix: document.querySelector<HTMLInputElement>("#set-pix")!.checked,
      pixKey: document.querySelector<HTMLInputElement>("#set-pixkey")!.value.trim(),
      feedbackEmail: document.querySelector<HTMLInputElement>("#set-feedback")!.value.trim(),
    };
    save(); render();
  });
  document.querySelector("#reset-demo")?.addEventListener("click", () => { state = seedState(); userId = ""; save(); render(); });
}

render();
window.addEventListener("hashchange", () => { manage = isManage(); view = manage ? "relatorios" : "mesas"; cart.clear(); pinError = ""; render(); });
// alterações feitas em outra aba (ex.: gerenciamento) aparecem aqui
window.addEventListener("storage", (e) => { if (e.key === KEY) { state = load(); render(); } });
setInterval(() => document.querySelectorAll<HTMLElement>("[data-timer]").forEach((el) => { el.textContent = elapsed(Number(el.dataset.timer)); }), 1000);
