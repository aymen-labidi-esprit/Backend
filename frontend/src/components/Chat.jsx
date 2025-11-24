import React, { useEffect, useState, useRef } from 'react';
import socket from '../socket';

const Chat = ({ userId }) => {
    const [receiverId, setReceiverId] = useState('');
    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        if (userId) {
            socket.emit('join', userId);
        }

        socket.on('receiveMessage', (msg) => {
            setMessages(prev => [...prev, msg]);
        });

        return () => {
            socket.off('receiveMessage');
        };
    }, [userId]);

    const sendMessage = (e) => {
        e.preventDefault();
        if (!userId || !receiverId || !message) return;

        socket.emit('sendMessage', {
            sender: userId,
            receiver: receiverId,
            content: message
        });
        setMessage('');
    };

    return (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden flex flex-col h-[600px]">
            <div className="bg-gray-50 p-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800 mb-2">💬 Messages</h2>
                <input
                    className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={receiverId}
                    onChange={e => setReceiverId(e.target.value)}
                    placeholder="Receiver ID..."
                />
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
                {messages.length === 0 && (
                    <div className="text-center text-gray-400 text-sm mt-10">No messages yet</div>
                )}
                {messages.map((msg, idx) => {
                    const isMe = msg.sender === userId;
                    return (
                        <div key={idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${isMe
                                    ? 'bg-blue-600 text-white rounded-br-none'
                                    : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none shadow-sm'
                                }`}>
                                <div className={`text-xs mb-1 opacity-75 ${isMe ? 'text-blue-100' : 'text-gray-500'}`}>
                                    {isMe ? 'Me' : msg.sender}
                                </div>
                                {msg.content}
                            </div>
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="p-3 bg-white border-t border-gray-200 flex gap-2">
                <input
                    className="flex-1 bg-gray-100 border-0 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder="Type a message..."
                />
                <button
                    type="submit"
                    disabled={!message || !receiverId}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-full p-2 w-10 h-10 flex items-center justify-center transition-colors"
                >
                    ➤
                </button>
            </form>
        </div>
    );
};

export default Chat;
