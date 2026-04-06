import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, PackageSearch, Boxes, ChevronDown, Filter, X } from "lucide-react";
import { useGetFilterOptions } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

function Sidebar() {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Executive Overview", icon: LayoutDashboard },
    { href: "/proveedores", label: "Provider Analysis", icon: Users },
    { href: "/marca-conserva", label: "Brand & Conservation", icon: PackageSearch },
    { href: "/sku", label: "SKU Detail", icon: Boxes },
  ];

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border h-screen flex flex-col fixed left-0 top-0">
      <div className="p-6">
        <h1 className="text-xl font-bold text-sidebar-primary-foreground tracking-tight flex items-center gap-2">
          <div className="w-6 h-6 bg-primary rounded flex items-center justify-center">
            <span className="text-primary-foreground text-sm font-bold">G</span>
          </div>
          Green&Co
        </h1>
        <p className="text-xs text-muted-foreground mt-1 font-medium tracking-wider uppercase">Fill Rate Dashboard</p>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium ${isActive ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}>
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center text-sm font-medium text-sidebar-foreground">
            A
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-medium">Analyst User</span>
            <span className="text-xs text-muted-foreground">Green&Co HQ</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function GlobalFilters() {
  const { data: options } = useGetFilterOptions();
  const { filters, setFilter, resetFilters } = useFilters();

  const activeFiltersCount = Object.values(filters).filter(Boolean).length;

  return (
    <div className="bg-card border-b border-border sticky top-0 z-10 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mr-2">
          <Filter className="w-4 h-4" />
          Filters
        </div>

        <div className="w-48">
          <Select value={filters.proveedor} onValueChange={(val) => setFilter("proveedor", val === "all" ? "" : val)}>
            <SelectTrigger className="h-8 text-xs bg-muted/30">
              <SelectValue placeholder="Proveedor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Proveedores</SelectItem>
              {options?.proveedores?.map((opt) => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-32">
          <Select value={filters.semana} onValueChange={(val) => setFilter("semana", val === "all" ? "" : val)}>
            <SelectTrigger className="h-8 text-xs bg-muted/30">
              <SelectValue placeholder="Semana" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Semanas</SelectItem>
              {options?.semanas?.map((opt) => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-40">
          <Select value={filters.marca} onValueChange={(val) => setFilter("marca", val === "all" ? "" : val)}>
            <SelectTrigger className="h-8 text-xs bg-muted/30">
              <SelectValue placeholder="Marca" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Marcas</SelectItem>
              {options?.marcas?.map((opt) => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-40">
          <Select value={filters.conservacion} onValueChange={(val) => setFilter("conservacion", val === "all" ? "" : val)}>
            <SelectTrigger className="h-8 text-xs bg-muted/30">
              <SelectValue placeholder="Conservación" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Conservaciones</SelectItem>
              {options?.conservaciones?.map((opt) => (
                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activeFiltersCount > 0 && (
          <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 text-xs px-2 text-muted-foreground hover:text-foreground">
            <X className="w-3 h-3 mr-1" />
            Clear
            <Badge variant="secondary" className="ml-2 rounded-sm px-1 py-0 text-[10px] h-4">
              {activeFiltersCount}
            </Badge>
          </Button>
        )}
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <div className="flex-1 ml-64 flex flex-col">
        <GlobalFilters />
        <main className="flex-1 p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
