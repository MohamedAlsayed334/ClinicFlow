import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ar } from "./content/ar";
import DoctorDetailPage from "./pages/DoctorDetailPage";
import DoctorsPage from "./pages/DoctorsPage";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";
import PlaceholderPage from "./pages/PlaceholderPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/doctors" element={<DoctorsPage />} />
      <Route path="/doctors/:id" element={<DoctorDetailPage />} />
      <Route
        path="/booking/:code"
        element={<PlaceholderPage title={ar.routes.bookingTitle} />}
      />
      <Route
        path="/lookup"
        element={<PlaceholderPage title={ar.routes.lookupTitle} />}
      />
      <Route
        path="/login"
        element={<PlaceholderPage title={ar.routes.loginTitle} />}
      />
      <Route
        path="/register"
        element={<PlaceholderPage title={ar.routes.registerTitle} />}
      />
      <Route
        path="/my-appointments"
        element={<PlaceholderPage title={ar.routes.myAppointmentsTitle} />}
      />
      <Route
        path="/my-records"
        element={<PlaceholderPage title={ar.routes.myRecordsTitle} />}
      />
      <Route
        path="/doctor/appointments"
        element={<PlaceholderPage title={ar.routes.doctorAppointmentsTitle} />}
      />
      <Route
        path="/doctor/patients/:patientId"
        element={<PlaceholderPage title={ar.routes.doctorPatientFileTitle} />}
      />
      <Route
        path="/employee/appointments"
        element={
          <PlaceholderPage title={ar.routes.employeeAppointmentsTitle} />
        }
      />
      <Route path="/admin" element={<Navigate to="/admin/doctors" replace />} />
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
        element={<PlaceholderPage title={ar.routes.adminAppointmentsTitle} />}
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
