import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Loading } from './components/ui';
import DashboardLayout from './components/layout/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import ScrollToTop from './components/ScrollToTop';

import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';

import Home from './pages/customer/Home';
import Catalog from './pages/customer/Catalog';
import PlantDetail from './pages/customer/PlantDetail';
import Consultation from './pages/customer/Consultation';
import Result from './pages/customer/Result';
import TopsisDetail from './pages/customer/TopsisDetail';
import History from './pages/customer/History';
import Favorites from './pages/customer/Favorites';
import Guide from './pages/customer/Guide';
import Compare from './pages/customer/Compare';

import AdminDashboard from './pages/admin/Dashboard';
import AdminPlants from './pages/admin/Plants';
import Criteria from './pages/admin/Criteria';
import Matrix from './pages/admin/Matrix';
import Analytics from './pages/admin/Analytics';
import AnalyticsDetail from './pages/admin/AnalyticsDetail';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-surface">
        <Loading label="Menyiapkan sesi Panambas..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace />;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/lupa-password" element={<ForgotPassword />} />

        <Route
          path="/app"
          element={
            <ProtectedRoute role="customer">
              <DashboardLayout area="customer" />
            </ProtectedRoute>
          }
        >
          <Route index element={<Home />} />
          <Route path="katalog" element={<Catalog />} />
          <Route path="katalog/:slug" element={<PlantDetail />} />
          <Route path="konsultasi" element={<Consultation />} />
          <Route path="hasil/:id" element={<Result />} />
          <Route path="hasil/:id/detail" element={<TopsisDetail />} />
          <Route path="riwayat" element={<History />} />
          <Route path="riwayat/:id" element={<Result />} />
          <Route path="riwayat/:id/detail" element={<TopsisDetail />} />
          <Route path="favorit" element={<Favorites />} />
          <Route path="panduan" element={<Guide />} />
          <Route path="perbandingan" element={<Compare />} />
          <Route path="profil" element={<Profile />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <DashboardLayout area="admin" />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="tanaman" element={<AdminPlants />} />
          <Route path="kriteria" element={<Criteria />} />
          <Route path="matriks" element={<Matrix />} />
          <Route path="analitik" element={<Analytics />} />
          <Route path="analitik/:id/detail" element={<AnalyticsDetail />} />
          <Route path="profil" element={<Profile />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
