
import React, { useState } from 'react';
import { User, Review, ChatSession, Ride } from '../types';
import { Edit2, Trash2, Search, UserPlus, CheckCircle, XCircle, AlertCircle, ArrowUpDown, ShieldAlert, Lock, Unlock, RefreshCw, Eye, MapPin } from 'lucide-react';
import { analyzeUserRisk } from '../services/api';

interface UserTableProps {
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  reviews: Review[];
  chats: ChatSession[];
  rides: Ride[];
  onViewUser: (user: User) => void;
}

type SortField = 'name' | 'walletBalance' | 'joinDate' | 'status' | 'riskScore';

const UserTable: React.FC<UserTableProps> = ({ users, setUsers, reviews, chats, rides, onViewUser }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  
  // Sorting State
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Risk Analysis State
  const [analyzingRisk, setAnalyzingRisk] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<User>>({
    name: '', email: '', status: 'Actif', role: 'Utilisateur', walletBalance: 0
  });

  // Sorting Logic
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedUsers = [...users].sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];
    
    // Handle undefined risk score for sorting
    if (sortField === 'riskScore') {
        valA = valA || 'Faible';
        valB = valB || 'Faible';
    }

    if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDirection === 'asc' 
            ? valA.localeCompare(valB) 
            : valB.localeCompare(valA);
    }
    if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDirection === 'asc' ? valA - valB : valB - valA;
    }
    return 0;
  });

  const filteredUsers = sortedUsers.filter(user => 
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = (id: string) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
      setUsers(prev => prev.filter(u => u.id !== id));
    }
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setFormData(user);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingUser(null);
    setFormData({ name: '', email: '', status: 'Actif', role: 'Utilisateur', walletBalance: 0 });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      setUsers(prev => prev.map(u => u.id === editingUser.id ? { ...u, ...formData } as User : u));
    } else {
      const newUser: User = {
        id: `u${Date.now()}`,
        joinDate: new Date().toISOString().split('T')[0],
        currentRideId: null,
        riskScore: 'Faible',
        ...formData as User
      };
      setUsers(prev => [...prev, newUser]);
    }
    setIsModalOpen(false);
  };

  // Complex Backend Feature: AI Risk Analysis
  const runRiskAnalysis = async (user: User) => {
    setAnalyzingRisk(user.id);
    const result = await analyzeUserRisk(JSON.stringify({
        wallet: user.walletBalance,
        joined: user.joinDate,
        status: user.status,
        rides: 12 // Mocked
    }));
    
    setUsers(prev => prev.map(u => u.id === user.id ? { ...u, riskScore: result.score as any } : u));
    setAnalyzingRisk(null);
    alert(`Analyse terminée pour ${user.name}.\nScore: ${result.score}\nRaison: ${result.reason}`);
  };

  const SortIcon = ({ field }: { field: SortField }) => (
    <span className={`inline-block ml-1 transition-opacity ${sortField === field ? 'opacity-100 text-scoot-600' : 'opacity-30'}`}>
        <ArrowUpDown className="w-3 h-3" />
    </span>
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Gestion Utilisateurs</h2>
          <p className="text-slate-500 text-sm">Gérez les comptes clients, positions et risques</p>
        </div>
        <button 
          onClick={handleAddNew}
          className="bg-scoot-600 hover:bg-scoot-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-lg shadow-scoot-200">
          <UserPlus className="w-4 h-4" />
          Ajouter
        </button>
      </div>

      {/* Toolbar */}
      <div className="p-4 bg-slate-50/50 flex gap-4 items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Rechercher par nom, email ou ID..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-scoot-500/20 focus:border-scoot-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 sticky top-0 z-10 text-slate-500 text-xs uppercase tracking-wider font-semibold">
            <tr>
              <th onClick={() => handleSort('name')} className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors">
                Utilisateur <SortIcon field="name" />
              </th>
              <th onClick={() => handleSort('status')} className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors">
                Statut <SortIcon field="status" />
              </th>
              <th onClick={() => handleSort('riskScore')} className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors">
                Risque <SortIcon field="riskScore" />
              </th>
              <th className="px-6 py-4">Localisation Actuelle</th>
              <th onClick={() => handleSort('walletBalance')} className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors">
                Solde <SortIcon field="walletBalance" />
              </th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.map(user => (
              <tr key={user.id} className="hover:bg-slate-50/80 transition-colors group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold border border-slate-200 relative">
                      {user.name.charAt(0)}
                      {user.currentRideId && <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-scoot-500 border-2 border-white rounded-full" title="En trajet"></div>}
                    </div>
                    <div>
                      <div className="font-medium text-slate-900">{user.name}</div>
                      <div className="text-xs text-slate-500">{user.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                    user.status === 'Actif' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                    user.status === 'Suspendu' ? 'bg-red-50 text-red-700 border-red-100' :
                    'bg-amber-50 text-amber-700 border-amber-100'
                  }`}>
                    {user.status === 'Actif' ? <CheckCircle className="w-3 h-3"/> : user.status === 'Suspendu' ? <XCircle className="w-3 h-3"/> : <AlertCircle className="w-3 h-3"/>}
                    {user.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                         <span className={`w-2 h-2 rounded-full ${
                             user.riskScore === 'Élevé' ? 'bg-red-500 animate-pulse' : 
                             user.riskScore === 'Moyen' ? 'bg-amber-500' : 
                             'bg-emerald-500'
                         }`}></span>
                         <span className="text-sm text-slate-600">{user.riskScore || 'Inconnu'}</span>
                    </div>
                </td>
                <td className="px-6 py-4">
                    {user.lastLocation ? (
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                            <MapPin className="w-3 h-3 text-scoot-500" />
                            <span className="truncate max-w-[150px]">{user.lastLocation.address}</span>
                        </div>
                    ) : (
                        <span className="text-xs text-slate-400 italic">Non localisé</span>
                    )}
                </td>
                <td className="px-6 py-4 font-mono text-sm text-slate-600">€{user.walletBalance.toFixed(2)}</td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                         onClick={() => onViewUser(user)}
                         className="p-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg transition-colors flex items-center gap-1"
                         title="Voir Dashboard Utilisateur"
                    >
                         <Eye className="w-3 h-3" />
                         <span className="text-xs font-bold">Vue User</span>
                    </button>
                    <button 
                        onClick={() => runRiskAnalysis(user)} 
                        disabled={analyzingRisk === user.id}
                        title="Analyse Fraude IA"
                        className={`p-2 rounded-lg transition-colors ${analyzingRisk === user.id ? 'bg-indigo-100 text-indigo-400' : 'hover:bg-indigo-50 text-slate-400 hover:text-indigo-600'}`}>
                        {analyzingRisk === user.id ? <RefreshCw className="w-4 h-4 animate-spin"/> : <ShieldAlert className="w-4 h-4" />}
                    </button>
                    <button onClick={() => handleEdit(user)} className="p-2 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors" title="Éditer">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(user.id)} className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors" title="Supprimer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-100 bg-slate-50">
              <h3 className="text-lg font-bold text-slate-800">{editingUser ? 'Modifier Utilisateur' : 'Nouvel Utilisateur'}</h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nom Complet</label>
                <input required type="text" className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-scoot-500" 
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input required type="email" className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-scoot-500" 
                  value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Statut</label>
                  <select className="w-full p-2 border border-slate-200 rounded-lg" 
                    value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}>
                    <option value="Actif">Actif</option>
                    <option value="Suspendu">Suspendu</option>
                    <option value="En attente">En attente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Solde (€)</label>
                  <input type="number" step="0.01" className="w-full p-2 border border-slate-200 rounded-lg" 
                    value={formData.walletBalance} onChange={e => setFormData({...formData, walletBalance: parseFloat(e.target.value)})} />
                </div>
              </div>
              
              {/* Complex Feature Backend Simulation Buttons */}
               {editingUser && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 mt-4">
                     <p className="text-xs font-bold text-slate-500 uppercase mb-2">Actions Backend (IoT)</p>
                     <div className="flex gap-2">
                        <button type="button" className="flex-1 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50 flex justify-center items-center gap-1">
                           <Lock className="w-3 h-3" /> Bloquer Trot.
                        </button>
                         <button type="button" className="flex-1 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50 flex justify-center items-center gap-1">
                           <Unlock className="w-3 h-3" /> Débloquer
                        </button>
                     </div>
                  </div>
               )}

              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Annuler</button>
                <button type="submit" className="px-4 py-2 bg-scoot-600 text-white rounded-lg hover:bg-scoot-700">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserTable;
