
import React from 'react';
import { User, Review } from '../types';
import { Users, Zap, Bike, Euro, ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';

interface DashboardStatsProps {
  users: User[];
  reviews: Review[];
}

const DashboardStats: React.FC<DashboardStatsProps> = ({ users, reviews }) => {
  const totalUsers = users.length;
  const activeRides = users.filter(u => u.currentRideId).length;
  const totalRevenue = users.reduce((acc, u) => acc + (u.walletBalance > 0 ? 12.50 : 0), 0); // Mock calculation

  const StatCard = ({ title, value, sub, icon: Icon, trend }: any) => (
    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 bg-scoot-50 rounded-xl">
          <Icon className="w-6 h-6 text-scoot-600" />
        </div>
        {trend && (
           <div className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${trend === 'up' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              12%
           </div>
        )}
      </div>
      <h3 className="text-3xl font-bold text-slate-800 mb-1">{value}</h3>
      <p className="text-sm text-slate-500 font-medium">{title}</p>
      {sub && <p className="text-xs text-slate-400 mt-2">{sub}</p>}
    </div>
  );

  // Helper for mock map positioning (Paris approx) - Simplified version for dashboard
  const getMapPosition = (lat?: number, lng?: number) => {
    if(!lat || !lng) return { top: '50%', left: '50%' };
    const centerLat = 48.8566;
    const centerLng = 2.3522;
    const scale = 2000;
    const y = 50 - (lat - centerLat) * scale;
    const x = 50 + (lng - centerLng) * scale;
    return { top: `${Math.max(10, Math.min(90, y))}%`, left: `${Math.max(10, Math.min(90, x))}%` };
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Vue d'ensemble</h2>
          <p className="text-slate-500">Bienvenue, Admin. Voici l'état du réseau aujourd'hui.</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 animate-pulse">
            <Activity className="w-4 h-4" />
            Système Opérationnel
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard title="Utilisateurs Totaux" value={totalUsers} sub="+5 nouveaux ajd." icon={Users} trend="up" />
        <StatCard title="Trajets en Cours" value={activeRides} sub="En circulation" icon={Bike} trend="up" />
        <StatCard title="Revenus (Jour)" value={`€${totalRevenue.toFixed(2)}`} sub="Moy. €12 par trajet" icon={Euro} trend="up" />
        <StatCard title="État de la Flotte" value="98%" sub="Opérationnelle" icon={Zap} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm min-h-[300px] flex flex-col">
          <div className="flex justify-between items-center mb-6">
             <h3 className="font-bold text-slate-800">Carte de la Flotte (Temps Réel)</h3>
             <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-500">{users.filter(u=>u.lastLocation).length} connectés</span>
          </div>
          <div className="flex-1 bg-slate-100 rounded-xl relative overflow-hidden group border border-slate-200">
             {/* Abstract Map Representation */}
             <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]"></div>
             
             {/* Render all users with locations */}
             {users.map(user => {
                 if (!user.lastLocation) return null;
                 const isActive = !!user.currentRideId;
                 return (
                    <div 
                        key={user.id}
                        className="absolute w-3 h-3 transition-all duration-1000 group/marker"
                        style={getMapPosition(user.lastLocation.lat, user.lastLocation.lng)}
                    >
                        <div className={`w-3 h-3 rounded-full shadow-lg ${isActive ? 'bg-scoot-500 animate-pulse' : 'bg-slate-400'}`}></div>
                        {isActive && <div className="absolute inset-0 bg-scoot-500 rounded-full animate-ping opacity-50"></div>}
                        
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover/marker:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                            {user.name} ({isActive ? 'En trajet' : 'Inactif'})
                        </div>
                    </div>
                 );
             })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-6">Activité Récente</h3>
          <div className="space-y-6">
            {reviews.slice(0,3).map((review, i) => (
                <div key={i} className="flex gap-4 group cursor-pointer hover:bg-slate-50 p-2 rounded-lg -mx-2 transition-colors">
                    <div className="w-2 relative">
                        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-scoot-500"></div>
                        <div className="h-full w-0.5 bg-slate-100 mx-auto mt-2"></div>
                    </div>
                    <div className="pb-2">
                        <p className="text-sm font-semibold text-slate-800">Nouvel Avis de {review.userName}</p>
                        <p className="text-xs text-slate-500 line-clamp-2">"{review.comment}"</p>
                        <span className="text-[10px] font-mono text-slate-400 mt-1 block">{review.date}</span>
                    </div>
                </div>
            ))}
             <div className="flex gap-4 group cursor-pointer hover:bg-slate-50 p-2 rounded-lg -mx-2 transition-colors">
                 <div className="w-2 relative">
                        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-500"></div>
                 </div>
                 <div>
                     <p className="text-sm font-semibold text-slate-800">Alerte Système</p>
                     <p className="text-xs text-slate-500">Maintenance serveur prévue à 03:00.</p>
                 </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardStats;
