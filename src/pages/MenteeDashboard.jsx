import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { FloatingCard } from '../components/common/FloatingCard';
import { GlassCard } from '../components/common/GlassCard';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { MedAIChat } from '../components/ai/MedAIChat';
import { TopNavigation, LanguageToggle } from '../components/common/Navigation';
import { Bell, Bot, User, Clock, CheckCircle2, XCircle, AlertCircle, Plus, Trash2, Info } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { getTranslation } from '../utils/i18n';
import { mockMedicineDatabase, additionalMedicineList } from '../utils/medicineDatabase';
import { requestForToken, onMessageListener } from '../lib/firebase';

const ProgressBar = ({ label, value }) => (
    <div className="mb-4">
        <div className="flex justify-between text-sm mb-1 font-medium">
            <span className="text-text_secondary">{label}</span>
            <span className="text-primary_dark">{value}%</span>
        </div>
        <div className="w-full bg-white/30 rounded-full h-2.5 overflow-hidden shadow-inner">
            <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${value}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
                className="bg-gradient-to-r from-primary to-action h-2.5 rounded-full"
            />
        </div>
    </div>
);

const MenteeDashboard = () => {
    const medicines = useAppStore(state => state.medicines);
    const history = useAppStore(state => state.medicineHistory);
    const adherence = useAppStore(state => state.adherence);
    const addMedicine = useAppStore(state => state.addMedicine);
    const removeMedicine = useAppStore(state => state.removeMedicine);
    const lang = useAppStore(state => state.language);
    const activePairingId = useAppStore(state => state.activePairingId);
    const addNotification = useAppStore(state => state.addNotification);
    const notifiedMedsRef = React.useRef(new Map());
    const notifications = useAppStore(state => state.notifications);

    const userAge = useAppStore(state => state.userAge);
    const [showAI, setShowAI] = useState(false);
    const [activePopup, setActivePopup] = useState(null);
    const [form, setForm] = useState({ name: '', time: '', time2: '', frequency: 'Daily', specificDay: 'Monday' });
    const [selectedDrug, setSelectedDrug] = useState(null);
    const [isFetchingDetails, setIsFetchingDetails] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isOptimizing, setIsOptimizing] = useState(false);
    const optimizeSchedule = useAppStore(state => state.optimizeSchedule);

    const handleOptimizeSchedule = async () => {
        if (medicines.length < 2) return;
        setIsOptimizing(true);
        // Simulate AI analysis delay
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (optimizeSchedule) {
            await optimizeSchedule();
        }
        setIsOptimizing(false);
    };

    const handleAddMed = async (e) => {
        e.preventDefault();
        if (!form.name || !form.time || isSubmitting) return;

        setIsSubmitting(true);
        // Auto resolve dosage based on DB or AI
        const dbKey = form.name.toLowerCase();
        const drugInfo = mockMedicineDatabase[dbKey];

        let autoDosage = 'Dosage pending physician review';
        let customDrugInfo = null;

        if (drugInfo) {
            autoDosage = drugInfo.dosageRules(userAge);
        } else {
            // Use AI for arbitrary medicines
            try {
                const { analyzeMedicineQuery } = await import('../utils/aiService');
                const analysisResult = await analyzeMedicineQuery(form.name);
                if (analysisResult.type === 'medicine_analysis' && analysisResult.analysis?.dosage) {
                    autoDosage = analysisResult.analysis.dosage;
                    // Provide temporary contextual data for the modal
                    customDrugInfo = {
                        name: analysisResult.analysis.name || form.name,
                        usage: analysisResult.analysis.usage || 'AI analysis unavailable',
                        symptoms: 'Based on AI analysis',
                        dosageRules: () => autoDosage
                    };
                }
            } catch (err) {
                console.error("AI Auto-Dosage Failed", err);
            }
        }

        const baseMed = {
            ...form,
            dosage: autoDosage,
            isCustomAI: !!customDrugInfo,
            customData: customDrugInfo
        };

        if (form.frequency === 'Twice a Day') {
            addMedicine({ ...baseMed, time: form.time });
            if (form.time2) {
                addMedicine({ ...baseMed, time: form.time2 });
            }
        } else {
            addMedicine(baseMed);
        }

        setForm({ name: '', time: '', time2: '', frequency: 'Daily', specificDay: 'Monday' });
        setIsSubmitting(false);
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'taken': return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-success/20 text-success text-xs font-bold ring-1 ring-success/30"><CheckCircle2 size={12} /> {getTranslation(lang, 'Taken')}</span>;
            case 'missed': return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-alert/20 text-alert text-xs font-bold ring-1 ring-alert/30"><XCircle size={12} /> {getTranslation(lang, 'Missed')}</span>;
            default: return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-warning/20 text-warning text-xs font-bold ring-1 ring-warning/30"><Clock size={12} /> {getTranslation(lang, 'Pending')}</span>;
        }
    };

    React.useEffect(() => {
        // Request Permission for Notifications on load
        requestForToken();

        // Listen for foreground Firebase Cloud Messages
        const unsubscribe = onMessageListener().then((payload) => {
            console.log("FCM Payload:", payload);
            setActivePopup({ message: payload?.notification?.body || "New notification received!" });
        }).catch(err => console.log('FCM Error: ', err));

        // Medicine exact-time alert checker
        const timeChecker = setInterval(() => {
            const now = new Date();
            const nowMs = now.getTime();

            const pendingMeds = medicines.filter(m => m.status === 'pending');
            pendingMeds.forEach(med => {
                const history = useAppStore.getState().medicineHistory;
                let threshold = 16 * 60 * 60 * 1000;
                if (med.frequency === 'Twice Daily' || med.frequency === 'Twice a Day') threshold = 8 * 60 * 60 * 1000;
                else if (med.frequency === 'Weekly' || med.frequency === 'Weekly Once') threshold = 5 * 24 * 60 * 60 * 1000;

                const recentlyTaken = history && history.some(h =>
                    h.medName === med.name &&
                    h.status === 'taken' &&
                    (nowMs - h.timestamp) < threshold
                );

                if (recentlyTaken) return;

                const [timeStr, modifier] = med.time.split(' ');
                let [hours, minutes] = timeStr.split(':');
                hours = parseInt(hours, 10);
                minutes = parseInt(minutes, 10);
                if (hours === 12 && modifier === 'AM') hours = 0;
                else if (modifier === 'PM' && hours !== 12) hours += 12;

                const medTime = new Date();
                medTime.setHours(hours, minutes, 0, 0);

                const diffMs = nowMs - medTime.getTime();

                if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
                    const lastNotified = notifiedMedsRef.current.get(med.id) || 0;
                    if (nowMs - lastNotified > 2 * 60 * 1000) {

                        // Check if a notification for this medicine at this time already exists in the synced notifications
                        const alreadyNotified = notifications.some(n =>
                            n.type === 'medicine_time' &&
                            n.medId === med.id &&
                            Math.abs(n.timestamp - nowMs) < 60000 // within 1 minute
                        );

                        if (!alreadyNotified) {
                            notifiedMedsRef.current.set(med.id, nowMs);
                            addNotification({
                                roleTarget: 'both',
                                type: 'medicine_time',
                                medId: med.id,
                                message: lang === 'en' ? `Snooze Reminder: Consumer must take ${med.name} - ${med.dosage}` : `రిమైండర్: ${med.name} వేసుకోండి - ${med.dosage}`
                            });
                        }
                    }
                }
            });
        }, 1000); // Check every 10 seconds

        return () => clearInterval(timeChecker);
    }, [medicines, addNotification, lang]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-[#E1F5FE] to-primary/10 relative custom-scrollbar">

            <TopNavigation />

            {/* FCM Native Notification Listener */}
            <AnimatePresence>
                {activePopup && (
                    <div className="fixed inset-0 z-[999999] flex justify-center items-center" style={{ width: '100vw', height: '100vh', margin: 0, padding: 0 }}>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setActivePopup(null)} />
                        <motion.div initial={{ opacity: 0, y: -50, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9, y: -20 }} className="relative z-[1000000] w-[90%] max-w-sm bg-white border-4 border-primary rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center animate-pulse-alert">
                            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-4"><Bell size={36} className="text-primary drop-shadow-md" /></div>
                            <h3 className="text-2xl font-black text-primary uppercase tracking-wider mb-2">Live Alert</h3>
                            <p className="text-slate-700 text-lg font-bold mb-6">{activePopup.message}</p>
                            <button onClick={() => setActivePopup(null)} className="w-full bg-primary hover:bg-primary_dark text-white py-4 px-6 rounded-2xl text-xl font-bold transition-all shadow-glow active:scale-95">Got It</button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <div className="p-4 md:p-8">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-primary_dark drop-shadow-sm">{getTranslation(lang, 'Good Morning')} 👋</h1>
                        <p className="text-text_secondary font-medium mt-1">{getTranslation(lang, "Here's your care overview")}</p>
                        {activePairingId && (
                            <div className="mt-4 inline-flex items-center gap-3 bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-primary/30 shadow-sm">
                                <span className="text-sm font-semibold text-text_secondary">Your Pairing Code:</span>
                                <span className="text-xl font-mono font-bold text-primary_dark tracking-widest select-all">{activePairingId}</span>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-4 hidden sm:flex">
                        <button className="relative p-3 bg-white/50 backdrop-blur-md rounded-full shadow-sm hover:shadow-glow transition-all">
                            <Bell size={24} className="text-primary_dark" />
                            {notifications.length > 0 && <span className="absolute top-2 right-2 w-3 h-3 bg-alert border-2 border-white rounded-full animate-bounce"></span>}
                        </button>
                        <div className="w-12 h-12 bg-gradient-to-tr from-primary to-action rounded-full flex items-center justify-center text-white shadow-card">
                            <User size={24} />
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 pb-20">

                    {/* Left Column */}
                    <div className="lg:col-span-2 space-y-8">

                        <FloatingCard delay={0.2}>
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-xl font-bold text-primary_dark flex items-center gap-2">📋 {getTranslation(lang, 'Consumer Medicine Schedule')}</h2>
                                <Button onClick={handleOptimizeSchedule} disabled={isOptimizing || medicines.length < 2} className="bg-gradient-to-r from-secondary to-action hover:shadow-glow text-sm py-1.5 px-3">
                                    {isOptimizing ? 'Optimizing...' : '✨ AI Smart Schedule'}
                                </Button>
                            </div>

                            <div className="space-y-4">
                                {medicines.map(med => {
                                    // Dynamically check if taken recently to show "Taken" badge to caregiver
                                    const nowMs = Date.now();
                                    let threshold = 16 * 60 * 60 * 1000;
                                    if (med.frequency === 'Twice Daily' || med.frequency === 'Twice a Day') threshold = 8 * 60 * 60 * 1000;
                                    else if (med.frequency === 'Weekly' || med.frequency === 'Weekly Once') threshold = 5 * 24 * 60 * 60 * 1000;

                                    const recentlyTaken = history && history.some(h =>
                                        h.medName === med.name &&
                                        h.status === 'taken' &&
                                        (nowMs - h.timestamp) < threshold
                                    );

                                    const displayStatus = recentlyTaken ? 'taken' : med.status;

                                    return (
                                        <GlassCard key={med.id}
                                            className="p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-l-4 border-l-primary hover:border-l-action cursor-pointer relative"
                                            onClick={async () => {
                                                if (isFetchingDetails) return;
                                                setIsFetchingDetails(true);
                                                setSelectedDrug({ name: med.name, isLoading: true });

                                                try {
                                                    const { fetchMedicineDetails } = await import('../utils/aiService');
                                                    const aiDetails = await fetchMedicineDetails(med.name);
                                                    setSelectedDrug(aiDetails);
                                                } catch (err) {
                                                    console.error("Failed to fetch details", err);
                                                    setSelectedDrug({
                                                        name: med.name,
                                                        usage: 'Data not available.',
                                                        symptoms: 'Data not available.',
                                                        mainDrug: 'Unknown',
                                                        dosageRules: () => med.dosage
                                                    });
                                                } finally {
                                                    setIsFetchingDetails(false);
                                                }
                                            }}
                                        >
                                            <div className="flex flex-col truncate max-w-[200px]">
                                                <span className="text-lg font-bold text-text_primary flex items-center gap-2">{med.name} <Info size={14} className="text-action" /></span>
                                                <span className="text-sm font-semibold text-action flex items-center gap-1 mt-1"><Clock size={14} /> {med.time}</span>
                                            </div>
                                            <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                                                <span className="text-xs font-medium text-text_secondary bg-white/40 px-3 py-1 rounded-lg truncate max-w-[150px]">{med.dosage}</span>
                                                {getStatusBadge(displayStatus)}
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeMedicine(med.id);
                                                    }}
                                                    className="p-2 ml-2 text-alert hover:bg-alert/10 rounded-full transition-colors"
                                                    title="Delete Medicine"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </GlassCard>
                                    )
                                })}
                            </div>
                        </FloatingCard>

                        {/* Live Alerts Stream */}
                        <FloatingCard delay={0.3}>
                            <h2 className="text-xl font-bold text-primary_dark flex items-center gap-2 mb-6">🔔 {getTranslation(lang, 'Alerts & Activity')}</h2>
                            <div className="space-y-3">
                                {notifications.slice(0, 3).map(notif => (
                                    <div key={notif.id} className="flex items-start gap-3 p-4 bg-success/10 border border-success/20 rounded-xl relative overflow-hidden">
                                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-success"></div>
                                        <CheckCircle2 className="text-success shrink-0" />
                                        <div>
                                            <h4 className="font-bold text-success capitalize">{notif.type}</h4>
                                            <p className="text-sm text-text_secondary mt-1">{notif.message}</p>
                                        </div>
                                    </div>
                                ))}
                                {notifications.length === 0 && (
                                    <p className="text-text_secondary text-sm italic">No recent activity.</p>
                                )}
                            </div>
                        </FloatingCard>
                    </div>

                    {/* Right Column */}
                    <div className="space-y-8">
                        <FloatingCard delay={0.2} className="p-6">
                            <div className="mb-6">
                                <h2 className="text-xl font-bold text-primary_dark flex items-center gap-2">➕ {getTranslation(lang, 'Add Medicine')}</h2>
                            </div>
                            <form onSubmit={handleAddMed} className="space-y-4">
                                <div>
                                    <Input label="Medicine Name" placeholder="e.g. Lisinopril (Search Medicine)" list="medicine-names" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                                    <datalist id="medicine-names">
                                        {Object.entries(mockMedicineDatabase).map(([key, m]) => (
                                            <option key={key} value={m.name} />
                                        ))}
                                        {additionalMedicineList.map(name => (
                                            <option key={name} value={name} />
                                        ))}
                                    </datalist>
                                </div>
                                <div className="grid grid-cols-1 gap-4">
                                    <Input label={form.frequency === 'Twice a Day' ? "First Time *" : "Time *"} type="time" required value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} />
                                    {form.frequency === 'Twice a Day' && (
                                        <Input label="Second Time *" type="time" required={form.frequency === 'Twice a Day'} value={form.time2} onChange={e => setForm({ ...form, time2: e.target.value })} />
                                    )}
                                    <p className="text-xs text-text_secondary ml-1 mt-[-10px]">* Dosage automatically calculated by AI.</p>
                                </div>
                                <div className="flex flex-col gap-1.5 w-full">
                                    <label className="text-sm font-medium text-text_secondary ml-1">Frequency</label>
                                    <select className="w-full bg-white/40 border border-white/50 text-text_primary rounded-xl px-4 py-3 outline-none focus:bg-white/60 focus:border-primary focus:shadow-glow appearance-none" value={form.frequency} onChange={e => setForm({ ...form, frequency: e.target.value })}>
                                        <option value="Daily">Daily</option>
                                        <option value="Twice a Day">Twice a Day</option>
                                        <option value="Weekly Once">Weekly Once</option>
                                        <option value="Specific Day">Specific Day</option>
                                    </select>
                                </div>
                                {(form.frequency === 'Weekly Once' || form.frequency === 'Specific Day') && (
                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label className="text-sm font-medium text-text_secondary ml-1">Day of the Week</label>
                                        <select className="w-full bg-white/40 border border-white/50 text-text_primary rounded-xl px-4 py-3 outline-none focus:bg-white/60 focus:border-primary focus:shadow-glow appearance-none" value={form.specificDay} onChange={e => setForm({ ...form, specificDay: e.target.value })}>
                                            <option value="Monday">Monday</option>
                                            <option value="Tuesday">Tuesday</option>
                                            <option value="Wednesday">Wednesday</option>
                                            <option value="Thursday">Thursday</option>
                                            <option value="Friday">Friday</option>
                                            <option value="Saturday">Saturday</option>
                                            <option value="Sunday">Sunday</option>
                                        </select>
                                    </div>
                                )}
                                <Button type="submit" disabled={isSubmitting} fullWidth className="mt-4 shadow-glow flex items-center justify-center gap-2">
                                    <Plus size={18} /> {isSubmitting ? 'Analyzing & Adding...' : getTranslation(lang, 'Add Medicine')}
                                </Button>
                            </form>
                        </FloatingCard>

                        <FloatingCard delay={0.3}>
                            <h2 className="text-xl font-bold text-primary_dark mb-6">📊 {getTranslation(lang, 'Consumer Adherence')}</h2>
                            <ProgressBar label={getTranslation(lang, 'Today')} value={adherence.today} />
                            <ProgressBar label={getTranslation(lang, 'This Week')} value={adherence.weekly} />
                            <ProgressBar label={getTranslation(lang, 'This Month')} value={adherence.monthly} />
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

                                {selectedDrug.isLoading ? (
                                    <div className="flex flex-col items-center justify-center p-8 space-y-4">
                                        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                                        <p className="text-text_secondary font-medium animate-pulse">Med AI is analyzing this medicine...</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="bg-primary/10 p-4 rounded-xl">
                                            <h4 className="font-bold text-primary_dark mb-1">Main Drug / Active Ingredient</h4>
                                            <p className="text-sm text-text_secondary font-medium">{selectedDrug.mainDrug}</p>
                                        </div>
                                        <div className="bg-action/10 p-4 rounded-xl">
                                            <h4 className="font-bold text-action mb-1">Usage</h4>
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
                                )}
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
                            className="fixed bottom-24 right-8 w-16 h-16 bg-gradient-to-tr from-primary to-action rounded-full flex items-center justify-center text-white shadow-elevated z-40 animate-float"
                        >
                            <Bot size={32} />
                        </motion.button>
                    )}
                </AnimatePresence>
                <MedAIChat isOpen={showAI} onClose={() => setShowAI(false)} />
            </div>
        </div>
    );
};

export default MenteeDashboard;
