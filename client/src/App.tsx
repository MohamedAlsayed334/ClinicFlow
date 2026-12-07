import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AdminLayout } from "./components/admin";
import { AppLayout } from "./components/layout";
import { RequireAdmin, RequireAuth } from "./components/RouteGuards";
import { AuthProvider } from "./context/AuthProvider";
import AdminAppointmentsPage from "./pages/AdminAppointmentsPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminDoctorFormPage from "./pages/AdminDoctorFormPage";
import AdminDoctorsPage from "./pages/AdminDoctorsPage";
import BookingConfirmationPage from "./pages/BookingConfirmationPage";
import DoctorBookingPage from "./pages/DoctorBookingPage";
import DoctorsPage from "./pages/DoctorsPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import LookupPage from "./pages/LookupPage";
import MyAppointmentsPage from "./pages/MyAppointmentsPage";
import NotFoundPage from "./pages/NotFoundPage";
import RegisterPage from "./pages/RegisterPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/doctors" element={<DoctorsPage />} />
        <Route path="/doctors/:id" element={<DoctorBookingPage />} />
        <Route path="/booking/:code" element={<BookingConfirmationPage />} />
        <Route path="/lookup" element={<LookupPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<RequireAuth />}>
          <Route path="/my-appointments" element={<MyAppointmentsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/doctors" element={<AdminDoctorsPage />} />
          <Route path="/admin/doctors/new" element={<AdminDoctorFormPage />} />
          <Route
            path="/admin/doctors/:id/edit"
            element={<AdminDoctorFormPage />}
          />
          <Route
            path="/admin/appointments"
            element={<AdminAppointmentsPage />}
          />
        </Route>
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
