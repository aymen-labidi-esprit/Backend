import React from 'react';
import { Activity, TrendingUp, Shield, Zap } from 'lucide-react';

const StatsBar = ({ services }) => {
  const stats = {
    total: services.length,
    online: services.filter(s => s.status === 'UP').length,
    offline: services.filter(s => s.status === 'STOPPED').length,
    starting: services.filter(s => s.status === 'STARTING').length
  };

  const uptime = stats.total > 0 ? Math.round((stats.online / stats.total) * 100) : 0;

  const statCards = [
    {
      label: 'Total Services',
      value: stats.total,
      icon: Shield,
      color: 'from-cyan-500 to-blue-600',
      bg: 'bg-cyan-500/10',
      border: 'border-cyan-500/30'
    },
    {
      label: 'Online',
      value: stats.online,
      icon: Activity,
      color: 'from-emerald-500 to-teal-600',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/30'
    },
    {
      label: 'Offline',
      value: stats.offline,
      icon: Zap,
      color: 'from-slate-500 to-slate-600',
      bg: 'bg-slate-500/10',
      border: 'border-slate-500/30'
    },
    {
      label: 'Uptime',
      value: `${uptime}%`,
      icon: TrendingUp,
      color: 'from-purple-500 to-pink-600',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/30'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="glass rounded-2xl p-5 border border-white/10 shadow-lg animate-slide-up"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2.5 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-400 mb-1">{stat.label}</p>
                <p className="text-3xl font-black text-white">{stat.value}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default StatsBar;
