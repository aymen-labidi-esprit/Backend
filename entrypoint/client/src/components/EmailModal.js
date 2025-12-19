import React, { useState, useEffect } from 'react';
import { X, Mail, Save, CheckCircle } from 'lucide-react';
import axios from 'axios';

const EmailModal = ({ services, onClose }) => {
  const [adminEmail, setAdminEmail] = useState('');
  const [serviceEmails, setServiceEmails] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await axios.get('http://localhost:4000/api/notifications');
      setAdminEmail(response.data.adminEmail || '');
      setServiceEmails(response.data.serviceEmails || {});
    } catch (error) {
      console.error('Error fetching email settings:', error);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.post('http://localhost:4000/api/notifications', {
        admin: adminEmail,
        services: serviceEmails
      });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Error saving email settings:', error);
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleServiceEmailChange = (serviceName, email) => {
    setServiceEmails(prev => ({
      ...prev,
      [serviceName]: email
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-white/20">
              <Mail className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white">
                Email Notifications
              </h3>
              <p className="text-sm text-cyan-100 font-semibold">
                Configure alert preferences
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/20 text-white transition-all duration-300"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto scrollbar-thin">
          {/* Admin Email */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Default Admin Email
            </label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/20 outline-none transition-all duration-300 text-slate-700 font-semibold"
            />
            <p className="mt-2 text-xs text-slate-500">
              This email will receive alerts for all services by default
            </p>
          </div>

          {/* Service-Specific Emails */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-3">
              Service-Specific Overrides
            </label>
            <div className="space-y-3">
              {services.map((service) => (
                <div
                  key={service.name}
                  className="flex items-center space-x-3 p-4 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <div className="flex-shrink-0 w-1/3">
                    <span className="text-sm font-bold text-slate-700">
                      {service.displayName}
                    </span>
                    <p className="text-xs text-slate-500 font-mono">:{service.port}</p>
                  </div>
                  <input
                    type="email"
                    value={serviceEmails[service.name] || ''}
                    onChange={(e) => handleServiceEmailChange(service.name, e.target.value)}
                    placeholder="Optional override"
                    className="flex-1 px-3 py-2 rounded-lg border-2 border-slate-300 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none transition-all duration-300 text-sm text-slate-700"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl font-semibold text-slate-700 bg-white border-2 border-slate-300 hover:bg-slate-50 transition-all duration-300"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || saved}
            className={`px-6 py-2.5 rounded-xl font-semibold text-white transition-all duration-300 flex items-center space-x-2 ${
              saved
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600'
                : 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 shadow-lg hover:shadow-cyan-500/50'
            }`}
          >
            {saved ? (
              <>
                <CheckCircle className="w-5 h-5" />
                <span>Saved!</span>
              </>
            ) : saving ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>Save Settings</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmailModal;
