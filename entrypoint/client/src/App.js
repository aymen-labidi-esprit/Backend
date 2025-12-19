import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import axios from 'axios';
import {
  Server, Settings, Bell, BellOff, Activity,
  Zap, TrendingUp, Shield
} from 'lucide-react';
import ServiceCard from './components/ServiceCard';
import LogsModal from './components/LogsModal';
import EmailModal from './components/EmailModal';
import StatsBar from './components/StatsBar';

function App() {
  const [services, setServices] = useState([]);
  const [socket, setSocket] = useState(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [currentService, setCurrentService] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Connect to Socket.io
    const newSocket = io();
    setSocket(newSocket);

    // Fetch initial data
    fetchServices();
    fetchNotificationSettings();

    // Auto-refresh every 5 seconds
    const interval = setInterval(() => {
      if (!showLogsModal) {
        fetchServices();
      }
    }, 5000);

    return () => {
      newSocket.close();
      clearInterval(interval);
    };
  }, [showLogsModal]);

  const fetchServices = async () => {
    try {
      const response = await axios.get('/api/services');
      if (response.data.success) {
        setServices(response.data.services);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching services:', error);
      setLoading(false);
    }
  };

  const fetchNotificationSettings = async () => {
    try {
      const response = await axios.get('http://localhost:4000/api/notifications');
      setNotificationsEnabled(response.data.enabled);
    } catch (error) {
      console.error('Error fetching notification settings:', error);
    }
  };

  const toggleNotifications = async () => {
    try {
      await axios.post('http://localhost:4000/api/notifications', {
        enabled: !notificationsEnabled
      });
      setNotificationsEnabled(!notificationsEnabled);
    } catch (error) {
      console.error('Error toggling notifications:', error);
    }
  };

  const handleServiceControl = async (serviceName, action) => {
    try {
      await axios.post(`/api/${action}/${serviceName}`);
      setTimeout(fetchServices, 1000);
    } catch (error) {
      console.error(`Error ${action}ing service:`, error);
      alert(`Failed to ${action} service`);
    }
  };

  const handleOpenLogs = (service) => {
    setCurrentService(service);
    setShowLogsModal(true);
  };

  return (
    <div className="min-h-screen pb-8">
      {/* Animated Background */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900"></div>
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDE0YzAtMS4xLS45LTItMi0ycy0yIC45LTIgMiAuOSAyIDIgMiAyLS45IDItMnoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-20"></div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 glass-white border-b border-white/10 shadow-2xl">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo & Title */}
            <div className="flex items-center space-x-4">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-2xl blur-lg opacity-75 animate-pulse-slow"></div>
                <div className="relative bg-gradient-to-r from-cyan-500 to-blue-600 p-3 rounded-2xl shadow-lg">
                  <Server className="w-8 h-8 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-3xl font-black text-gradient">
                  MicroServices
                </h1>
                <p className="text-sm text-cyan-400 font-semibold tracking-wide">
                  Command Center
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center space-x-4">
              {/* Notifications Toggle */}
              <button
                onClick={toggleNotifications}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-semibold transition-all duration-300 ${
                  notificationsEnabled
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg glow-sm'
                    : 'bg-slate-800/50 text-slate-400 border border-slate-700'
                }`}
              >
                {notificationsEnabled ? (
                  <Bell className="w-5 h-5" />
                ) : (
                  <BellOff className="w-5 h-5" />
                )}
                <span className="hidden sm:inline">Alerts</span>
              </button>

              {/* Settings */}
              <button
                onClick={() => setShowEmailModal(true)}
                className="p-2.5 rounded-xl bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700 hover:border-cyan-500 text-slate-300 hover:text-cyan-400 transition-all duration-300"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Stats Bar */}
      <StatsBar services={services} />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-slate-400 font-semibold">Loading services...</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
            {services.map((service, index) => (
              <ServiceCard
                key={service.name}
                service={service}
                index={index}
                onControl={handleServiceControl}
                onOpenLogs={handleOpenLogs}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      {showLogsModal && currentService && (
        <LogsModal
          service={currentService}
          socket={socket}
          onClose={() => setShowLogsModal(false)}
        />
      )}

      {showEmailModal && (
        <EmailModal
          services={services}
          onClose={() => setShowEmailModal(false)}
        />
      )}
    </div>
  );
}

export default App;
