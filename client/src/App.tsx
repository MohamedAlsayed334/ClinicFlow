import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AdminLayout } from "./components/AdminLayout";
import { RequireRole } from "./components/RequireRole";
import { ScrollToTop } from "./components/ScrollToTop";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import AdminAppointmentsPage from "./pages/AdminAppointmentsPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminDoctorFormPage from "./pages/AdminDoctorFormPage";
import AdminDoctorsPage from "./pages/AdminDoctorsPage";
import AdminReceptionPage from "./pages/AdminReceptionPage";
import AdminStaffPage from "./pages/AdminStaffPage";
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
            element={
              <RequireRole allowed={["admin"]}>
                <AdminLayout />
              </RequireRole>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="doctors" element={<AdminDoctorsPage />} />
            <Route path="doctors/new" element={<AdminDoctorFormPage />} />
            <Route path="doctors/:id/edit" element={<AdminDoctorFormPage />} />
            <Route path="appointments" element={<AdminAppointmentsPage />} />
            <Route path="reception" element={<AdminReceptionPage />} />
            <Route path="staff" element={<AdminStaffPage />} />
          </Route>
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
