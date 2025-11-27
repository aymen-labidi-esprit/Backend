import React, { useState, useEffect, useRef } from 'react';
import { ChatSession, Message } from '../types';
import { generateSmartReply } from '../services/api';
import { Send, Bot, User, Clock, CheckCheck, Sparkles, MessageSquareText } from 'lucide-react';

interface ChatSystemProps {
  initialChats: ChatSession[];
}

const ChatSystem: React.FC<ChatSystemProps> = ({ initialChats }) => {
  const [chats, setChats] = useState<ChatSession[]>(initialChats);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(initialChats[0]?.userId || null);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeChat = chats.find(c => c.userId === selectedChatId);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeChat?.messages]);

  const handleSendMessage = (text: string, isAi = false) => {
    if (!text.trim() || !selectedChatId) return;

    const newMessage: Message = {
      id: `m${Date.now()}`,
      senderId: 'admin',
      text: text,
      timestamp: new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute:'2-digit'}),
      isAiGenerated: isAi
    };

    setChats(prev => prev.map(chat => {
      if (chat.userId === selectedChatId) {
        return {
          ...chat,
          messages: [...chat.messages, newMessage],
          lastMessage: text,
          lastMessageTime: 'À l\'instant'
        };
      }
      return chat;
    }));

    setInputMessage('');
    setAiSuggestion(null);

    // Simulate user reply
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      // Only simulate if it was the admin sending a message
      if(Math.random() > 0.5) {
        const userReply: Message = {
           id: `m_rep_${Date.now()}`,
           senderId: selectedChatId,
           text: "Merci pour votre aide !",
           timestamp: new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute:'2-digit'})
        }
        setChats(prev => prev.map(chat => 
             chat.userId === selectedChatId 
             ? { ...chat, messages: [...chat.messages, userReply], lastMessage: "Merci pour votre aide !" }
             : chat
        ));
      }
    }, 3000);
  };

  const handleAskAI = async () => {
    if (!activeChat) return;
    setLoadingAi(true);
    const suggestion = await generateSmartReply(activeChat.userName, activeChat.messages);
    setAiSuggestion(suggestion);
    setLoadingAi(false);
  };

  return (
    <div className="flex h-full bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
      {/* Sidebar List */}
      <div className="w-80 border-r border-slate-100 flex flex-col bg-slate-50/50">
        <div className="p-4 border-b border-slate-100 bg-white">
          <h3 className="font-bold text-slate-800">Messages</h3>
          <p className="text-xs text-slate-500">Support Conducteurs (Live)</p>
        </div>
        <div className="overflow-y-auto flex-1 p-2 space-y-1">
          {chats.map(chat => (
            <button
              key={chat.userId}
              onClick={() => setSelectedChatId(chat.userId)}
              className={`w-full text-left p-3 rounded-xl transition-all ${
                selectedChatId === chat.userId 
                  ? 'bg-white shadow-md border border-slate-100 ring-1 ring-slate-100' 
                  : 'hover:bg-slate-100'
              }`}
            >
              <div className="flex justify-between items-start mb-1">
                <span className={`font-semibold text-sm ${selectedChatId === chat.userId ? 'text-scoot-700' : 'text-slate-700'}`}>
                  {chat.userName}
                </span>
                <span className="text-[10px] text-slate-400">{chat.lastMessageTime}</span>
              </div>
              <p className="text-xs text-slate-500 truncate">{chat.lastMessage}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col bg-white relative">
        {activeChat ? (
          <>
            {/* Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white shadow-sm z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                  {activeChat.userName.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">{activeChat.userName}</h3>
                  <div className="flex items-center gap-1.5">
                     <span className={`w-2 h-2 rounded-full ${isTyping ? 'bg-scoot-500 animate-pulse' : 'bg-slate-300'}`}></span>
                     <span className="text-xs text-slate-500">{isTyping ? 'écrit...' : 'En ligne'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30">
              {activeChat.messages.map((msg) => {
                const isAdmin = msg.senderId === 'admin';
                return (
                  <div key={msg.id} className={`flex w-full ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex flex-col max-w-[70%] ${isAdmin ? 'items-end' : 'items-start'}`}>
                      <div className={`p-4 rounded-2xl shadow-sm text-sm relative group ${
                        isAdmin 
                          ? 'bg-scoot-600 text-white rounded-br-none' 
                          : 'bg-white text-slate-700 border border-slate-100 rounded-bl-none'
                      }`}>
                        {msg.text}
                        {msg.isAiGenerated && (
                            <div className="absolute -top-2 -right-2 bg-indigo-500 text-white p-1 rounded-full shadow-sm" title="Généré par IA">
                                <Sparkles className="w-2 h-2" />
                            </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-1 px-1">
                        <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
                        {isAdmin && <CheckCheck className="w-3 h-3 text-scoot-500" />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* AI Suggestion Area */}
            {aiSuggestion && (
               <div className="mx-6 mb-2 p-3 bg-indigo-50 border border-indigo-100 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2">
                 <Bot className="w-5 h-5 text-indigo-600 mt-0.5 shrink-0" />
                 <div className="flex-1">
                    <p className="text-sm text-indigo-900 mb-2 italic">"{aiSuggestion}"</p>
                    <div className="flex gap-2">
                        <button 
                            onClick={() => handleSendMessage(aiSuggestion, true)}
                            className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 transition-colors"
                        >
                            Envoyer (IA)
                        </button>
                        <button 
                            onClick={() => setAiSuggestion(null)}
                            className="text-xs text-indigo-600 px-3 py-1.5 hover:bg-indigo-100 rounded-lg"
                        >
                            Ignorer
                        </button>
                    </div>
                 </div>
               </div>
            )}

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-slate-100">
              <div className="flex items-center gap-2 mb-2">
                 <button 
                   onClick={handleAskAI}
                   disabled={loadingAi}
                   className="flex items-center gap-1.5 text-xs text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-full transition-colors disabled:opacity-50"
                 >
                   <Sparkles className="w-3 h-3" />
                   {loadingAi ? 'Réflexion...' : 'Suggérer une réponse IA'}
                 </button>
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage(inputMessage)}
                  placeholder="Écrivez votre message..."
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-scoot-500 focus:bg-white transition-all"
                />
                <button 
                  onClick={() => handleSendMessage(inputMessage)}
                  className="bg-scoot-600 hover:bg-scoot-700 text-white p-3 rounded-xl transition-colors shadow-lg shadow-scoot-200"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
                <MessageSquareText className="w-16 h-16 mb-4 opacity-50" />
                <p>Sélectionnez une conversation</p>
            </div>
        )}
      </div>
    </div>
  );
};

export default ChatSystem;