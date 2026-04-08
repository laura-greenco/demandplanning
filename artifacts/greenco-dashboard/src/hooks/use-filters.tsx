import React, { createContext, useContext, useState, ReactNode } from "react";

export type Granularity = "week" | "month" | "year";
export type ComparisonMode = "none" | "previous_period";

export interface FilterState {
  semanaFrom: string;
  semanaTo: string;
  granularity: Granularity;
  comparisonMode: ComparisonMode;
  proveedor: string;
  marca: string;
  conservacion: string;
}

interface FilterContextType {
  filters: FilterState;
  setFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  setPeriod: (from: string, to: string) => void;
  resetFilters: () => void;
}

const defaultFilters: FilterState = {
  semanaFrom: "",
  semanaTo: "",
  granularity: "week",
  comparisonMode: "none",
  proveedor: "",
  marca: "",
  conservacion: "",
};

const FilterContext = createContext<FilterContextType | undefined>(undefined);

export function FilterProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<FilterState>(defaultFilters);

  const setFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const setPeriod = (from: string, to: string) => {
    setFilters((prev) => ({ ...prev, semanaFrom: from, semanaTo: to }));
  };

  const resetFilters = () => setFilters(defaultFilters);

  return (
    <FilterContext.Provider value={{ filters, setFilter, setPeriod, resetFilters }}>
      {children}
    </FilterContext.Provider>
  );
}

export function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error("useFilters must be used within FilterProvider");
  return ctx;
}
