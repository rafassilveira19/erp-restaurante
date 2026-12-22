// Cardápio e QR Code: cliente vê só itens ativos e não pausados.
import type { MenuItem } from "../shared/types.js";

export function visibleToCustomer(items: MenuItem[]): MenuItem[] {
  return items.filter((item) => item.active && !item.paused);
}
