import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useAppStore } from '../store/useAppStore';
import { FloatingCard } from '../components/common/FloatingCard';
import { GlassCard } from '../components/common/GlassCard';
import { Button } from '../components/common/Button';
import { MedAIChat } from '../components/ai/MedAIChat';
import { TopNavigation, LanguageToggle } from '../components/common/Navigation';
import MedicineAlarm from '../components/common/MedicineAlarm';
import { Bell, Bot, User, Clock, CheckCircle2, XCircle, AlertTriangle, Info, AlarmClock } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { getTranslation } from '../utils/i18n';
import { mockMedicineDatabase } from '../utils/medicineDatabase';
import { requestForToken, onMessageListener } from '../lib/firebase';

const AnimatedNumber = ({ value }) => {
    const [display, setDisplay] = useState(0);
    useEffect(() => {
        let start = 0;
        const duration = 1500;
        if (value === 0) {
            setDisplay(0);
            return;
        }
        const incr = value / (duration / 16);
        const timer = setInterval(() => {
            start += incr;
            if (start >= value) {
                setDisplay(value);
                clearInterval(timer);
            } else {
                setDisplay(Math.round(start));
            }
        }, 16);
        return () => clearInterval(timer);
    }, [value]);
    return <span>{display}%</span>;
};

const ProgressBar = ({ label, value }) => {
    const isGood = value >= 75;
    const gradient = isGood ? 'from-[#34d399] to-[#22d3ee]' : 'from-[#f87171] to-[#fb923c]';
    return (
        <div className="mb-6 relative z-10">
            <div className="flex justify-between text-sm mb-2 font-bold uppercase tracking-wider">
                <span className="text-text_secondary">{label}</span>
                <span className={isGood ? "text-[#22d3ee]" : "text-[#f87171]"}><AnimatedNumber value={value} /></span>
            </div>
            <div className="w-full bg-white/40 backdrop-blur-sm rounded-full h-3 overflow-hidden shadow-inner border border-white/50">
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${value}%` }}
                    transition={{ duration: 1.5, ease: 'easeOut', delay: 0.2 }}
                    className={`bg-gradient-to-r ${gradient} h-full rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)]`}
                />
            </div>
        </div>
    );
};

const StreakBadge = ({ streak }) => {
    if (streak === 0) return null;
    return (
        <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center gap-2 bg-gradient-to-r from-orange-400 to-rose-400 text-white px-4 py-1.5 rounded-full shadow-glow mb-6 inline-flex"
        >
            <span className="text-lg">🔥</span>
            <span className="font-bold text-sm">{streak} Day Streak!</span>
        </motion.div>
    );
};

const NotificationPopup = ({ notification, onClose, lang }) => {
    useEffect(() => {
        if (notification) {
            const utterance = new SpeechSynthesisUtterance(notification.message);
            utterance.lang = lang === 'en' ? 'en-US' : 'te-IN';

            // Try pushing it out quickly, cancelling anything existing
            if (window.speechSynthesis) {
                try { window.speechSynthesis.cancel(); } catch(e) {}
                try { window.speechSynthesis.speak(utterance); } catch(e) {}
            }
        }

        return () => {
            if (window.speechSynthesis) {
                try { window.speechSynthesis.cancel(); } catch(e) {}
            }
        };
    }, [notification, lang]);

    if (!notification) return null;
    return ReactDOM.createPortal(
        <div className="fixed inset-0 z-[999999] flex justify-center items-center" style={{ width: '100vw', height: '100vh', margin: 0, padding: 0 }}>
            {/* Backdrop overlay */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/60 backdrop-blur-md"
                onClick={() => { if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch(e) {} } onClose(); }}
            />
            {/* Modal Content */}
            <motion.div
                initial={{ opacity: 0, y: -50, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9, y: -20 }}
                className="relative z-[1000000] w-[90%] max-w-sm bg-white border-4 border-alert rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center animate-pulse-alert"
            >
                <div className="w-20 h-20 rounded-full bg-alert/20 flex items-center justify-center mb-4">
                    <AlertTriangle size={36} className="text-alert drop-shadow-md" />
                </div>
                <h3 className="text-2xl font-black text-alert uppercase tracking-wider mb-2">
                    {getTranslation(lang, 'Alerts & Activity')}
                </h3>
                <p className="text-slate-700 text-lg font-bold mb-6">
                    {notification.message}
                </p>
                <button
                    onClick={() => { if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch(e) {} } onClose(); }}
                    className="w-full bg-alert hover:bg-red-600 text-white py-4 px-6 rounded-2xl text-xl font-bold transition-all shadow-glow active:scale-95"
                >
                    Acknowledge
                </button>
            </motion.div>
        </div>,
        document.body
    );
};

const ConsumerDashboard = () => {
    const medicines = useAppStore(state => state.medicines);
    const adherence = useAppStore(state => state.adherence);
    const history = useAppStore(state => state.medicineHistory);
    const markTaken = useAppStore(state => state.markTaken);
    const markMissed = useAppStore(state => state.markMissed);
    const lang = useAppStore(state => state.language);
    // Get notifications from the store (which are now synced via Firebase)
    const notifications = useAppStore(state => state.notifications);

    const [showAI, setShowAI] = useState(false);
    const [selectedDrug, setSelectedDrug] = useState(null);
    const [alarmMed, setAlarmMed] = useState(null); // medicine currently alarming
    const snoozeTimerRef = useRef(null);
    const userAge = useAppStore(state => state.userAge);

    const pendingMeds = medicines.filter(m => m.status === 'pending');

    // Prevent recent medicines from immediately showing back up in the Take Now hero
    const isActionable = (m) => {
        const nowMs = Date.now();
        let threshold = 16 * 60 * 60 * 1000; // 16 hours default
        if (m.frequency === 'Twice Daily' || m.frequency === 'Twice a Day') threshold = 8 * 60 * 60 * 1000;
        else if (m.frequency === 'Weekly' || m.frequency === 'Weekly Once') threshold = 5 * 24 * 60 * 60 * 1000;
        const recentlyActed = history && history.some(h => h.medName === m.name && (nowMs - h.timestamp) < threshold);
        if (recentlyActed) return false;

        // Ensure time is actually due (past or within next 2 hours)
        const [time, modifier] = m.time.split(' ');
        let [hours, minutes] = time.split(':');
        hours = parseInt(hours, 10);
        minutes = parseInt(minutes, 10);
        if (hours === 12 && modifier === 'AM') hours = 0;
        else if (modifier === 'PM' && hours !== 12) hours += 12;

        const now = new Date();
        const medTime = new Date();
        medTime.setHours(hours, minutes, 0, 0);

        const diffHours = (medTime - now) / (1000 * 60 * 60);
        return diffHours <= 2; // Allow taking it up to 2 hours early or anytime in the past
    };

    const actionableMeds = pendingMeds.filter(isActionable);
    const nextMed = actionableMeds.length > 0 ? actionableMeds[0] : null;

    const addNotification = useAppStore(state => state.addNotification);
    const notifiedMedsRef = useRef(new Map());
    const alarmFiredRef = useRef(new Set()); // track which med IDs have already fired the alarm

    const calculateStreak = () => {
        let streak = 0;
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const msInDay = 86400000;

        let scheduledPerDay = 0;
        medicines.forEach(m => {
            if (m.frequency === 'Daily') scheduledPerDay += 1;
            else if (m.frequency === 'Twice Daily' || m.frequency === 'Twice a Day') scheduledPerDay += 2;
        });
        if (scheduledPerDay === 0) return 0;

        const hist = history || [];

        for (let i = 0; i < 30; i++) {
            const startOfDay = now.getTime() - (i * msInDay);
            const endOfDay = startOfDay + msInDay;

            const eventsThatDay = hist.filter(h => h.timestamp >= startOfDay && h.timestamp < endOfDay);
            const takenThatDay = eventsThatDay.filter(h => h.status === 'taken').length;

            if (i === 0 && takenThatDay < scheduledPerDay) continue;
            if (takenThatDay >= scheduledPerDay) streak++;
            else break;
        }
        return streak;
    };

    useEffect(() => {
        // Request Permission for Notifications on load
        requestForToken();

        // Listen for foreground Firebase Cloud Messages
        const unsubscribe = onMessageListener().then((payload) => {
            console.log("FCM Payload received on Consumer (Ignored dynamically):", payload);
        }).catch(err => console.log('FCM Error: ', err));

        // Medicine exact-time alert checker
        const timeChecker = setInterval(() => {
            const now = new Date();
            const nowMs = now.getTime();

            pendingMeds.forEach(med => {
                // Prevent infinitely re-firing the alarm immediately after taking 
                // because the new scheduled dose inherits the exact same parseable time string.
                let threshold = 16 * 60 * 60 * 1000; // 16 hours default
                if (med.frequency === 'Twice Daily' || med.frequency === 'Twice a Day') threshold = 8 * 60 * 60 * 1000;
                else if (med.frequency === 'Weekly' || med.frequency === 'Weekly Once') threshold = 5 * 24 * 60 * 60 * 1000;

                const recentlyTaken = history && history.some(h =>
                    h.medName === med.name &&
                    h.status === 'taken' &&
                    (nowMs - h.timestamp) < threshold
                );

                if (recentlyTaken) return; // Skip this medicine completely!

                // Parse med.time (e.g. "08:00 AM")
                const [timeStr, modifier] = med.time.split(' ');
                let [hours, minutes] = timeStr.split(':');
                hours = parseInt(hours, 10);
                minutes = parseInt(minutes, 10);
                if (hours === 12 && modifier === 'AM') hours = 0;
                else if (modifier === 'PM' && hours !== 12) hours += 12;

                const medTime = new Date();
                medTime.setHours(hours, minutes, 0, 0);

                const diffMs = nowMs - medTime.getTime();

                // ── ALARM: fire once within a 90-second window of the scheduled time ──
                if (diffMs >= 0 && diffMs < 90 * 1000) {
                    if (!alarmFiredRef.current.has(med.id)) {
                        alarmFiredRef.current.add(med.id);
                        setAlarmMed(med);
                    }
                }

                // ── NOTIFICATION: fire OS-level notification only EXACTLY ONCE when due ──
                if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
                    if (!notifiedMedsRef.current.has(med.id)) {
                        notifiedMedsRef.current.set(med.id, nowMs);

                        // Check if a notification for this medicine at this time already exists in the synced notifications
                        const alreadyNotified = notifications.some(n =>
                            n.type === 'medicine_time' &&
                            n.medId === med.id &&
                            Math.abs(n.timestamp - nowMs) < 60000 // within 1 minute
                        );

                        if (!alreadyNotified) {
                            addNotification({
                                roleTarget: 'both',
                                type: 'medicine_time',
                                medId: med.id, // Keep track of which med this is for
                                message: lang === 'en'
                                    ? `Reminder: Please take ${med.name} - ${med.dosage}`
                                    : `రిమైండర్: దయచేసి ${med.name} వేసుకోండి - ${med.dosage}`
                            });
                        }
                    }
                }
            });
        }, 1000); // Check every 1 second exactly

        return () => clearInterval(timeChecker);
    }, [pendingMeds, addNotification, lang, notifications]);

    // ─── Alarm action handlers ────────────────────────────────────────────────
    const handleAlarmTaken = () => {
        if (alarmMed) {
            markTaken(alarmMed.id);
            alarmFiredRef.current.delete(alarmMed.id);
        }
        clearTimeout(snoozeTimerRef.current);
        setAlarmMed(null);
    };

    const handleAlarmMissed = () => {
        if (alarmMed) {
            markMissed(alarmMed.id);
            alarmFiredRef.current.delete(alarmMed.id);
        }
        clearTimeout(snoozeTimerRef.current);
        setAlarmMed(null);
    };

    const handleAlarmSnooze = () => {
        const snoozedMed = alarmMed;
        setAlarmMed(null);
        // Re-fire alarm after 5 minutes
        snoozeTimerRef.current = setTimeout(() => {
            alarmFiredRef.current.delete(snoozedMed.id);
            setAlarmMed(snoozedMed);
        }, 5 * 60 * 1000);
    };

    // Cleanup snooze timer on unmount
    useEffect(() => {
        return () => clearTimeout(snoozeTimerRef.current);
    }, []);

    const handleMarkTaken = (id) => {
        markTaken(id);
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch(e) {} // Stop alarm if user clicks "Got It/Taken"
        }
    };

    const handleMarkMissed = (id) => {
        markMissed(id);
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch(e) {}
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'taken': return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-success/20 text-success text-sm font-bold ring-1 ring-success/30"><CheckCircle2 size={16} /> {getTranslation(lang, 'Taken')}</span>;
            case 'missed': return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-alert/20 text-alert text-sm font-bold ring-1 ring-alert/30"><XCircle size={16} /> {getTranslation(lang, 'Missed')}</span>;
            default: return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-warning/20 text-warning text-sm font-bold ring-1 ring-warning/30"><Clock size={16} /> {getTranslation(lang, 'Pending')}</span>;
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-blue-50 to-action/10 relative custom-scrollbar">

            <TopNavigation />

            <div className="p-4 md:p-8">
                <div className="max-w-7xl mx-auto flex justify-between items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-bold text-primary_dark drop-shadow-sm">{getTranslation(lang, 'Hello')} 😊</h1>
                        <p className="text-lg text-text_secondary font-medium mt-1">{getTranslation(lang, 'Time to take care of your health!')}</p>
                    </div>
                    <div className="flex items-center gap-4 hidden sm:flex">
                        {/* Notification Bell */}
                        <button className="relative p-3 md:p-4 bg-white/50 backdrop-blur-md rounded-full shadow-sm hover:shadow-glow transition-all">
                            <Bell size={28} className="text-primary_dark" />
                            {notifications.length > 0 && <span className="absolute top-2 right-2 w-3 h-3 bg-alert border-2 border-white rounded-full animate-bounce"></span>}
                        </button>

                        {/* Manual Alarm Button */}
                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                                const nextPending = pendingMeds[0];
                                if (nextPending) {
                                    alarmFiredRef.current.delete(nextPending.id);
                                    setAlarmMed(nextPending);
                                }
                            }}
                            title={getTranslation(lang, 'Set Alarm')}
                            className="relative flex items-center gap-2 px-4 py-3 rounded-full shadow-sm hover:shadow-glow transition-all text-white font-bold text-sm"
                            style={{ background: 'linear-gradient(135deg, #3b82f6, #06b6d4)' }}
                        >
                            <AlarmClock size={22} />
                            <span className="hidden md:inline">{getTranslation(lang, 'Set Alarm')}</span>
                        </motion.button>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 pb-20">

                    <div className="lg:col-span-2 space-y-8">

                        {nextMed ? (
                            <FloatingCard delay={0.1} hoverGlow={true} className="border-2 border-primary bg-gradient-to-br from-white/40 to-primary/10 overflow-hidden">
                                <div className="absolute top-0 right-0 p-8 w-64 h-64 bg-primary/20 rounded-full blur-3xl" />
                                <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
                                    <div>
                                        <h3 className="text-action font-bold flex items-center gap-2 mb-2 uppercase tracking-wide"><AlertTriangle size={18} /> {getTranslation(lang, 'Take Now')}</h3>
                                        <h2 className="text-4xl font-bold text-primary_dark mb-2">{nextMed.name}</h2>
                                        <p className="text-xl text-text_secondary font-medium flex items-center gap-2 mb-2"><Clock size={20} /> {nextMed.time} • Dosage: {nextMed.dosage}</p>
                                        {(() => {
                                            const dbInfo = mockMedicineDatabase[nextMed.name.toLowerCase()];
                                            const usageInfo = dbInfo ? dbInfo.usage : (nextMed.customData?.usage || null);
                                            if (usageInfo) {
                                                return <p className="text-sm text-primary_dark font-medium mt-1 mb-4 max-w-sm bg-white/40 p-3 rounded-xl border border-white/50 shadow-sm"><strong className="text-action">Usage:</strong> {usageInfo}</p>;
                                            }
                                            return null;
                                        })()}
                                    </div>
                                    <div className="flex flex-col md:flex-row w-full md:w-auto gap-4">
                                        <Button
                                            onClick={() => handleMarkTaken(nextMed.id)}
                                            className="w-full md:w-auto text-lg py-4 px-8 bg-gradient-to-r from-success to-[#4CAF50] shadow-glow flex items-center justify-center gap-2"
                                        >
                                            <CheckCircle2 size={24} /> {getTranslation(lang, 'Mark as Taken')}
                                        </Button>
                                        <Button
                                            onClick={() => handleMarkMissed(nextMed.id)}
                                            className="w-full md:w-auto text-lg py-4 px-8 bg-gradient-to-r from-alert to-red-500 shadow-glow flex items-center justify-center gap-2 border-0"
                                        >
                                            <XCircle size={24} /> {getTranslation(lang, 'Mark as Missed')}
                                        </Button>
                                    </div>
                                </div>
                            </FloatingCard>
                        ) : (
                            <FloatingCard delay={0.1} className="bg-success/10 border-success/30 text-center py-12">
                                <div className="inline-flex w-20 h-20 bg-success/20 rounded-full items-center justify-center mb-4">
                                    <CheckCircle2 size={40} className="text-success" />
                                </div>
                                <h2 className="text-2xl font-bold text-success mb-2">{getTranslation(lang, 'All Caught Up!')}</h2>
                                <p className="text-text_secondary text-lg">{getTranslation(lang, 'No medicines scheduled')}</p>
                            </FloatingCard>
                        )}

                        <FloatingCard delay={0.2}>
                            <h2 className="text-2xl font-bold text-primary_dark mb-6">💊 {getTranslation(lang, "Today's Medicines")}</h2>
                            <div className="space-y-4">
                                {medicines.filter(m => {
                                    // Hide if explicitly marked taken (legacy)
                                    if (m.status === 'taken') return false;

                                    // Check if it was taken recently based on history
                                    const nowMs = Date.now();
                                    let threshold = 16 * 60 * 60 * 1000; // 16 hours default
                                    if (m.frequency === 'Twice Daily' || m.frequency === 'Twice a Day') threshold = 8 * 60 * 60 * 1000;
                                    else if (m.frequency === 'Weekly' || m.frequency === 'Weekly Once') threshold = 5 * 24 * 60 * 60 * 1000;

                                    const recentlyTaken = history && history.some(h =>
                                        h.medName === m.name &&
                                        h.status === 'taken' &&
                                        (nowMs - h.timestamp) < threshold
                                    );

                                    return !recentlyTaken;
                                }).map(med => (
                                    <GlassCard key={med.id}
                                        className={`p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 cursor-pointer hover:border-action/50 transition-colors ${med.status === 'pending' ? 'border-primary border-2 bg-primary/5' : ''}`}
                                        onClick={() => {
                                            const dbInfo = mockMedicineDatabase[med.name.toLowerCase()];
                                            if (dbInfo) {
                                                setSelectedDrug(dbInfo);
                                            } else if (med.isCustomAI && med.customData) {
                                                setSelectedDrug(med.customData);
                                            } else {
                                                setSelectedDrug({
                                                    name: med.name,
                                                    usage: 'Data not available.',
                                                    symptoms: 'Data not available.',
                                                    dosageRules: () => med.dosage
                                                });
                                            }
                                        }}
                                    >
                                        <div className="flex flex-col truncate max-w-[200px]">
                                            <span className="text-xl font-bold text-text_primary flex items-center gap-2">{med.name} <Info size={16} className="text-action" /></span>
                                            <span className="text-base font-semibold text-text_secondary mt-1">{med.dosage}</span>
                                        </div>
                                        <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                                            <span className="text-action font-bold flex items-center gap-1 text-lg"><Clock size={18} /> {med.time}</span>
                                            {getStatusBadge(med.status)}
                                        </div>
                                    </GlassCard>
                                ))}
                            </div>
                        </FloatingCard>
                    </div>

                    <div>
                        <FloatingCard delay={0.3} className="bg-white/70 backdrop-blur-xl border border-white/50 shadow-elevated relative overflow-hidden">
                            {/* Floating background particles effect */}
                            <div className="absolute top-[-50px] right-[-50px] w-32 h-32 bg-primary/20 rounded-full blur-3xl animate-pulse"></div>
                            <div className="absolute bottom-[-50px] left-[-50px] w-40 h-40 bg-action/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>

                            <h2 className="text-2xl font-bold text-primary_dark mb-4 relative z-10">📈 {getTranslation(lang, 'My Stats')}</h2>
                            <StreakBadge streak={calculateStreak()} />
                            <ProgressBar label={getTranslation(lang, 'Today')} value={adherence.today} />
                            <ProgressBar label={getTranslation(lang, 'This Week')} value={adherence.weekly} />
                            <ProgressBar label={getTranslation(lang, 'This Month')} value={adherence.monthly} />
                            <div className="mt-8 pt-6 border-t border-white/30 text-center">
                                <p className="text-text_secondary italic">"Health is a state of complete harmony of the body, mind and spirit."</p>
                            </div>
                        </FloatingCard>
                    </div>
                </div>

                <LanguageToggle />

                {/* Drug Details Modal */}
                <AnimatePresence>
                    {selectedDrug && (
                        <div className="fixed inset-0 bg-primary_dark/20 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="bg-white/90 backdrop-blur-xl border border-white/50 w-full max-w-lg rounded-3xl shadow-elevated p-8 relative"
                            >
                                <button onClick={() => setSelectedDrug(null)} className="absolute top-6 right-6 text-text_secondary hover:text-alert"><XCircle size={24} /></button>
                                <h2 className="text-2xl font-bold text-primary_dark mb-6 flex items-center gap-2">💊 Drug Analysis: {selectedDrug.name}</h2>

                                <div className="space-y-4">
                                    <div className="bg-primary/10 p-4 rounded-xl">
                                        <h4 className="font-bold text-primary_dark mb-1">Usage</h4>
                                        <p className="text-sm text-text_secondary font-medium">{selectedDrug.usage}</p>
                                    </div>
                                    <div className="bg-warning/10 p-4 rounded-xl">
                                        <h4 className="font-bold text-warning mb-1">Treats Symptoms</h4>
                                        <p className="text-sm text-text_secondary font-medium">{selectedDrug.symptoms}</p>
                                    </div>
                                    <div className="bg-success/10 p-4 rounded-xl">
                                        <h4 className="font-bold text-success mb-1">Age-Adjusted Dosage ({userAge} yrs)</h4>
                                        <p className="text-sm text-text_secondary font-medium">{selectedDrug.dosageRules(userAge)}</p>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

                <AnimatePresence>
                    {!showAI && (
                        <motion.button
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => setShowAI(true)}
                            className="fixed bottom-24 right-8 w-20 h-20 bg-gradient-to-tr from-action to-primary_dark rounded-full flex items-center justify-center text-white shadow-elevated z-40 animate-float border-4 border-white/50"
                        >
                            <Bot size={40} />
                        </motion.button>
                    )}
                </AnimatePresence>
                <MedAIChat isOpen={showAI} onClose={() => setShowAI(false)} />

                {/* Medicine Alarm Modal */}
                <MedicineAlarm
                    med={alarmMed}
                    lang={lang}
                    onTaken={handleAlarmTaken}
                    onMissed={handleAlarmMissed}
                    onSnooze={handleAlarmSnooze}
                />
            </div>
        </div>
    );
};

export default ConsumerDashboard;
