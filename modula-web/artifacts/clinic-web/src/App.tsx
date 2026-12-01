import { useEffect } from "react";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useGetMe } from "@workspace/api-client-react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { PortalBrandMark, PORTAL_NAME } from "@/components/PortalBrandMark";

import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import ChangePasswordPage from "@/pages/change-password";
import ForgotPasswordPage from "@/pages/forgot-password";
import ResetPasswordPage from "@/pages/reset-password";
import SelectClinicPage from "@/pages/select-clinic";
import DashboardPage from "@/pages/dashboard";
import PatientsPage from "@/pages/patients";
import PatientDetailPage from "@/pages/patient-detail";
import PatientNewPage from "@/pages/patient-new";
import DoctorsPage from "@/pages/doctors";
import SecretariesPage from "@/pages/secretaries";
import ConversationsPage from "@/pages/conversations";
import ComunidadePage from "@/pages/comunidade";
import AgendaPage from "@/pages/agenda";
import LeadsPage from "@/pages/leads";
import ActivityPage from "@/pages/activity";
import BillingPage from "@/pages/billing";
import FinancePage from "@/pages/finance";
import BrandingPage from "@/pages/branding";
import ClinicsPage from "@/pages/clinics";
import ClinicDetailPage from "@/pages/clinic-detail";
import ProfilePage from "@/pages/profile";
import AdminClinicsPage from "@/pages/admin-clinics";
import AdminClinicDetailPage from "@/pages/admin-clinic-detail";
import PublicPagePage from "@/pages/public-page";
import PublicClinicPage from "@/pages/public-clinic";
import PublicPackagePage from "@/pages/public-package";
import LgpdPage from "@/pages/lgpd";
import FormsPage from "@/pages/forms";
import PackagesPage from "@/pages/packages";
import PackageDetailPage from "@/pages/package-detail";
import EnterpriseInquiryPage from "@/pages/enterprise-inquiry";
import AdminCommercialLeadsPage from "@/pages/admin-commercial-leads";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function HomeRedirect() {
  const { isSignedIn } = useAuth();
  if (isSignedIn) {
    return <Redirect to="/dashboard" />;
  }
  return (
    <div className="flex flex-col items-center justify-center min-h-[100dvh] bg-background text-foreground px-4">
      <div className="text-center max-w-md">
        <div className="flex flex-col items-center gap-3 mb-6">
          <PortalBrandMark size={56} />
          <p className="text-lg font-bold">{PORTAL_NAME}</p>
        </div>
        <a
          href={`${basePath}/login`}
          className="inline-flex items-center justify-center rounded-lg bg-primary text-white px-6 py-3 text-sm font-semibold shadow hover:bg-primary/90 transition-colors"
        >
          Acessar o Sistema
        </a>
        <p className="mt-4 text-sm text-muted-foreground">
          Conheça o{" "}
          <a href={`${basePath}/enterprise`} className="font-medium text-primary underline underline-offset-4">
            plano Enterprise
          </a>
          .
        </p>
      </div>
    </div>
  );
}

function AuthenticatedRoutes() {
  const { isSignedIn, isLoading, clinicId } = useAuth();
  const [location] = useLocation();
  const { data: me, isLoading: meLoading } = useGetMe({
    query: { enabled: isSignedIn, queryKey: ["me"] },
  });

  if (isLoading || meLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <Redirect to="/login" />;
  }

  // User not found in DB — needs profile completion (fallback for Clerk migration)
  if (!me) {
    return <Redirect to="/login" />;
  }

  // Enforce password change for professionals with a temporary password
  if (me.isTemporaryPassword && me.role === "profissional_saude") {
    return <Redirect to="/change-password" />;
  }

  // Clinic owner must select a clinic before accessing the dashboard
  if (me.role === "clinic_owner" && !clinicId && location !== "/select-clinic") {
    return <Redirect to="/select-clinic" />;
  }

  return (
    <Switch>
      {me.role === "super_admin" && (
        <Route path="/admin/clinics/:id" component={AdminClinicDetailPage} />
      )}
      {me.role === "super_admin" && (
        <Route path="/admin/clinics" component={AdminClinicsPage} />
      )}
      {me.role === "super_admin" && (
        <Route path="/admin/leads" component={AdminCommercialLeadsPage} />
      )}
      {me.role === "super_admin" && (
        <Route>
          <Redirect to="/admin/clinics" />
        </Route>
      )}
      <Route path="/select-clinic" component={SelectClinicPage} />
      <Route path="/dashboard" component={DashboardPage} />
      <Route path="/patients" component={PatientsPage} />
      {me.role === "secretaria" ? (
        <Route path="/patients/new">
          <Redirect to="/agenda" />
        </Route>
      ) : (
        <Route path="/patients/new" component={PatientNewPage} />
      )}
      <Route path="/patients/:patientId" component={PatientDetailPage} />
      {me.role === "clinic_owner" && (
        <Route path="/doctors" component={DoctorsPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/secretarias" component={SecretariesPage} />
      )}
      {(me.role === "clinic_owner" || me.role === "profissional_saude" || me.role === "secretaria") && (
        <Route path="/conversations" component={ConversationsPage} />
      )}
      <Route path="/comunidade" component={ComunidadePage} />
      {(me.role === "clinic_owner" || me.role === "profissional_saude" || me.role === "secretaria") && (
        <Route path="/agenda" component={AgendaPage} />
      )}
      {(me.role === "clinic_owner" || me.role === "secretaria") && (
        <Route path="/leads" component={LeadsPage} />
      )}
      {(me.role === "clinic_owner" || me.role === "profissional_saude") && (
        <Route path="/forms" component={FormsPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/activity" component={ActivityPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/billing" component={BillingPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/finance" component={FinancePage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/branding" component={BrandingPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/public-page" component={PublicPagePage} />
      )}
      {(me.role === "clinic_owner" || me.role === "secretaria") && (
        <Route path="/packages/:packageId" component={PackageDetailPage} />
      )}
      {(me.role === "clinic_owner" || me.role === "secretaria") && (
        <Route path="/packages" component={PackagesPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/lgpd" component={LgpdPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/clinics/:id" component={ClinicDetailPage} />
      )}
      {me.role === "clinic_owner" && (
        <Route path="/clinics" component={ClinicsPage} />
      )}
      <Route path="/profile" component={ProfilePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function QueryClientCacheInvalidator() {
  const { isSignedIn } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isSignedIn) {
      queryClient.clear();
    }
  }, [isSignedIn, queryClient]);

  return null;
}

function AppRouter() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <QueryClientCacheInvalidator />
        <Switch>
          <Route path="/" component={HomeRedirect} />
          <Route path="/login" component={LoginPage} />
          <Route path="/register" component={RegisterPage} />
          <Route path="/enterprise" component={EnterpriseInquiryPage} />
          <Route path="/change-password" component={ChangePasswordPage} />
          <Route path="/forgot-password" component={ForgotPasswordPage} />
          <Route path="/reset-password" component={ResetPasswordPage} />
          <Route path="/p/:slug" component={PublicClinicPage} />
          <Route path="/programa/:packageId" component={PublicPackagePage} />
          <Route component={AuthenticatedRoutes} />
        </Switch>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function App() {
  return (
    <TooltipProvider>
      <WouterRouter base={basePath}>
        <AppRouter />
      </WouterRouter>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;
