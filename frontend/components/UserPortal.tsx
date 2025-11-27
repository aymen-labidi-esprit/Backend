
import React, { useState, useEffect, useRef } from 'react';
import { User, Ride, Review, ChatSession, Message, ConnectedApp, ApiScope } from '../types';
import { MapPin, CreditCard, Clock, Star, Send, Shield, Battery, Navigation, Leaf, History, User as UserIcon, LogOut, Phone, MessageSquare, Plug, Check, X, Info, Lock } from 'lucide-react';
import { MOCK_APPS } from '../constants';

interface UserPortalProps {
  user: User;
  rides: Ride[];
  chat?: ChatSession;
  reviews: Review[];
  onSendMessage: (text: string) => void;
  onBackToAdmin?: () => void;
}

const UserPortal: React.FC<UserPortalProps> = ({ user, rides, chat, reviews, onSendMessage, onBackToAdmin }) => {
  const [activeTab, setActiveTab] = useState<'home' | 'rides' | 'chat' | 'profile' | 'integrations'>('home');
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Integrations State
  const [availableApps] = useState<ConnectedApp[]>(MOCK_APPS.filter(a => a.type === 'Partenaire' || a.type === 'Interne'));
  const [connectedApps, setConnectedApps] = useState<string[]>(['app_1']); // Mock existing connections by ID
  const [authorizingApp, setAuthorizingApp] = useState<ConnectedApp | null>(null);
  const [selectedScopes, setSelectedScopes] = useState<ApiScope[]>([]);

  // Auto-scroll chat
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeTab, chat?.messages]);

  const handleSend = () => {
    if (inputMessage.trim()) {
      onSendMessage(inputMessage);
      setInputMessage('');
    }
  };

  const handleConnectClick = (app: ConnectedApp) => {
    setAuthorizingApp(app);
    // Pre-select all scopes by default
    setSelectedScopes(app.scopes);
  };

  const toggleScope = (scope: ApiScope) => {
      // Logic: Some scopes might be mandatory, but for this demo allow toggling
      if (selectedScopes.includes(scope)) {
          setSelectedScopes(prev => prev.filter(s => s !== scope));
      } else {
          setSelectedScopes(prev => [...prev, scope]);
      }
  };

  const confirmAuthorization = () => {
      if (authorizingApp) {
          setConnectedApps(prev => [...prev, authorizingApp.id]);
          setAuthorizingApp(null);
      }
  };

  const handleDisconnect = (appId: string) => {
      if(confirm("Révoquer l'accès à cette application ?")) {
          setConnectedApps(prev => prev.filter(id => id !== appId));
      }
  };

  const userRides = rides.filter(r => r.userId === user.id);
  const userReviews = reviews.filter(r => r.userId === user.id);

  // Mock Map Background
  const MapBackground = () => (
    <div className="absolute inset-0 z-0 bg-slate-100 overflow-hidden pointer-events-none opacity-50">
        <div className="absolute inset-0 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:20px_20px]"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-100 rounded-full blur-3xl opacity-30"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row max-w-7xl mx-auto overflow-hidden shadow-2xl rounded-xl border border-slate-200 my-4 h-[calc(100vh-2rem)]">
      
      {/* Mobile-style Sidebar / Navigation */}
      <div className="w-full md:w-64 bg-white border-r border-slate-200 flex flex-col z-10">
        <div className="p-6 border-b border-slate-100 flex items-center gap-3">
             <div className="w-10 h-10 rounded-full bg-scoot-500 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-scoot-200">
                {user.name.charAt(0)}
             </div>
             <div>
                 <h2 className="font-bold text-slate-800 leading-tight">{user.name}</h2>
                 <p className="text-xs text-slate-500">Membre Premium</p>
             </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
            <button onClick={() => setActiveTab('home')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'home' ? 'bg-scoot-50 text-scoot-600 font-bold' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Navigation className="w-5 h-5" /> Accueil
            </button>
            <button onClick={() => setActiveTab('rides')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'rides' ? 'bg-scoot-50 text-scoot-600 font-bold' : 'text-slate-500 hover:bg-slate-50'}`}>
                <History className="w-5 h-5" /> Mes Trajets
            </button>
            <button onClick={() => setActiveTab('chat')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'chat' ? 'bg-scoot-50 text-scoot-600 font-bold' : 'text-slate-500 hover:bg-slate-50'}`}>
                <MessageSquare className="w-5 h-5" /> Support
                {chat && chat.unreadCount > 0 && <span className="ml-auto bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{chat.unreadCount}</span>}
            </button>
            <button onClick={() => setActiveTab('integrations')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'integrations' ? 'bg-scoot-50 text-scoot-600 font-bold' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Plug className="w-5 h-5" /> Intégrations
            </button>
            <button onClick={() => setActiveTab('profile')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'profile' ? 'bg-scoot-50 text-scoot-600 font-bold' : 'text-slate-500 hover:bg-slate-50'}`}>
                <UserIcon className="w-5 h-5" /> Profil
            </button>
        </nav>

        <div className="p-4 border-t border-slate-100">
             <div className="bg-slate-900 rounded-xl p-4 text-white mb-4">
                <div className="text-xs opacity-70 mb-1">Mon Solde</div>
                <div className="text-2xl font-bold flex items-center gap-2">
                    €{user.walletBalance.toFixed(2)}
                    <button className="ml-auto bg-white/20 hover:bg-white/30 p-1.5 rounded-lg transition-colors"><CreditCard className="w-4 h-4"/></button>
                </div>
             </div>
             {onBackToAdmin && (
                 <button onClick={onBackToAdmin} className="w-full text-xs text-slate-400 hover:text-slate-600 flex items-center justify-center gap-2 py-2">
                    <LogOut className="w-3 h-3" /> Retour Admin
                 </button>
             )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 relative overflow-y-auto bg-slate-50/50">
        
        {/* TAB: HOME */}
        {activeTab === 'home' && (
            <div className="p-8 space-y-6 relative h-full flex flex-col">
                <div className="flex justify-between items-end mb-4 z-10">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-800">Bonjour, {user.name.split(' ')[0]} !</h1>
                        <p className="text-slate-500">Prêt pour un tour ? Voici les trottinettes à proximité.</p>
                    </div>
                    {user.currentRideId && (
                         <div className="bg-scoot-500 text-white px-4 py-2 rounded-full font-bold shadow-lg shadow-scoot-200 animate-pulse flex items-center gap-2">
                            <Clock className="w-4 h-4" /> Trajet en cours
                         </div>
                    )}
                </div>

                {/* Map View Simulation */}
                <div className="flex-1 bg-white rounded-3xl shadow-sm border border-slate-200 relative overflow-hidden group min-h-[400px]">
                     <MapBackground />
                     
                     {/* User Pin */}
                     <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
                        <div className="w-16 h-16 rounded-full bg-scoot-500/20 animate-ping absolute"></div>
                        <div className="w-4 h-4 bg-scoot-600 border-2 border-white rounded-full shadow-lg z-20"></div>
                        <div className="mt-2 bg-white px-3 py-1.5 rounded-xl shadow-lg text-xs font-bold text-slate-700 flex items-center gap-2">
                            <Navigation className="w-3 h-3 text-scoot-500" /> 
                            {user.lastLocation?.address || "Position inconnue"}
                        </div>
                     </div>

                     {/* Nearby Scooters Mock */}
                     <div className="absolute top-[40%] left-[60%] z-10 cursor-pointer hover:scale-110 transition-transform">
                        <div className="w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center border-2 border-scoot-500">
                            <Battery className="w-4 h-4 text-scoot-600" />
                        </div>
                        <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">85%</div>
                     </div>
                     <div className="absolute top-[60%] left-[30%] z-10 cursor-pointer hover:scale-110 transition-transform">
                        <div className="w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center border-2 border-amber-500">
                            <Battery className="w-4 h-4 text-amber-600" />
                        </div>
                        <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">40%</div>
                     </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 z-10">
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                        <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600"><Leaf className="w-6 h-6"/></div>
                        <div>
                            <div className="text-2xl font-bold text-slate-800">{user.telemetry?.co2Saved || 0}kg</div>
                            <div className="text-xs text-slate-500 font-bold uppercase">CO2 Économisé</div>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                        <div className="p-3 bg-blue-50 rounded-xl text-blue-600"><Navigation className="w-6 h-6"/></div>
                        <div>
                            <div className="text-2xl font-bold text-slate-800">{user.telemetry?.distanceTraveled || 0}km</div>
                            <div className="text-xs text-slate-500 font-bold uppercase">Distance Totale</div>
                        </div>
                    </div>
                    <div className="bg-gradient-to-br from-scoot-500 to-scoot-600 p-4 rounded-2xl shadow-lg shadow-scoot-200 text-white flex items-center justify-between cursor-pointer hover:opacity-90 transition-opacity">
                         <div className="font-bold">Scanner <br/>pour partir</div>
                         <div className="bg-white/20 p-2 rounded-lg">
                            <Clock className="w-6 h-6" />
                         </div>
                    </div>
                </div>
            </div>
        )}

        {/* TAB: RIDES */}
        {activeTab === 'rides' && (
            <div className="p-8 max-w-3xl mx-auto">
                 <h2 className="text-2xl font-bold text-slate-800 mb-6">Historique des Trajets</h2>

                 {/* Paused Rides Section */}
                 {userRides.filter(r => r.status === 'Pausé').length > 0 && (
                    <div className="mb-6">
                        <h3 className="text-lg font-bold text-amber-600 mb-3 flex items-center gap-2">
                            <Clock className="w-5 h-5" /> Trajets en Pause
                        </h3>
                        <div className="space-y-3">
                            {userRides.filter(r => r.status === 'Pausé').map(ride => (
                                <div key={ride.id} className="bg-gradient-to-r from-amber-50 to-orange-50 p-5 rounded-2xl border-2 border-amber-200 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4 animate-pulse">
                                     <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600">
                                            <Clock className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <div className="font-bold text-slate-800">{ride.startLocation} <span className="text-slate-400 font-normal">➔</span> {ride.endLocation || '...'}</div>
                                            <div className="text-xs text-amber-700 flex gap-2 mt-1">
                                                <span>{ride.startTime}</span>
                                                <span>•</span>
                                                <span>{ride.duration} min</span>
                                                {ride.pausedAt && <><span>•</span><span>Pausé à {new Date(ride.pausedAt).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})}</span></>}
                                            </div>
                                        </div>
                                     </div>
                                     <div className="flex items-center gap-4 pl-16 md:pl-0 border-t md:border-0 border-amber-100 pt-3 md:pt-0">
                                        <div className="text-right">
                                            <div className="font-mono font-bold text-slate-800">€{ride.cost.toFixed(2)}</div>
                                            <div className="text-[10px] font-bold uppercase px-3 py-1 rounded-full bg-amber-500 text-white shadow-sm">
                                                ⏸ {ride.status}
                                            </div>
                                        </div>
                                        <button className="bg-scoot-500 text-white px-4 py-2 rounded-lg hover:bg-scoot-600 transition-colors text-sm font-bold">
                                            Reprendre
                                        </button>
                                     </div>
                                </div>
                            ))}
                        </div>
                    </div>
                 )}

                 {/* All Other Rides */}
                 <h3 className="text-lg font-bold text-slate-700 mb-3">Tous les trajets</h3>
                 <div className="space-y-4">
                    {userRides.filter(r => r.status !== 'Pausé').map(ride => (
                        <div key={ride.id} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                             <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                                    <MapPin className="w-6 h-6" />
                                </div>
                                <div>
                                    <div className="font-bold text-slate-800">{ride.startLocation} <span className="text-slate-400 font-normal">➔</span> {ride.endLocation || '...'}</div>
                                    <div className="text-xs text-slate-500 flex gap-2 mt-1">
                                        <span>{ride.startTime}</span>
                                        <span>•</span>
                                        <span>{ride.duration} min</span>
                                    </div>
                                </div>
                             </div>
                             <div className="flex items-center gap-4 pl-16 md:pl-0 border-t md:border-0 border-slate-50 pt-3 md:pt-0">
                                <div className="text-right">
                                    <div className="font-mono font-bold text-slate-800">€{ride.cost.toFixed(2)}</div>
                                    <div className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full inline-block ${
                                        ride.status === 'Terminé' ? 'bg-slate-100 text-slate-500' :
                                        ride.status === 'En cours' ? 'bg-scoot-100 text-scoot-600' :
                                        'bg-red-100 text-red-600'
                                    }`}>
                                        {ride.status}
                                    </div>
                                </div>
                                <button className="text-slate-300 hover:text-scoot-500"><Star className="w-5 h-5"/></button>
                             </div>
                        </div>
                    ))}
                    {userRides.filter(r => r.status !== 'Pausé').length === 0 && <div className="text-center py-10 text-slate-400">Aucun trajet effectué.</div>}
                 </div>
            </div>
        )}

        {/* TAB: CHAT */}
        {activeTab === 'chat' && (
            <div className="flex flex-col h-full bg-white">
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                    <div>
                        <h2 className="font-bold text-slate-800">Service Client</h2>
                        <p className="text-xs text-slate-500">Temps de réponse moyen: &lt; 5 min</p>
                    </div>
                    <div className="bg-white p-2 rounded-full shadow-sm">
                        <Phone className="w-4 h-4 text-scoot-600" />
                    </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30">
                     {chat?.messages.map(msg => {
                         const isMe = msg.senderId === user.id;
                         return (
                             <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                 <div className={`max-w-[75%] p-4 rounded-2xl shadow-sm text-sm ${isMe ? 'bg-scoot-600 text-white rounded-br-none' : 'bg-white border border-slate-100 text-slate-700 rounded-bl-none'}`}>
                                     {msg.text}
                                     <div className={`text-[10px] mt-1 text-right ${isMe ? 'text-scoot-200' : 'text-slate-400'}`}>{msg.timestamp}</div>
                                 </div>
                             </div>
                         )
                     })}
                     <div ref={messagesEndRef} />
                </div>

                <div className="p-4 border-t border-slate-100 flex gap-3 bg-white">
                    <input 
                        type="text" 
                        value={inputMessage}
                        onChange={(e) => setInputMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                        placeholder="Écrivez votre message..."
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-scoot-500 focus:outline-none"
                    />
                    <button onClick={handleSend} className="bg-scoot-600 hover:bg-scoot-700 text-white p-3 rounded-xl transition-colors shadow-lg shadow-scoot-200">
                        <Send className="w-5 h-5" />
                    </button>
                </div>
            </div>
        )}

        {/* TAB: INTEGRATIONS */}
        {activeTab === 'integrations' && (
            <div className="p-8 max-w-4xl mx-auto space-y-8">
                 <div className="flex items-center justify-between">
                     <div>
                        <h2 className="text-2xl font-bold text-slate-800">Apps Connectées</h2>
                        <p className="text-slate-500">Gérez les services qui ont accès à votre compte ScootLibre.</p>
                     </div>
                     <div className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2">
                         <Shield className="w-4 h-4" /> Sécurisé par OAuth 2.0
                     </div>
                 </div>

                 {/* My Apps */}
                 <div className="space-y-4">
                     {availableApps.filter(app => connectedApps.includes(app.id)).map(app => (
                         <div key={app.id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-5">
                             <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-100">
                                 {app.icon || app.name.substring(0,2)}
                             </div>
                             <div className="flex-1">
                                 <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                                     {app.name} 
                                     <Check className="w-4 h-4 text-emerald-500 bg-emerald-50 rounded-full p-0.5" />
                                 </h3>
                                 <p className="text-sm text-slate-500">{app.description}</p>
                                 <div className="mt-2 flex flex-wrap gap-2">
                                     {app.scopes.map(scope => (
                                         <span key={scope} className="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded border border-slate-200 font-mono">
                                             {scope}
                                         </span>
                                     ))}
                                 </div>
                             </div>
                             <button 
                                 onClick={() => handleDisconnect(app.id)}
                                 className="px-4 py-2 text-red-500 hover:bg-red-50 rounded-lg text-sm font-medium transition-colors"
                             >
                                 Révoquer
                             </button>
                         </div>
                     ))}
                     {availableApps.filter(app => connectedApps.includes(app.id)).length === 0 && (
                         <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
                             Vous n'avez connecté aucune application pour le moment.
                         </div>
                     )}
                 </div>

                 <div className="pt-8 border-t border-slate-200">
                     <h3 className="font-bold text-xl text-slate-800 mb-6">Applications Disponibles</h3>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {availableApps.filter(app => !connectedApps.includes(app.id)).map(app => (
                            <div key={app.id} className="bg-white p-5 rounded-xl border border-slate-200 hover:shadow-md transition-shadow">
                                <div className="flex items-start gap-4 mb-3">
                                    <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md">
                                         {app.icon || app.name.substring(0,2)}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-800">{app.name}</h4>
                                        <p className="text-xs text-slate-500 line-clamp-2">{app.description}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => handleConnectClick(app)}
                                    className="w-full py-2 bg-slate-900 text-white rounded-lg text-sm font-bold hover:bg-slate-800 transition-colors flex justify-center items-center gap-2"
                                >
                                    <Plug className="w-4 h-4" /> Connecter
                                </button>
                            </div>
                        ))}
                     </div>
                 </div>
            </div>
        )}

        {/* TAB: PROFILE */}
        {activeTab === 'profile' && (
            <div className="p-8 max-w-2xl mx-auto space-y-6">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">Mon Profil</h2>
                
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center text-xl font-bold text-slate-600">
                            {user.name.charAt(0)}
                        </div>
                        <div>
                            <h3 className="font-bold text-lg">{user.name}</h3>
                            <p className="text-slate-500">{user.email}</p>
                        </div>
                        <div className="ml-auto">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${user.status === 'Actif' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                {user.status}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex justify-between items-center py-3 border-b border-slate-50">
                            <span className="text-slate-600">ID Utilisateur</span>
                            <span className="font-mono text-slate-800">{user.id}</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b border-slate-50">
                            <span className="text-slate-600">Membre depuis</span>
                            <span className="font-medium text-slate-800">{user.joinDate}</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b border-slate-50">
                            <span className="text-slate-600">Score de Confiance</span>
                            <div className="flex items-center gap-2">
                                <Shield className={`w-4 h-4 ${user.riskScore === 'Faible' ? 'text-emerald-500' : 'text-amber-500'}`} />
                                <span className="font-medium text-slate-800">{user.riskScore || 'Inconnu'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-4">Moyens de paiement</h3>
                    <div className="flex items-center gap-4 p-3 border border-slate-200 rounded-xl bg-slate-50">
                        <div className="w-10 h-6 bg-slate-800 rounded flex items-center justify-center text-white text-[8px] font-bold tracking-widest">VISA</div>
                        <div className="font-mono text-sm text-slate-600">•••• •••• •••• 4242</div>
                        <div className="ml-auto text-xs text-slate-400">Exp 12/24</div>
                    </div>
                    <button className="w-full mt-4 text-sm text-scoot-600 font-bold hover:bg-scoot-50 py-2 rounded-lg transition-colors">
                        + Ajouter une carte
                    </button>
                </div>
            </div>
        )}
      </div>

      {/* Authorization Modal */}
      {authorizingApp && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                  <div className="p-6 border-b border-slate-100 flex items-center gap-4 bg-slate-50">
                      <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl">
                           {authorizingApp.icon || authorizingApp.name.substring(0,2)}
                      </div>
                      <div>
                          <h3 className="font-bold text-slate-800 text-lg">{authorizingApp.name}</h3>
                          <p className="text-xs text-slate-500">Demande d'accès</p>
                      </div>
                  </div>
                  
                  <div className="p-6">
                      <p className="text-slate-600 mb-4 text-sm">
                          Cette application souhaite accéder à votre compte ScootLibre.
                          Veuillez confirmer les permissions que vous souhaitez accorder.
                      </p>

                      <div className="space-y-3 mb-6">
                          {authorizingApp.scopes.map(scope => {
                              const isMessageOrReview = scope.includes('message') || scope.includes('review');
                              const isSelected = selectedScopes.includes(scope);
                              
                              return (
                                  <label key={scope} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${isSelected ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-200'}`}>
                                      <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'}`}>
                                          {isSelected && <Check className="w-3 h-3" />}
                                      </div>
                                      <input 
                                        type="checkbox" 
                                        className="hidden" 
                                        checked={isSelected}
                                        onChange={() => toggleScope(scope)}
                                      />
                                      <div className="flex-1">
                                          <div className="font-bold text-sm text-slate-800 flex items-center gap-2">
                                              {scope}
                                              {isMessageOrReview && <span className="bg-amber-100 text-amber-700 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">Sensible</span>}
                                          </div>
                                          <div className="text-xs text-slate-500">
                                              {scope === 'read:users' && 'Voir votre profil public'}
                                              {scope === 'write:users' && 'Modifier votre profil'}
                                              {scope === 'read:rides' && 'Voir votre historique de trajets'}
                                              {scope === 'read:messages' && 'Accéder à vos messages privés'}
                                              {scope === 'write:messages' && 'Envoyer des messages en votre nom'}
                                              {scope === 'read:reviews' && 'Lire vos avis publiés'}
                                              {scope === 'write:reviews' && 'Publier des avis'}
                                              {!['read:users','write:users','read:rides','read:messages','write:messages','read:reviews','write:reviews'].includes(scope) && 'Accès API standard'}
                                          </div>
                                      </div>
                                  </label>
                              );
                          })}
                      </div>

                      <div className="bg-slate-50 p-3 rounded-lg flex items-start gap-2 text-xs text-slate-500 mb-6">
                           <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                           <p>Vos identifiants de connexion ne seront jamais partagés avec {authorizingApp.name}. Vous pouvez révoquer cet accès à tout moment.</p>
                      </div>

                      <div className="flex gap-3">
                          <button onClick={() => setAuthorizingApp(null)} className="flex-1 py-3 text-slate-600 font-bold hover:bg-slate-50 rounded-xl transition-colors">
                              Annuler
                          </button>
                          <button onClick={confirmAuthorization} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-colors">
                              Autoriser
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default UserPortal;
