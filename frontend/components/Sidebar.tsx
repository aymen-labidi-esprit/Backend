import React from 'react';
import { ViewState } from '../types';
import { LayoutDashboard, Users, MessageSquareText, Star, LogOut, Zap, Webhook } from 'lucide-react';

interface SidebarProps {
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentView, setCurrentView }) => {
  const menuItems = [
    { id: ViewState.DASHBOARD, label: 'Tableau de Bord', icon: LayoutDashboard },
    { id: ViewState.USERS, label: 'Utilisateurs', icon: Users },
    { id: ViewState.MESSAGING, label: 'Messagerie Direct', icon: MessageSquareText },
    { id: ViewState.REVIEWS, label: 'Avis Clients', icon: Star },
    { id: ViewState.API, label: 'API & Intégrations', icon: Webhook },
  ];

  return (
    <div className="w-64 bg-slate-900 text-white flex flex-col h-full shadow-xl">
      <div className="p-6 flex items-center gap-3 border-b border-slate-800">
        <div className="bg-scoot-500 p-2 rounded-lg">
          <Zap className="w-6 h-6 text-white fill-current" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">ScootAdmin</h1>
          <span className="text-xs text-slate-400 uppercase tracking-widest">Gestionnaire</span>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive 
                  ? 'bg-scoot-600 text-white shadow-lg shadow-scoot-900/20' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <item.icon className={`w-5 h-5 ${isActive ? 'animate-pulse' : ''}`} />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors">
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Déconnexion</span>
        </button>
        <div className="mt-4 px-2 text-xs text-slate-600 text-center">
          v2.6.0 • Propulsé par Gemini
        </div>
      </div>
    </div>
  );
};

export default Sidebar;