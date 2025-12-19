import React from 'react';
import {
  Play, Square, RotateCw, FileText, ExternalLink,
  Zap, CheckCircle2, Loader2, XCircle
} from 'lucide-react';

const ServiceCard = ({ service, index, onControl, onOpenLogs }) => {
  const getStatusConfig = (status) => {
    switch (status) {
      case 'UP':
        return {
          icon: CheckCircle2,
          text: 'ONLINE',
          color: 'from-emerald-500 to-teal-600',
          bg: 'bg-emerald-500/10',
          border: 'border-emerald-500/30',
          glow: 'shadow-emerald-500/50',
          pulse: true
        };
      case 'STARTING':
        return {
          icon: Loader2,
          text: 'STARTING',
          color: 'from-amber-500 to-orange-600',
          bg: 'bg-amber-500/10',
          border: 'border-amber-500/30',
          glow: 'shadow-amber-500/50',
          pulse: false
        };
      default:
        return {
          icon: XCircle,
          text: 'OFFLINE',
          color: 'from-slate-500 to-slate-600',
          bg: 'bg-slate-500/10',
          border: 'border-slate-500/30',
          glow: 'shadow-slate-500/50',
          pulse: false
        };
    }
  };

  const statusConfig = getStatusConfig(service.status);
  const StatusIcon = statusConfig.icon;
  const isRunning = service.status === 'UP' || service.status === 'STARTING';

  return (
    <div
      className="card-hover glass rounded-2xl p-6 border border-white/10 shadow-2xl animate-slide-up"
      style={{ animationDelay: `${index * 100}ms` }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center space-x-4">
          <div className={`relative p-3 rounded-xl bg-gradient-to-br ${statusConfig.color} shadow-lg ${statusConfig.glow}`}>
            <Zap className="w-6 h-6 text-white" />
            {statusConfig.pulse && (
              <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 animate-ping opacity-75"></div>
            )}
          </div>
          <div>
            <h3 className="text-xl font-bold text-white mb-1">
              {service.displayName}
            </h3>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-slate-400 font-mono px-2 py-1 rounded bg-slate-800/50">
                :{service.port}
              </span>
            </div>
          </div>
        </div>

        {/* Status Badge */}
        <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg ${statusConfig.bg} border ${statusConfig.border}`}>
          <StatusIcon className={`w-4 h-4 text-white ${statusConfig.pulse ? 'animate-pulse' : ''} ${service.status === 'STARTING' ? 'animate-spin' : ''}`} />
          <span className="text-xs font-bold text-white">
            {statusConfig.text}
          </span>
        </div>
      </div>

      {/* Control Buttons */}
      <div className="space-y-3">
        {/* Start/Stop/Restart */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => onControl(service.name, 'start')}
            disabled={isRunning}
            className={`flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
              isRunning
                ? 'bg-slate-800/30 text-slate-600 cursor-not-allowed border border-slate-700/50'
                : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg hover:shadow-emerald-500/50 hover:scale-105'
            }`}
          >
            <Play className="w-4 h-4" fill="currentColor" />
            <span className="hidden sm:inline">Start</span>
          </button>
          <button
            onClick={() => onControl(service.name, 'stop')}
            disabled={!isRunning}
            className={`flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
              !isRunning
                ? 'bg-slate-800/30 text-slate-600 cursor-not-allowed border border-slate-700/50'
                : 'bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white shadow-lg hover:shadow-rose-500/50 hover:scale-105'
            }`}
          >
            <Square className="w-4 h-4" fill="currentColor" />
            <span className="hidden sm:inline">Stop</span>
          </button>
          <button
            onClick={() => onControl(service.name, 'restart')}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-lg hover:shadow-cyan-500/50 transition-all duration-300 hover:scale-105"
          >
            <RotateCw className="w-4 h-4" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>

        {/* View Logs */}
        <button
          onClick={() => onOpenLogs(service)}
          className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-xl font-semibold text-sm bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 hover:text-indigo-200 border border-indigo-500/30 hover:border-indigo-500/50 transition-all duration-300"
        >
          <FileText className="w-4 h-4" />
          <span>View Logs</span>
        </button>

        {/* Links */}
        <div className="grid grid-cols-2 gap-2">
          <a
            href={service.serviceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 hover:text-purple-200 border border-purple-500/30 hover:border-purple-500/50 transition-all duration-300"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Service</span>
          </a>
          <a
            href={service.swaggerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 hover:text-purple-200 border border-purple-500/30 hover:border-purple-500/50 transition-all duration-300"
          >
            <FileText className="w-4 h-4" />
            <span>Docs</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default ServiceCard;
