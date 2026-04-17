import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FilterProvider } from "@/hooks/use-filters";
import { AppLayout } from "@/components/layout";
import NotFound from "@/pages/not-found";

import ExecutiveOverview from "@/pages/executive-overview";
import ProviderAnalysis from "@/pages/provider-analysis";
import BrandConservation from "@/pages/brand-conservation";
import SkuDetail from "@/pages/sku-detail";
import OcTracking from "@/pages/oc-tracking";
import OcPendientes from "@/pages/oc-pendientes";
import PlanDeAccion from "@/pages/plan-de-accion";
import QuiebresPage from "@/pages/quiebres";
import SobrestockPage from "@/pages/sobrestock";
import SobrestockPlanPage from "@/pages/sobrestock-plan";
import AlertaServicioPage from "@/pages/alerta-servicio";

const queryClient = new QueryClient();

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={ExecutiveOverview} />
        <Route path="/proveedores" component={ProviderAnalysis} />
        <Route path="/marca-conserva" component={BrandConservation} />
        <Route path="/sku" component={SkuDetail} />
        <Route path="/oc" component={OcTracking} />
        <Route path="/oc-pendientes" component={OcPendientes} />
        <Route path="/quiebres" component={QuiebresPage} />
        <Route path="/plan-de-accion" component={PlanDeAccion} />
        <Route path="/sobrestock" component={SobrestockPage} />
        <Route path="/sobrestock-plan" component={SobrestockPlanPage} />
        <Route path="/alerta-servicio" component={AlertaServicioPage} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <FilterProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
        </FilterProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
