import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Send, Bot, User, X } from 'lucide-react';
import { FloatingCard } from '../common/FloatingCard';
import { analyzeMedicineQuery } from '../../utils/aiService';

const MessageBubble = ({ msg }) => {
    const isUser = msg.role === 'user';
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
        >
            <div className={`flex max-w-[85%] ${isUser ? 'flex-row-reverse' : 'flex-row'} items-end gap-2`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isUser ? 'bg-primary text-white' : 'bg-white/40 shadow-inner'}`}>
                    {isUser ? <User size={16} /> : <Bot size={16} className="text-primary_dark" />}
                </div>

                <div className={`p-3 rounded-2xl ${isUser
                    ? 'bg-gradient-to-br from-primary to-action text-white rounded-br-sm'
                    : 'bg-white/40 backdrop-blur-md rounded-bl-sm border border-white/40 text-text_primary'
                    }`}>
                    <p className="text-sm">{msg.text}</p>

                    {msg.analysis && (
                        <div className="mt-3 bg-white/50 rounded-xl p-3 border border-white/60 shadow-sm space-y-2">
                            <div className="flex gap-2 text-sm"><span className="text-primary_dark whitespace-nowrap">💊 Name:</span><span className="font-semibold">{msg.analysis.name}</span></div>
                            <div className="flex gap-2 text-sm"><span className="text-primary_dark whitespace-nowrap">📋 Usage:</span><span>{msg.analysis.usage}</span></div>
                            <div className="flex gap-2 text-sm"><span className="text-primary_dark whitespace-nowrap">📏 Dosage:</span><span>{msg.analysis.dosage}</span></div>
                            <div className="flex gap-2 text-sm text-alert"><span className="whitespace-nowrap">⚠️ Warning:</span><span>{msg.analysis.warning}</span></div>
                        </div>
                    )}
                </div>
            </div>
        </motion.div>
    );
};

export const MedAIChat = ({ isOpen, onClose }) => {
    const [messages, setMessages] = useState([
        { role: 'ai', text: 'Hello! I am Med AI. How can I help you with your medicines today? (నమస్కారం! నేను మీ మెడ్ ఏఐ. నేను మీకు ఎలా సహాయపడగలను?)' }
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isTyping]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMsg = input;
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setInput('');
        setIsTyping(true);

        const response = await analyzeMedicineQuery(userMsg);
        setMessages(prev => [...prev, { role: 'ai', text: response.text, analysis: response.analysis }]);
        setIsTyping(false);
    };

    if (!isOpen) return null;

    return (
        <FloatingCard className="flex flex-col h-[500px] w-full max-w-md p-4 bg-surface backdrop-blur-xl absolute bottom-20 right-4 z-50">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-white/20">
                <div className="flex items-center gap-2">
                    <Bot className="text-primary_dark" />
                    <h3 className="font-bold text-primary_dark">Med AI Assistant</h3>
                </div>
                <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors text-text_secondary">
                    <X size={20} />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar" ref={scrollRef}>
                {messages.map((msg, i) => (
                    <MessageBubble key={i} msg={msg} />
                ))}
                {isTyping && (
                    <div className="flex justify-start mb-4">
                        <div className="bg-white/40 backdrop-blur-md rounded-2xl rounded-bl-sm border border-white/40 p-3 ml-10">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-primary/50 rounded-full animate-bounce"></div>
                                <div className="w-2 h-2 bg-primary/50 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                                <div className="w-2 h-2 bg-primary/50 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <form onSubmit={handleSend} className="mt-4 flex gap-2 relative">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about your medicine..."
                    className="flex-1 bg-white/40 border border-white/50 text-text_primary placeholder:text-text_secondary rounded-full px-4 py-2 outline-none focus:bg-white/60 focus:border-primary shadow-inner"
                />
                <button type="submit" disabled={!input.trim() || isTyping} className="bg-gradient-to-r from-primary to-action text-white p-2 rounded-full w-10 h-10 flex items-center justify-center hover:shadow-glow disabled:opacity-50 transition-all">
                    <Send size={16} />
                </button>
            </form>
        </FloatingCard>
    );
};
