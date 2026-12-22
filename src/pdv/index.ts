// PDVs separados por estação: Atendimento, Cozinha e Café.
// Cada PDV tem 3 abas: Novo pedido, Pedidos e Finalizados.
export const pdvTabs = ["novo_pedido", "pedidos", "finalizados"] as const;
export type PdvTab = (typeof pdvTabs)[number];
