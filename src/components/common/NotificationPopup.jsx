import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { useAppStore } from '../../store/useAppStore';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, XCircle } from 'lucide-react';
import { Button } from './Button';

export const NotificationPopup = () => {
    const notifications = useAppStore(state => state.notifications);
    const userRole = useAppStore(state => state.userRole);
    const [activeNotif, setActiveNotif] = useState(null);
    const [dismissedIds, setDismissedIds] = useState(new Set());

    useEffect(() => {
        // Find the most recent un-dismissed critical or medicine-related notification
        const latest = notifications.find(n =>
            !dismissedIds.has(n.id) &&
            (n.roleTarget === 'both' || n.roleTarget === userRole) &&
            (n.type === 'CRITICAL ALERT' || n.type === 'medicine_time' || n.type === 'missed')
        );

        if (latest && (!activeNotif || activeNotif.id !== latest.id)) {
            setActiveNotif(latest);
        } else if (!latest) {
            setActiveNotif(null);
        }
    }, [notifications, dismissedIds, activeNotif]);

    const handleDismiss = () => {
        if (activeNotif) {
            setDismissedIds(prev => new Set(prev).add(activeNotif.id));
            setActiveNotif(null);
        }
    };

    if (!activeNotif) return null;

    return ReactDOM.createPortal(
        <AnimatePresence>
            <div className="fixed inset-0 z-[999999] flex justify-center items-center" style={{ width: '100vw', height: '100vh', margin: 0, padding: 0 }}>
                {/* Dark overlay backdrop */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-primary_dark/60 backdrop-blur-md"
                    onClick={handleDismiss}
                />
                <motion.div
                    initial={{ opacity: 0, scale: 0.8, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, y: 20 }}
                    className="bg-white border-4 border-alert/30 w-[90%] max-w-md rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-8 relative flex flex-col items-center text-center overflow-hidden z-[1000000]"
                >
                    {/* Decorative background glow */}
                    <div className={`absolute -top-20 -left-20 w-40 h-40 rounded-full blur-3xl opacity-20 ${activeNotif.type === 'CRITICAL ALERT' ? 'bg-alert' : 'bg-warning'}`}></div>
                    <div className={`absolute -bottom-20 -right-20 w-40 h-40 rounded-full blur-3xl opacity-20 ${activeNotif.type === 'CRITICAL ALERT' ? 'bg-alert' : 'bg-warning'}`}></div>

                    <button onClick={handleDismiss} className="absolute top-4 right-4 text-text_tertiary hover:text-alert transition-colors z-10">
                        <XCircle size={24} />
                    </button>

                    <div className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center mb-4 shadow-glow ${activeNotif.type === 'CRITICAL ALERT' ? 'bg-alert text-white' : 'bg-warning text-white'}`}>
                        <AlertCircle size={40} />
                    </div>

                    <h2 className="relative z-10 text-3xl font-black text-primary_dark mb-3 uppercase tracking-wider">
                        {activeNotif.type === 'CRITICAL ALERT' ? 'Critical Alert!' : 'Notice'}
                    </h2>

                    <p className="relative z-10 text-xl text-slate-700 font-bold mb-8">
                        {activeNotif.message}
                    </p>

                    <Button onClick={handleDismiss} fullWidth className={`relative z-10 shadow-lg py-4 text-xl font-bold transition-transform active:scale-95 ${activeNotif.type === 'CRITICAL ALERT' ? 'bg-alert hover:bg-red-600' : 'bg-warning hover:bg-orange-500'}`}>
                        Acknowledge
                    </Button>
                </motion.div>
            </div>
        </AnimatePresence>,
        document.body
    );
};
