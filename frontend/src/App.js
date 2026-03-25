import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import LoginPage from "@/pages/LoginPage";
import AuthCallback from "@/pages/AuthCallback";
import Dashboard from "@/pages/Dashboard";
import ActivitiesPage from "@/pages/ActivitiesPage";
import ChallengesPage from "@/pages/ChallengesPage";
import FriendsPage from "@/pages/FriendsPage";
import FriendAnalyticsPage from "@/pages/FriendAnalyticsPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import InstallPrompt from "@/components/InstallPrompt";
import { useState, useEffect } from "react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function AppRouter() {
  const location = useLocation();
  
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }
  
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/activities" element={<ActivitiesPage />} />
      <Route path="/challenges" element={<ChallengesPage />} />
      <Route path="/friends" element={<FriendsPage />} />
      <Route path="/friends/:friendId/analytics" element={<FriendAnalyticsPage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AppRouter />
        <Toaster position="top-center" richColors />
        <InstallPrompt />
      </BrowserRouter>
    </div>
  );
}

export default App;
export { API };
