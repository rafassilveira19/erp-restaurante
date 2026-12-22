export type StationId = string;
export type Origin = "Mesa" | "Delivery" | "iFood" | "99Food" | "Retirada" | "Encomenda";
export type OrderStatus = "novo" | "em_preparo" | "finalizado";

export interface Product {
  id: string;
  name: string;
  priceCents: number;
  station: StationId;
  paused?: boolean;
  prepMinutes: number;
  category?: string;
  photo?: string;
  ncm?: string;
  cfop?: string;
  unit?: string;
  schedulable?: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  qty: number;
  priceCents: number;
  note?: string;
  done: boolean;
  paused?: boolean;
}

export interface Order {
  id: string;
  code: string;
  station: StationId;
  origin: Origin;
  table?: string;
  tableId?: number;
  phone?: string;
  paid?: boolean;
  paidAt?: number;
  scheduledFor?: number;
  board?: string;
  address?: string;
  customer: string;
  status: OrderStatus;
  createdAt: number;
  items: OrderItem[];
}

export const stations: { id: StationId; label: string; hint: string }[] = [
  { id: "atendimento", label: "Atendimento", hint: "Balcão e itens prontos" },
  { id: "cozinha", label: "Cozinha", hint: "Pratos e lanches" },
  { id: "cafe", label: "Café", hint: "Bebidas e sobremesas" },
];

export const origins: Origin[] = ["Mesa", "Delivery", "iFood", "99Food", "Retirada", "Encomenda"];

// Dados de exemplo editáveis. Troque pelos produtos reais do restaurante.
export const products: Product[] = [
  { id: "croissant-parma", name: "Croissant de Parma", priceCents: 2890, station: "atendimento", prepMinutes: 10 },
  { id: "croissant-nutella", name: "Croissant de Nutella com Morango", priceCents: 2690, station: "atendimento", prepMinutes: 10 },
  { id: "cookie", name: "Cookie de Chocolate", priceCents: 1290, station: "atendimento", prepMinutes: 5 },
  { id: "agua", name: "Água Mineral", priceCents: 600, station: "atendimento", prepMinutes: 2, paused: true },
  { id: "executivo", name: "Prato Executivo do Dia", priceCents: 3990, station: "cozinha", prepMinutes: 20 },
  { id: "sanduiche", name: "Sanduíche de Frango", priceCents: 2490, station: "cozinha", prepMinutes: 15 },
  { id: "omelete", name: "Omelete da Casa", priceCents: 2190, station: "cozinha", prepMinutes: 12 },
  { id: "sopa", name: "Sopa do Dia", priceCents: 1890, station: "cozinha", prepMinutes: 10, paused: true },
  { id: "espresso", name: "Espresso", priceCents: 900, station: "cafe", prepMinutes: 3 },
  { id: "cappuccino", name: "Cappuccino da Casa", priceCents: 1590, station: "cafe", prepMinutes: 6 },
  { id: "suco", name: "Suco de Laranja", priceCents: 1490, station: "cafe", prepMinutes: 5 },
  { id: "brownie", name: "Brownie com Sorvete", priceCents: 1990, station: "cafe", prepMinutes: 8, paused: true },
];

function item(productId: string, qty: number, note?: string): OrderItem {
  const p = products.find((x) => x.id === productId)!;
  return { productId, name: p.name, qty, priceCents: p.priceCents, note, done: false, paused: p.paused };
}

export function seedOrders(now = Date.now()): Order[] {
  const min = 60_000;
  return [
    { id: "o1", code: "#1042", station: "atendimento", origin: "Mesa", table: "Mesa 7", tableId: 7, customer: "Maria Clara", status: "novo", createdAt: now - 4 * min, items: [item("croissant-parma", 1), item("cookie", 2, "Aquecer um pouco")] },
    { id: "o2", code: "#1043", station: "atendimento", origin: "Retirada", customer: "Laura", status: "em_preparo", createdAt: now - 11 * min, items: [item("croissant-nutella", 1)] },
    { id: "o3", code: "#1044", station: "cozinha", origin: "Mesa", table: "Mesa 4", tableId: 4, customer: "Pamela", status: "novo", createdAt: now - 6 * min, items: [item("executivo", 2, "Um sem cebola"), item("omelete", 1)] },
    { id: "o4", code: "#1045", station: "cozinha", origin: "iFood", customer: "Delivery iFood", status: "em_preparo", createdAt: now - 18 * min, items: [item("sanduiche", 3)] },
    { id: "o5", code: "#1046", station: "cafe", origin: "Mesa", table: "Mesa 2", tableId: 2, customer: "Patricia", status: "novo", createdAt: now - 3 * min, items: [item("cappuccino", 1, "Com chantilly"), item("suco", 1)] },
    { id: "o6", code: "#1047", station: "cafe", origin: "99Food", customer: "Delivery 99Food", status: "em_preparo", createdAt: now - 9 * min, items: [item("espresso", 2)] },
    { id: "o7", code: "#1038", station: "atendimento", origin: "Mesa", table: "Mesa 9", tableId: 9, customer: "Carol", status: "finalizado", createdAt: now - 42 * min, items: [{ ...item("cookie", 1), done: true }] },
  ];
}
