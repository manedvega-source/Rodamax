import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import SettingsPage from "./pages/Settings";
import CashflowDashboard from "./pages/CashflowDashboard";
import Incomes from "./pages/Incomes";
import Expenses from "./pages/Expenses";
import Catalogs from "./pages/Catalogs";
import Reports from "./pages/Reports";
import Users from "./pages/Users";
import Clients from "./pages/Clients";
import ClientDetail from "./pages/ClientDetail";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import ServiceCatalogs from "./pages/ServiceCatalogs";
import Warranties from "./pages/Warranties";
import Sales from "./pages/Sales";
import StockCatalog from "./pages/StockCatalog";
import Quotes from "./pages/Quotes";
import QuoteDetail from "./pages/QuoteDetail";
import AccessPending from "./pages/AccessPending";
import DashboardLayout from "./components/DashboardLayout";
import { useAuth } from "./_core/hooks/useAuth";

function ProtectedApp() {
  const { user, loading } = useAuth();

  if (loading) return null;

  if (user && user.status !== "approved") {
    return <AccessPending />;
  }

  return (
    <DashboardLayout>
      <Switch>
        <Route path="/orders" component={Orders} />
        <Route path="/orders/:id" component={OrderDetail} />
        <Route path="/quotes" component={Quotes} />
        <Route path="/quotes/:id" component={QuoteDetail} />
        <Route path="/warranties" component={Warranties} />
        <Route path="/clients" component={Clients} />
        <Route path="/clients/:id" component={ClientDetail} />
        <Route path="/sales" component={Sales} />
        <Route path="/stock-catalog">
          {(user?.role === "admin" || user?.role === "mostrador") ? <StockCatalog /> : <Redirect to="/orders" />}
        </Route>
        <Route path="/cashflow" component={CashflowDashboard} />
        <Route path="/cashflow/incomes" component={Incomes} />
        <Route path="/cashflow/expenses" component={Expenses} />
        <Route path="/cashflow/catalogs">
          {user?.role === "admin" ? <Catalogs /> : <Redirect to="/orders" />}
        </Route>
        <Route path="/service-catalogs">
          {(user?.role === "admin" || user?.role === "mostrador") ? <ServiceCatalogs /> : <Redirect to="/orders" />}
        </Route>
        <Route path="/cashflow/reports">
          {user?.role === "admin" ? <Reports /> : <Redirect to="/orders" />}
        </Route>
        <Route path="/users">
          {user?.role === "admin" ? <Users /> : <Redirect to="/orders" />}
        </Route>
        <Route path="/settings" component={SettingsPage} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/dashboard">
        <Redirect to="/orders" />
      </Route>
      <Route path="/orders" component={ProtectedApp} />
      <Route path="/orders/:rest*" component={ProtectedApp} />
      <Route path="/quotes" component={ProtectedApp} />
      <Route path="/quotes/:rest*" component={ProtectedApp} />
      <Route path="/clients" component={ProtectedApp} />
      <Route path="/clients/:rest*" component={ProtectedApp} />
      <Route path="/warranties" component={ProtectedApp} />
      <Route path="/sales" component={ProtectedApp} />
      <Route path="/stock-catalog" component={ProtectedApp} />
      <Route path="/cashflow" component={ProtectedApp} />
      <Route path="/cashflow/:rest*" component={ProtectedApp} />
      <Route path="/service-catalogs" component={ProtectedApp} />
      <Route path="/users" component={ProtectedApp} />
      <Route path="/settings" component={ProtectedApp} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
