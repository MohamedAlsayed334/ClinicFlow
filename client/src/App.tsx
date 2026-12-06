import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ar } from "./content/ar";
import { RequireRole } from "./components/RequireRole";
import { ScrollToTop } from "./components/ScrollToTop";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import BookingConfirmationPage from "./pages/BookingConfirmationPage";
import DoctorAppointmentsPage from "./pages/DoctorAppointmentsPage";
import DoctorDetailPage from "./pages/DoctorDetailPage";
import DoctorPatientFilePage from "./pages/DoctorPatientFilePage";
import DoctorsPage from "./pages/DoctorsPage";
import EmployeeAppointmentsPage from "./pages/EmployeeAppointmentsPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import LookupPage from "./pages/LookupPage";
import MyAppointmentsPage from "./pages/MyAppointmentsPage";
import MyRecordsPage from "./pages/MyRecordsPage";
import NotFoundPage from "./pages/NotFoundPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import RegisterPage from "./pages/RegisterPage";

export function AppRoutes() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/doctors" element={<DoctorsPage />} />
          <Route path="/doctors/:id" element={<DoctorDetailPage />} />
          <Route path="/booking/:code" element={<BookingConfirmationPage />} />
          <Route path="/lookup" element={<LookupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/my-appointments"
            element={
              <RequireRole allowed={["patient"]}>
                <MyAppointmentsPage />
              </RequireRole>
            }
          />
          <Route
            path="/my-records"
            element={
              <RequireRole allowed={["patient"]}>
                <MyRecordsPage />
              </RequireRole>
            }
          />
          <Route
            path="/doctor/appointments"
            element={
              <RequireRole allowed={["doctor"]}>
                <DoctorAppointmentsPage />
              </RequireRole>
            }
          />
          <Route
            path="/doctor/patients/:patientId"
            element={
              <RequireRole allowed={["doctor"]}>
                <DoctorPatientFilePage />
              </RequireRole>
            }
          />
          <Route
            path="/employee/appointments"
            element={
              <RequireRole allowed={["employee", "admin"]}>
                <EmployeeAppointmentsPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin"
            element={<Navigate to="/admin/doctors" replace />}
          />
          <Route
            path="/admin/doctors"
            element={<PlaceholderPage title={ar.routes.adminDoctorsTitle} />}
          />
          <Route
            path="/admin/doctors/new"
            element={<PlaceholderPage title={ar.routes.adminDoctorNewTitle} />}
          />
          <Route
            path="/admin/doctors/:id/edit"
            element={<PlaceholderPage title={ar.routes.adminDoctorEditTitle} />}
          />
          <Route
            path="/admin/appointments"
            element={
              <PlaceholderPage title={ar.routes.adminAppointmentsTitle} />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
