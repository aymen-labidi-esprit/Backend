import React, { useState, useEffect, useRef } from 'react';
import { X, Terminal, AlertCircle, CheckCircle, AlertTriangle } from 'lucide-react';

const LogsModal = ({ service, socket, onClose }) => {
  const [logs, setLogs] = useState([]);
  const logsEndRef = useRef(null);

  useEffect(() => {
    if (!socket) return;

    // Subscribe to logs
    socket.emit('subscribe_logs', service.name);

    // Listen for log history
    socket.on('log_history', (logHistory) => {
      setLogs(logHistory || []);
    });

    // Listen for new log chunks
    socket.on('log_chunk', (log) => {
      setLogs(prev => [...prev, log]);
    });

    // Cleanup
    return () => {
      socket.emit('unsubscribe_logs', service.name);
      socket.off('log_history');
      socket.off('log_chunk');
    };
  }, [socket, service.name]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const formatLogLine = (log) => {
    const escapedLog = log
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    let colorClass = 'text-slate-300';
    let icon = null;

    if (escapedLog.includes('ERROR') || escapedLog.includes('error')) {
      colorClass = 'text-rose-400 font-semibold';
      icon = <AlertCircle className="w-4 h-4 text-rose-400" />;
    } else if (escapedLog.includes('WARN') || escapedLog.includes('warning')) {
      colorClass = 'text-amber-400';
      icon = <AlertTriangle className="w-4 h-4 text-amber-400" />;
    } else if (escapedLog.includes('INFO') || escapedLog.includes('SUCCESS')) {
      colorClass = 'text-emerald-400';
      icon = <CheckCircle className="w-4 h-4 text-emerald-400" />;
    } else if (escapedLog.match(/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/)) {
      colorClass = 'text-cyan-400';
    } else if (escapedLog.includes('http://') || escapedLog.includes('https://')) {
      colorClass = 'text-indigo-400';
    }

    return { text: escapedLog, colorClass, icon };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="bg-gradient-to-r from-cyan-600 via-blue-600 to-purple-600 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-white/20">
              <Terminal className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white">
                {service.displayName}
              </h3>
              <p className="text-sm text-cyan-100 font-semibold">
                Real-time Logs Stream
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

        {/* Logs Content */}
        <div className="flex-1 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 overflow-y-auto scrollbar-thin">
          {logs.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Terminal className="w-16 h-16 text-slate-600 mx-auto mb-4 animate-pulse" />
                <p className="text-slate-400 font-semibold">No logs available yet...</p>
              </div>
            </div>
          ) : (
            <div className="font-mono text-sm space-y-1">
              {logs.map((log, index) => {
                const { text, colorClass, icon } = formatLogLine(log);
                return (
                  <div
                    key={index}
                    className={`flex items-start space-x-2 ${colorClass} leading-relaxed py-1 hover:bg-slate-800/50 rounded px-2 transition-colors`}
                  >
                    {icon && <span className="flex-shrink-0 mt-0.5">{icon}</span>}
                    <span dangerouslySetInnerHTML={{ __html: text }} />
                  </div>
                );
              })}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-800/50 border-t border-slate-700 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-slate-400">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="font-semibold">Live Stream Active</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">{logs.length} lines</span>
        </div>
      </div>
    </div>
  );
};

export default LogsModal;
