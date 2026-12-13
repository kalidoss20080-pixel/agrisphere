import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, roleDashboardPath, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { I18nProvider } from './i18n/I18nContext';
import { Layout } from './components/Layout';
import { LoadingState } from './components/ui/Common';
import { LandingPage } from './pages/LandingPage';
import { LoginPage, OnboardingPage, RegisterPage, RoleSelectionPage } from './pages/AuthPages';
import { FarmerDashboard } from './pages/FarmerDashboard';
import { FarmManagementPage } from './pages/FarmManagementPage';
import { CropManagementPage } from './pages/CropManagementPage';
import { DiseaseDetectionPage } from './pages/DiseaseDetectionPage';
import { SoilIntelligencePage } from './pages/SoilIntelligencePage';
import { WeatherIntelligencePage } from './pages/WeatherIntelligencePage';
import { AdvisorPage } from './pages/AdvisorPage';
import { MarketIntelligencePage } from './pages/MarketIntelligencePage';
import { DemandForecastingPage } from './pages/DemandForecastingPage';
import { InventoryPage } from './pages/InventoryPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { BuyerDashboard } from './pages/BuyerDashboard';
import { OrderManagementPage } from './pages/OrderManagementPage';
import { SupplyChainPage } from './pages/SupplyChainPage';
import { ExpertDashboard } from './pages/ExpertDashboard';
import { ExpertCaseReviewPage } from './pages/ExpertCaseReviewPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { NotificationsPage, ProfilePage, SettingsPage } from './pages/AccountPages';

const queryClient = new QueryClient();

function Protected({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-10"><LoadingState message="Authenticating session..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={roleDashboardPath(user.role)} replace />;
  return <Layout>{children}</Layout>;
}

function PublicOrShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user) return <Layout>{children}</Layout>;
  return <div className="mx-auto max-w-7xl p-4 sm:p-6">{children}</div>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <NotificationProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/role-selection" element={<RoleSelectionPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />

                <Route path="/farmer" element={<Protected roles={['farmer', 'admin']}><FarmerDashboard /></Protected>} />
                <Route path="/farms" element={<Protected roles={['farmer', 'admin']}><FarmManagementPage /></Protected>} />
                <Route path="/crops" element={<Protected roles={['farmer', 'admin']}><CropManagementPage /></Protected>} />
                <Route path="/disease-detection" element={<Protected roles={['farmer', 'expert', 'admin']}><DiseaseDetectionPage /></Protected>} />
                <Route path="/soil" element={<Protected roles={['farmer', 'expert', 'admin']}><SoilIntelligencePage /></Protected>} />
                <Route path="/weather" element={<Protected roles={['farmer', 'expert', 'admin']}><WeatherIntelligencePage /></Protected>} />
                <Route path="/advisor" element={<Protected><AdvisorPage /></Protected>} />
                <Route path="/market" element={<Protected><MarketIntelligencePage /></Protected>} />
                <Route path="/forecasting" element={<Protected roles={['farmer', 'buyer', 'admin']}><DemandForecastingPage /></Protected>} />
                <Route path="/inventory" element={<Protected roles={['farmer', 'admin']}><InventoryPage /></Protected>} />

                <Route path="/marketplace" element={<PublicOrShell><MarketplacePage /></PublicOrShell>} />
                <Route path="/marketplace/:id" element={<PublicOrShell><ProductDetailsPage /></PublicOrShell>} />

                <Route path="/buyer" element={<Protected roles={['buyer', 'admin']}><BuyerDashboard /></Protected>} />
                <Route path="/orders" element={<Protected><OrderManagementPage /></Protected>} />
                <Route path="/supply-chain" element={<Protected><SupplyChainPage /></Protected>} />

                <Route path="/expert" element={<Protected roles={['expert', 'admin']}><ExpertDashboard /></Protected>} />
                <Route path="/expert/cases" element={<Protected roles={['expert', 'admin']}><ExpertCaseReviewPage /></Protected>} />
                <Route path="/expert/cases/:id" element={<Protected roles={['expert', 'admin']}><ExpertCaseReviewPage /></Protected>} />

                <Route path="/admin" element={<Protected roles={['admin']}><AdminDashboard /></Protected>} />
                <Route path="/notifications" element={<Protected><NotificationsPage /></Protected>} />
                <Route path="/profile" element={<Protected><ProfilePage /></Protected>} />
                <Route path="/settings" element={<Protected><SettingsPage /></Protected>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </NotificationProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
