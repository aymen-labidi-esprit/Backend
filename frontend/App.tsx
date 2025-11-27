
import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import UserTable from './components/UserTable';
import ChatSystem from './components/ChatSystem';
import ReviewsPanel from './components/ReviewsPanel';
import DashboardStats from './components/DashboardStats';
import ApiDashboard from './components/ApiDashboard';
import UserPortal from './components/UserPortal';
import { User, Review, ChatSession, ViewState, Ride, Message } from './types';
import { User as UserIcon, Shield, Smartphone, LogIn } from 'lucide-react';
import * as api from './services/api';
import { io, Socket } from 'socket.io-client';

type AppMode = 'ADMIN' | 'USER_DEMO';

const App: React.FC = () => {
  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');
  const [email, setEmail] = useState('admin@scootlibre.fr'); // Default admin
  const [password, setPassword] = useState('admin123'); // Default password

  // Global State
  const [appMode, setAppMode] = useState<AppMode>('ADMIN');
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.DASHBOARD);

  // Data State
  const [users, setUsers] = useState<User[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  // User Demo State
  const [currentUserDemoId, setCurrentUserDemoId] = useState<string>('');

  const currentUser = users.find(u => u.id === currentUserDemoId) || users[0];

  // Initial Data Fetch
  useEffect(() => {
    if (isAuthenticated) {
      loadData();

      // Initialize Socket
      const newSocket = io('http://localhost:3000');
      setSocket(newSocket);

      const token = api.getAuthToken();
      if (token) {
        newSocket.emit('auth', token);
      }

      newSocket.on('receive_message', (msg: any) => {
        // Update chats state
        setChats(prevChats => {
          const chatId = msg.sender._id === 'admin' ? msg.receiver : msg.sender._id;
          const existingChat = prevChats.find(c => c.userId === chatId);

          const newMessage: Message = {
            id: msg._id,
            senderId: msg.sender._id,
            text: msg.content,
            timestamp: new Date(msg.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
          };

          if (existingChat) {
            return prevChats.map(c => c.userId === chatId ? {
              ...c,
              messages: [...c.messages, newMessage],
              lastMessage: msg.content,
              lastMessageTime: 'À l\'instant',
              unreadCount: msg.sender._id !== 'admin' ? c.unreadCount + 1 : c.unreadCount
            } : c);
          } else {
            // New chat session logic would go here, but for now we assume session exists or refresh needed
            return prevChats;
          }
        });
      });

      return () => {
        newSocket.disconnect();
      };
    }
  }, [isAuthenticated]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersData, ridesData, chatsData, appsData] = await Promise.all([
        api.fetchUsers(),
        api.fetchRides(),
        api.fetchChatSessions(),
        api.fetchApps()
      ]);

      setUsers(usersData);
      setRides(ridesData);
      setChats(chatsData);
      // Reviews endpoint missing in global list, keeping empty for now or mock if needed
      // setReviews(reviewsData); 

      if (usersData.length > 0) {
        setCurrentUserDemoId(usersData[0].id);
      }
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.login(email, password);
      setIsAuthenticated(true);
      setAuthError('');
    } catch (err) {
      setAuthError('Échec de la connexion. Vérifiez vos identifiants.');
    }
  };

  const handleSwitchToUser = (user: User) => {
    setCurrentUserDemoId(user.id);
    setAppMode('USER_DEMO');
  };

  const handleUserSendMessage = (text: string) => {
    if (socket && currentUserDemoId) {
      socket.emit('send_message', {
        receiverId: 'admin', // Or specific support ID if we had one
        content: text
      });

      // Optimistic update
      const newMessage: Message = {
        id: `m${Date.now()}`,
        senderId: currentUserDemoId,
        text: text,
        timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      };

      setChats(prev => prev.map(c => c.userId === currentUserDemoId ? {
        ...c,
        messages: [...c.messages, newMessage],
        lastMessage: text,
        lastMessageTime: 'À l\'instant',
        unreadCount: 0
      } : c));
    }
  };

  // Top Bar for switching modes
  const TopBar = () => (
    <div className="bg-slate-900 text-white h-14 flex items-center justify-between px-6 shadow-md z-50 relative">
      <div className="flex items-center gap-2">
        <div className="font-bold tracking-wider text-sm opacity-50 uppercase">SCOOTLIBRE SYSTEM</div>
      </div>

      <div className="bg-slate-800 p-1 rounded-lg flex items-center gap-1">
        <button
          onClick={() => setAppMode('ADMIN')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${appMode === 'ADMIN' ? 'bg-scoot-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
        >
          <Shield className="w-3 h-3" /> ADMIN
        </button>
        <button
          onClick={() => setAppMode('USER_DEMO')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${appMode === 'USER_DEMO' ? 'bg-indigo-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
        >
          <Smartphone className="w-3 h-3" /> APP UTILISATEUR
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right hidden md:block">
          <div className="text-xs font-bold text-slate-200">{appMode === 'ADMIN' ? 'Admin Système' : currentUser?.name}</div>
          <div className="text-[10px] text-slate-500 uppercase">{appMode === 'ADMIN' ? 'Super Admin' : 'Vue Client'}</div>
        </div>
        <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center border border-slate-600">
          {appMode === 'ADMIN' ? <Shield className="w-4 h-4 text-slate-400" /> : <UserIcon className="w-4 h-4 text-slate-400" />}
        </div>
      </div>
    </div>
  );

  const renderAdminContent = () => {
    if (loading) return <div className="p-8 text-center">Chargement des données...</div>;

    switch (currentView) {
      case ViewState.USERS:
        return <UserTable users={users} setUsers={setUsers} reviews={reviews} chats={chats} rides={rides} onViewUser={handleSwitchToUser} />;
      case ViewState.MESSAGING:
        return <ChatSystem initialChats={chats} />;
      case ViewState.REVIEWS:
        return <ReviewsPanel reviews={reviews} />;
      case ViewState.API:
        return <ApiDashboard />;
      case ViewState.DASHBOARD:
      default:
        return <DashboardStats users={users} reviews={reviews} />;
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-100">
        <div className="bg-white p-8 rounded-lg shadow-lg w-96">
          <div className="flex justify-center mb-6">
            <div className="w-12 h-12 bg-scoot-600 rounded-full flex items-center justify-center">
              <Shield className="text-white w-6 h-6" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-center mb-6 text-slate-800">ScootAdmin Pro</h1>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full p-2 border rounded focus:ring-2 focus:ring-scoot-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Mot de passe</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full p-2 border rounded focus:ring-2 focus:ring-scoot-500 outline-none"
              />
            </div>
            {authError && <div className="text-red-500 text-sm text-center">{authError}</div>}
            <button type="submit" className="w-full bg-scoot-600 text-white py-2 rounded hover:bg-scoot-700 transition-colors font-bold flex items-center justify-center gap-2">
              <LogIn className="w-4 h-4" /> Se connecter
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (appMode === 'USER_DEMO' && currentUser) {
    return (
      <div className="flex flex-col h-screen bg-slate-100 font-sans">
        <TopBar />
        <div className="flex-1 overflow-hidden p-4">
          <UserPortal
            user={currentUser}
            rides={rides.filter(r => r.userId === currentUser.id)}
            chat={chats.find(c => c.userId === currentUser.id)}
            reviews={reviews.filter(r => r.userId === currentUser.id)}
            onSendMessage={handleUserSendMessage}
            onBackToAdmin={() => setAppMode('ADMIN')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-900 font-sans">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="h-full z-20">
          <Sidebar currentView={currentView} setCurrentView={setCurrentView} />
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-8 h-full overflow-hidden flex flex-col">
          {renderAdminContent()}
        </main>
      </div>
    </div>
  );
};

export default App;
