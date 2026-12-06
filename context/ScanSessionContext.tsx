import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type ScannedItem = {
  barcode: string;
  name: string;
  pricePaise: number;
  imageUrl: string | null;
  qty: number;
  productId?: string;
};

type ScanSessionContextValue = {
  items: ScannedItem[];
  addOrIncrement: (item: Omit<ScannedItem, 'qty'> & { qty?: number }) => void;
  setQty: (barcode: string, qty: number) => void;
  clear: () => void;
  totalUnits: number;
  totalPaise: number;
};

const ScanSessionContext = createContext<ScanSessionContextValue | null>(null);

export function ScanSessionProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ScannedItem[]>([]);

  const addOrIncrement = useCallback((item: Omit<ScannedItem, 'qty'> & { qty?: number }) => {
    setItems((prev) => {
      const idx = prev.findIndex((p) => p.barcode === item.barcode);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + (item.qty ?? 1) };
        return next;
      }
      return [
        ...prev,
        {
          barcode: item.barcode,
          name: item.name,
          pricePaise: item.pricePaise,
          imageUrl: item.imageUrl,
          productId: item.productId,
          qty: item.qty ?? 1,
        },
      ];
    });
  }, []);

  const setQty = useCallback((barcode: string, qty: number) => {
    setItems((prev) => {
      if (qty < 1) return prev.filter((p) => p.barcode !== barcode);
      return prev.map((p) => (p.barcode === barcode ? { ...p, qty } : p));
    });
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    const totalUnits = items.reduce((sum, i) => sum + i.qty, 0);
    const totalPaise = items.reduce((sum, i) => sum + i.pricePaise * i.qty, 0);
    return { items, addOrIncrement, setQty, clear, totalUnits, totalPaise };
  }, [items, addOrIncrement, setQty, clear]);

  return <ScanSessionContext.Provider value={value}>{children}</ScanSessionContext.Provider>;
}

export function useScanSession() {
  const ctx = useContext(ScanSessionContext);
  if (!ctx) throw new Error('useScanSession must be used within ScanSessionProvider');
  return ctx;
}
