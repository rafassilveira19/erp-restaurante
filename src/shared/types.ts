export const stations = ["atendimento", "cozinha", "cafe"] as const;
export type Station = (typeof stations)[number];

export type OrderStatus = "novo" | "em_preparo" | "finalizado";

export interface MenuItem {
  id: string;
  name: string;
  priceCents: number;
  station: Station;
  active: boolean;
  paused: boolean;
}
