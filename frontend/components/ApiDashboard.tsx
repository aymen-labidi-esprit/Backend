import React, { useState } from 'react';
import { ConnectedApp, ApiScope } from '../types';
import { MOCK_APPS } from '../constants';
import { Copy, Plus, AlertTriangle, CheckCircle, Shield, Key, Terminal, ExternalLink, Code, Webhook } from 'lucide-react';

const ApiDashboard: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'docs' | 'keys' | 'authorized'>('docs');
    const [apps, setApps] = useState<ConnectedApp[]>(MOCK_APPS);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newAppName, setNewAppName] = useState('');

    const handleCreateApp = (e: React.FormEvent) => {
        e.preventDefault();
        const newApp: ConnectedApp = {
            id: `app_${Date.now()}`,
            name: newAppName,
            description: 'Nouvelle application cliente',
            clientId: `cli_${Math.floor(Math.random() * 1000000000)}`,
            status: 'Actif',
            scopes: ['read:users'],
            createdDate: new Date().toISOString().split('T')[0],
            type: 'Partenaire'
        };
        setApps([...apps, newApp]);
        setNewAppName('');
        setShowCreateModal(false);
    };

    const handleRevoke = (id: string) => {
        if (confirm("Voulez-vous vraiment révoquer l'accès pour cette application ?")) {
            setApps(apps.map(app => app.id === id ? { ...app, status: 'Révoqué' } : app));
        }
    };

    const renderDocumentation = () => (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-slate-900 rounded-2xl p-8 text-slate-300 shadow-xl">
                <div className="flex items-center gap-3 mb-4">
                    <Terminal className="w-8 h-8 text-scoot-500" />
                    <h2 className="text-2xl font-bold text-white">Documentation API REST</h2>
                </div>
                <p className="mb-6 max-w-2xl text-lg">
                    Intégrez les fonctionnalités de ScootLibre directement dans vos applications tierces.
                    L'API est sécurisée par OAuth2 et fournit un accès complet aux données de flotte et utilisateurs.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                        <div className="flex justify-between text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">Endpoint de base</div>
                        <code className="text-scoot-400 font-mono">https://api.scootlibre.fr/v1</code>
                    </div>
                    <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                        <div className="flex justify-between text-xs uppercase tracking-widest font-bold text-slate-500 mb-2">Authentification</div>
                        <code className="text-amber-400 font-mono">Authorization: Bearer &lt;token&gt;</code>
                    </div>
                </div>
            </div>

            <div className="grid gap-6">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center gap-3">
                        <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs font-bold font-mono">GET</span>
                        <span className="font-mono text-slate-600 font-medium">/users/{'{id}'}</span>
                    </div>
                    <div className="p-6">
                        <p className="text-slate-600 mb-4 text-sm">Récupère les détails publics d'un utilisateur et son statut de location actuel.</p>
                        <div className="bg-slate-900 rounded-lg p-4 font-mono text-xs overflow-x-auto">
                            <pre className="text-emerald-400">
                                {`{
  "id": "u123",
  "name": "Jean Dupont",
  "status": "active",
  "current_ride": {
    "id": "ride_99",
    "scooter_id": "scoot_4000",
    "start_time": "2023-10-27T10:30:00Z"
  }
}`}
                            </pre>
                        </div>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center gap-3">
                        <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold font-mono">POST</span>
                        <span className="font-mono text-slate-600 font-medium">/trottinettes/{'{id}'}/unlock</span>
                    </div>
                    <div className="p-6">
                        <p className="text-slate-600 mb-4 text-sm">Déverrouille une trottinette à distance via une application partenaire (Nécessite le scope <span className="font-mono bg-slate-100 px-1 rounded">write:rides</span>).</p>
                        <div className="bg-slate-900 rounded-lg p-4 font-mono text-xs overflow-x-auto">
                            <span className="text-slate-500"> // Request </span>
                            <pre className="text-blue-300 mb-2">
                                {`{
  "user_location": { "lat": 48.8566, "lng": 2.3522 },
  "partner_ref": "uber_trip_8829"
}`}
                            </pre>
                            <span className="text-slate-500"> // Response 200 OK </span>
                            <pre className="text-emerald-400">
                                {`{
  "success": true,
  "ride_token": "tok_secure_88292",
  "battery_level": 85
}`}
                            </pre>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    const renderKeyManagement = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-xl font-bold text-slate-800">Mes Applications Connectées</h2>
                    <p className="text-slate-500 text-sm">Gérez les clés d'API pour vos intégrations</p>
                </div>
                <button onClick={() => setShowCreateModal(true)} className="bg-scoot-600 hover:bg-scoot-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg shadow-scoot-200 transition-colors">
                    <Plus className="w-4 h-4" /> Nouvelle App
                </button>
            </div>

            <div className="grid gap-4">
                {apps.filter(a => a.type === 'Interne' || a.type === 'Partenaire').map(app => (
                    <div key={app.id} className={`bg-white p-6 rounded-xl border transition-all ${app.status === 'Actif' ? 'border-slate-200 shadow-sm' : 'border-red-100 bg-red-50/30'}`}>
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-lg ${app.status === 'Actif' ? 'bg-indigo-50 text-indigo-600' : 'bg-red-50 text-red-500'}`}>
                                    <Code className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">{app.name}</h3>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${app.status === 'Actif' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                            {app.status}
                                        </span>
                                        <span className="text-xs text-slate-500">• Créé le {app.createdDate}</span>
                                    </div>
                                </div>
                            </div>
                            {app.status === 'Actif' && (
                                <button onClick={() => handleRevoke(app.id)} className="text-xs text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-transparent hover:border-red-100 transition-colors">
                                    Révoquer l'accès
                                </button>
                            )}
                        </div>

                        <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
                            <div className="mb-3">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-1">Client ID</label>
                                <div className="flex items-center gap-2">
                                    <code className="text-sm font-mono text-slate-700 bg-white px-2 py-1 rounded border border-slate-200">{app.clientId}</code>
                                    <button className="text-slate-400 hover:text-slate-600" title="Copier"><Copy className="w-4 h-4" /></button>
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-1">Scopes Autorisés</label>
                                <div className="flex flex-wrap gap-2">
                                    {app.scopes.map(scope => (
                                        <span key={scope} className="text-xs font-mono bg-white border border-slate-200 text-slate-600 px-2 py-1 rounded shadow-sm">
                                            {scope}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col h-full bg-slate-50/50">
            {/* Header */}
            <div className="bg-white border-b border-slate-100 p-6 flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <Webhook className="w-6 h-6 text-scoot-600" />
                        Centre Développeurs & API
                    </h1>
                    <p className="text-slate-500 text-sm mt-1">Gérez les intégrations externes et consultez la documentation</p>
                </div>
                <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
                    <button
                        onClick={() => setActiveTab('docs')}
                        className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'docs' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Documentation
                    </button>
                    <button
                        onClick={() => setActiveTab('keys')}
                        className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'keys' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Gestion Clés
                    </button>
                    <button
                        onClick={() => setActiveTab('authorized')}
                        className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'authorized' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Apps Autorisées
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-5xl mx-auto">
                    {activeTab === 'docs' && renderDocumentation()}
                    {activeTab === 'keys' && renderKeyManagement()}
                    {activeTab === 'authorized' && (
                        <div className="text-center py-20 animate-in fade-in zoom-in duration-300">
                            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <Shield className="w-10 h-10 text-slate-400" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-700 mb-2">Applications Externes Autorisées</h3>
                            <p className="text-slate-500 max-w-md mx-auto">
                                Liste des applications tierces auxquelles vos utilisateurs ont donné accès via OAuth Connect.
                            </p>
                            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                                    <div className="w-12 h-12 bg-black rounded-lg flex items-center justify-center">
                                        <span className="text-white font-bold text-xs">UBER</span>
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-800">Uber Connect</div>
                                        <div className="text-xs text-slate-500">1,204 utilisateurs actifs</div>
                                    </div>
                                    <div className="ml-auto">
                                        <CheckCircle className="w-5 h-5 text-emerald-500" />
                                    </div>
                                </div>
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
                                    <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                                        <span className="text-white font-bold text-xs">CM</span>
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-800">CityMapper</div>
                                        <div className="text-xs text-slate-500">850 utilisateurs actifs</div>
                                    </div>
                                    <div className="ml-auto">
                                        <CheckCircle className="w-5 h-5 text-emerald-500" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="p-6 border-b border-slate-100">
                            <h3 className="text-lg font-bold text-slate-800">Créer une Application</h3>
                        </div>
                        <form onSubmit={handleCreateApp} className="p-6">
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 mb-1">Nom de l'application</label>
                                <input
                                    required
                                    type="text"
                                    value={newAppName}
                                    onChange={(e) => setNewAppName(e.target.value)}
                                    className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-scoot-500 focus:outline-none"
                                    placeholder="ex: Ma Super Intégration"
                                />
                            </div>
                            <div className="bg-amber-50 text-amber-800 text-xs p-3 rounded-lg flex gap-2 items-start mb-6">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <p>Vous recevrez un Client ID et un Client Secret. Stockez-les en lieu sûr, le Secret ne sera affiché qu'une seule fois.</p>
                            </div>
                            <div className="flex justify-end gap-3">
                                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Annuler</button>
                                <button type="submit" className="px-4 py-2 bg-scoot-600 text-white rounded-lg hover:bg-scoot-700">Créer App</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ApiDashboard;