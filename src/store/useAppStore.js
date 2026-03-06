import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { database } from '../lib/firebase';
import { ref, set as firebaseSet, get, onValue, push, remove as fbRemove, child, off } from 'firebase/database';
import { calculateRescheduledTime } from '../utils/aiService';

// Calculate next dose realistically
const calculateNextDose = (timeStr, frequency, specificDay = null) => {
    const [time, modifier] = timeStr.split(' ');
    let [hours, minutes] = time.split(':');
    if (hours === '12') hours = '00';
    if (modifier === 'PM') hours = parseInt(hours, 10) + 12;

    const date = new Date();
    date.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);

    if (frequency === 'Twice Daily' || frequency === 'Twice a Day') {
        date.setHours(date.getHours() + 12);
    } else if (frequency === 'Weekly' || frequency === 'Weekly Once') {
        date.setDate(date.getDate() + 7);
    } else if (frequency === 'Specific Day' && specificDay) {
        const dayMap = { 'Sunday': 0, 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3, 'Thursday': 4, 'Friday': 5, 'Saturday': 6 };
        const targetDay = dayMap[specificDay];
        if (targetDay !== undefined) {
            let daysUntil = targetDay - date.getDay();
            if (daysUntil <= 0) daysUntil += 7;
            date.setDate(date.getDate() + daysUntil);
        } else {
            date.setDate(date.getDate() + 7);
        }
    } else {
        // Default Daily
        date.setDate(date.getDate() + 1);
    }

    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
};

const calculateAdherence = (history, currentMedicines) => {
    const now = Date.now();
    const msInDay = 86400000;

    const filterByTime = (ms) => history.filter(h => now - h.timestamp <= ms);

    const getScheduled = (days) => {
        let total = 0;
        currentMedicines.forEach(m => {
            if (m.frequency === 'Daily') total += days;
            else if (m.frequency === 'Twice Daily' || m.frequency === 'Twice a Day') total += (days * 2);
            else if (m.frequency === 'Weekly' || m.frequency === 'Weekly Once' || m.frequency === 'Specific Day') {
                total += Math.max(1, Math.floor(days / 7));
            }
        });
        return Math.max(1, total); // Prevent division by zero
    };

    const calculatePercentage = (events, scheduled) => {
        const taken = events.filter(e => e.status === 'taken').length;
        return Math.min(100, Math.round((taken / scheduled) * 100));
    };

    return {
        today: Math.max(0, calculatePercentage(filterByTime(msInDay), getScheduled(1))),
        weekly: Math.max(0, calculatePercentage(filterByTime(msInDay * 7), getScheduled(7))),
        monthly: Math.max(0, calculatePercentage(filterByTime(msInDay * 30), getScheduled(30)))
    };
};

// Mock initial data
// Mock initial data - now empty for production
const initialMedicines = [];

export const useAppStore = create(
    persist(
        (set, getStore) => ({
            // Core User Context
            userId: null,   // Logged-in user's Firebase UID
            userRole: null, // 'mentee' | 'consumer'
            userName: '',
            userAge: 65, // default
            language: 'en', // 'en' | 'te'

            users: [], // Store registered users {username, password}

            // Pairing logic
            activePairingId: null,
            isConnected: false,

            // Active Firebase Listeners (for cleanup on logout)
            authUnsubscribe: null,
            medsUnsubscribe: null,
            historyUnsubscribe: null,
            notifUnsubscribe: null,

            // Actions
            disconnectPairing: () => set({ isConnected: false, activePairingId: null }),

            registerUser: async (username, password) => {
                try {
                    const { createUserWithEmailAndPassword } = await import('firebase/auth');
                    const { auth } = await import('../lib/firebase');

                    if (!auth) throw new Error("Firebase Authentication is unavailable. Please check your Netlify environment variables.");

                    const dummyEmail = `${username.toLowerCase()}@medicareapp.local`;
                    const userCredential = await createUserWithEmailAndPassword(auth, dummyEmail, password);

                    if (!database) throw new Error("Firebase Database not initialized. Check environment variables.");
                    const userRef = ref(database, `users/${userCredential.user.uid}`);
                    await firebaseSet(userRef, {
                        username: username,
                        createdAt: Date.now(),
                        dummyEmail: dummyEmail
                    });

                    set({ userName: username, userId: userCredential.user.uid });
                    getStore().syncUserMedicines(username);
                    return { success: true };
                } catch (error) {
                    console.error(error);
                    let msg = error.message;
                    if (error.code === 'auth/email-already-in-use') msg = 'Username already exists.';
                    if (error.code === 'auth/invalid-email') msg = 'Invalid username format.';
                    return { success: false, message: msg };
                }
            },

            loginUser: async (username, password) => {
                try {
                    const { signInWithEmailAndPassword } = await import('firebase/auth');
                    const { auth } = await import('../lib/firebase');

                    if (!auth) throw new Error("Firebase Authentication is unavailable. Please check your Netlify environment variables.");

                    const dummyEmail = `${username.toLowerCase()}@medicareapp.local`;
                    const userCredential = await signInWithEmailAndPassword(auth, dummyEmail, password);

                    set({ userName: username, userId: userCredential.user.uid });
                    getStore().syncUserMedicines(username);
                    return { success: true };
                } catch (error) {
                    console.error(error);
                    let msg = error.message;
                    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                        msg = 'Incorrect username or password.';
                    }
                    return { success: false, message: msg };
                }
            },

            loginWithGoogle: async () => {
                try {
                    const { signInWithPopup } = await import('firebase/auth');
                    const { auth, googleProvider } = await import('../lib/firebase');

                    if (!auth) throw new Error("Firebase Authentication is unavailable. Please check your Netlify environment variables.");

                    const userCredential = await signInWithPopup(auth, googleProvider);
                    const extractedUserName = userCredential.user.displayName || userCredential.user.email.split('@')[0];
                    set({
                        userName: extractedUserName,
                        userId: userCredential.user.uid
                    });
                    getStore().syncUserMedicines(extractedUserName);
                    return { success: true };
                } catch (error) {
                    console.error(error);
                    return { success: false, message: error.message };
                }
            },

            setUserRole: (role) => set({ userRole: role, isConnected: true }),
            setUserName: (name) => set({ userName: name }),
            setLanguage: (lang) => set({ language: lang }),
            logout: async () => {
                try {
                    const state = getStore();
                    // Cleanup active Firebase listeners
                    if (state.medsUnsubscribe) state.medsUnsubscribe();
                    if (state.historyUnsubscribe) state.historyUnsubscribe();
                    if (state.notifUnsubscribe) state.notifUnsubscribe();
                    if (state.isConnected && state.activePairingId && database) {
                        const medsRef = ref(database, `pairings/${state.activePairingId}/medicines`);
                        const historyRef = ref(database, `pairings/${state.activePairingId}/medicineHistory`);
                        const notifRef = ref(database, `pairings/${state.activePairingId}/notifications`);
                        off(medsRef);
                        off(historyRef);
                        off(notifRef);
                    }

                    const { signOut } = await import('firebase/auth');
                    const { auth } = await import('../lib/firebase');
                    await signOut(auth);
                    set({
                        userId: null,
                        userRole: null,
                        userName: '',
                        isConnected: false,
                        activePairingId: null,
                        medicines: [],
                        medicineHistory: [],
                        medsUnsubscribe: null,
                        historyUnsubscribe: null,
                        notifUnsubscribe: null
                    });
                } catch (e) {
                    console.error(e);
                    set({ userId: null, userRole: null, userName: '', isConnected: false, activePairingId: null, medicines: [], medicineHistory: [] });
                }
            },

            medicines: initialMedicines,

            // ─── AUTH LISTENER & USER MEDICINES SYNC ───────────────────────────────────────────
            initAuthListener: async () => {
                const state = getStore();
                if (state.authUnsubscribe) return; // Already listening

                const { onAuthStateChanged } = await import('firebase/auth');
                const { auth } = await import('../lib/firebase');

                if (!auth) {
                    console.warn("Firebase Auth is not initialized. Skipping auth listener.");
                    return;
                }

                const unsubscribe = onAuthStateChanged(auth, (user) => {
                    if (user) {
                        const extractedUserName = user.displayName || user.email?.split('@')[0] || 'UnknownUser';
                        set({ userId: user.uid, userName: extractedUserName });
                        getStore().syncUserMedicines(extractedUserName);
                    } else {
                        // Not logged in or logged out
                        set({ userId: null, userName: '', medicines: [] });
                    }
                });
                set({ authUnsubscribe: unsubscribe });
            },

            syncUserMedicines: (username) => {
                const state = getStore();

                // Clear any existing personal data listeners
                if (state.medsUnsubscribe) state.medsUnsubscribe();
                if (state.historyUnsubscribe) state.historyUnsubscribe();

                if (!username) return;

                // Only sync personal medicines if NOT connected via pairing
                if (!state.isConnected && database) {
                    const userMedsRef = ref(database, `users/${username}/medicines`);
                    const unsubMeds = onValue(userMedsRef, (snapshot) => {
                        const data = snapshot.val();
                        if (data) {
                            const medsArray = Object.keys(data).map(key => ({ ...data[key], firebaseKey: key }));
                            set({ medicines: medsArray });
                        } else {
                            set({ medicines: [] }); // User has no medicines
                        }
                    });

                    const userHistoryRef = ref(database, `users/${username}/medicineHistory`);
                    const unsubHistory = onValue(userHistoryRef, (snapshot) => {
                        const data = snapshot.val();
                        if (data) {
                            const historyArray = Object.values(data);
                            set({ medicineHistory: historyArray, adherence: calculateAdherence(historyArray, getStore().medicines) });
                        } else {
                            set({ medicineHistory: [], adherence: { today: 100, weekly: 100, monthly: 100 } });
                        }
                    });

                    // Sync notifications for personal use
                    const userNotifRef = ref(database, `users/${username}/notifications`);
                    const unsubNotif = onValue(userNotifRef, (snapshot) => {
                        const data = snapshot.val();
                        if (data) {
                            const notifArray = Object.keys(data).map(key => ({ ...data[key], firebaseKey: key }));
                            // Sort by timestamp descending
                            notifArray.sort((a, b) => b.timestamp - a.timestamp);
                            set({ notifications: notifArray });
                        } else {
                            set({ notifications: [] });
                        }
                    });

                    set({ medsUnsubscribe: unsubMeds, historyUnsubscribe: unsubHistory, notifUnsubscribe: unsubNotif });
                }
            },
            // ───────────────────────────────────────────────────────────────────────────────

            // Re-attach listeners when app loads if user is persisted as connected
            initializeConnection: () => {
                const state = getStore();
                if (state.isConnected && state.activePairingId && database) {
                    const medsRef = ref(database, `pairings/${state.activePairingId}/medicines`);
                    onValue(medsRef, (snapshot) => {
                        const data = snapshot.val();
                        if (data) {
                            const medsArray = Object.keys(data).map(key => ({
                                ...data[key],
                                firebaseKey: key
                            }));
                            set({ medicines: medsArray });
                        } else {
                            set({ medicines: [] });
                        }
                    });

                    // Load syncing history
                    const historyRef = ref(database, `pairings/${state.activePairingId}/medicineHistory`);
                    onValue(historyRef, (snapshot) => {
                        const historyData = snapshot.val();
                        if (historyData) {
                            const historyArray = Object.values(historyData);
                            set({ medicineHistory: historyArray, adherence: calculateAdherence(historyArray, getStore().medicines) });
                        }
                    });

                    // Load syncing notifications
                    const notifRef = ref(database, `pairings/${state.activePairingId}/notifications`);
                    onValue(notifRef, (snapshot) => {
                        const notifData = snapshot.val();
                        if (notifData) {
                            const notifArray = Object.keys(notifData).map(key => ({ ...notifData[key], firebaseKey: key }));
                            notifArray.sort((a, b) => b.timestamp - a.timestamp);
                            set({ notifications: notifArray });
                        }
                    });
                }
            },

            // Firebase Syncing logic
            setPairingCode: (code) => {
                if (!database) return;
                set({ activePairingId: code, isConnected: true });

                const medsRef = ref(database, `pairings/${code}/medicines`);
                onValue(medsRef, (snapshot) => {
                    const data = snapshot.val();
                    if (data) {
                        const medsArray = Object.keys(data).map(key => ({
                            ...data[key],
                            firebaseKey: key
                        }));
                        set({ medicines: medsArray });
                    } else {
                        set({ medicines: [] });
                    }
                });

                const historyRef = ref(database, `pairings/${code}/medicineHistory`);
                onValue(historyRef, (snapshot) => {
                    const historyData = snapshot.val();
                    if (historyData) {
                        const historyArray = Object.values(historyData);
                        set({ medicineHistory: historyArray, adherence: calculateAdherence(historyArray, getStore().medicines) });
                    }
                });

                const notifRef = ref(database, `pairings/${code}/notifications`);
                onValue(notifRef, (snapshot) => {
                    const notifData = snapshot.val();
                    if (notifData) {
                        const notifArray = Object.keys(notifData).map(key => ({ ...notifData[key], firebaseKey: key }));
                        notifArray.sort((a, b) => b.timestamp - a.timestamp);
                        set({ notifications: notifArray });
                    }
                });
            },

            addMedicine: async (med) => {
                const { activePairingId, isConnected, userName } = getStore();
                // Ensure globally unique ID even if added in the exact same millisecond
                const generatedId = Date.now() + Math.floor(Math.random() * 10000);
                const newMed = { ...med, id: generatedId, status: 'pending', missedCount: 0 };

                if (isConnected && activePairingId && database) {
                    const medsRef = ref(database, `pairings/${activePairingId}/medicines`);
                    await firebaseSet(push(medsRef), newMed);
                } else if (userName && database) {
                    // Sync to personal user database if logged in but unpaired
                    const userMedsRef = ref(database, `users/${userName}/medicines`);
                    await firebaseSet(push(userMedsRef), newMed);
                } else {
                    // Fallback to local memory only if not logged in at all
                    set((state) => ({ medicines: [...state.medicines, newMed] }));
                }
            },

            markTaken: async (id) => {
                const state = getStore();
                const medToUpdate = state.medicines.find(m => m.id === id);
                if (!medToUpdate) return;

                const nextTime = calculateNextDose(medToUpdate.time, medToUpdate.frequency, medToUpdate.specificDay);
                const nextMed = { ...medToUpdate, id: Date.now(), time: nextTime, status: 'pending', missedCount: 0 };

                const historyEvent = { id: Date.now(), medId: medToUpdate.id, medName: medToUpdate.name, status: 'taken', timestamp: Date.now() };
                const newHistory = [historyEvent, ...(state.medicineHistory || [])].slice(0, 1000);
                const newAdherence = calculateAdherence(newHistory, state.medicines);

                if (state.isConnected && state.activePairingId && medToUpdate.firebaseKey && database) {
                    const medRef = ref(database, `pairings/${state.activePairingId}/medicines/${medToUpdate.firebaseKey}`);
                    await firebaseSet(medRef, nextMed);
                    const historyListRef = ref(database, `pairings/${state.activePairingId}/medicineHistory`);
                    await firebaseSet(push(historyListRef), historyEvent);
                } else if (state.userName && medToUpdate.firebaseKey && database) {
                    const userMedRef = ref(database, `users/${state.userName}/medicines/${medToUpdate.firebaseKey}`);
                    await firebaseSet(userMedRef, nextMed);
                    const userHistoryListRef = ref(database, `users/${state.userName}/medicineHistory`);
                    await firebaseSet(push(userHistoryListRef), historyEvent);
                } else {
                    set((s) => ({
                        medicines: s.medicines.map(m => m.id === id ? nextMed : m),
                        medicineHistory: newHistory,
                        adherence: newAdherence
                    }));
                }

                state.addNotification({
                    roleTarget: 'both',
                    type: 'taken',
                    message: `${state.userName || 'Consumer'} has taken ${medToUpdate.name} successfully.`
                });
            },

            markMissed: async (id) => {
                const state = getStore();
                const medToUpdate = state.medicines.find(m => m.id === id);
                if (!medToUpdate) return;

                const newTime = await calculateRescheduledTime(medToUpdate.name, medToUpdate.time, medToUpdate.frequency);

                const newMissedCount = medToUpdate.missedCount + 1;

                // Skip if AI suggests, or if we have reached 3 consecutive misses
                const shouldSkip = newTime === 'SKIP' || newMissedCount >= 3;

                let targetMed;
                if (!shouldSkip) {
                    targetMed = { ...medToUpdate, id: Date.now(), time: newTime, status: 'pending', missedCount: newMissedCount };
                } else {
                    const nextRegularTime = calculateNextDose(medToUpdate.time, medToUpdate.frequency, medToUpdate.specificDay);
                    targetMed = { ...medToUpdate, id: Date.now(), time: nextRegularTime, status: 'pending', missedCount: 0 };
                }

                const historyEvent = { id: Date.now(), medId: medToUpdate.id, medName: medToUpdate.name, status: 'missed', timestamp: Date.now() };
                const newHistory = [historyEvent, ...(state.medicineHistory || [])].slice(0, 1000);
                const newAdherence = calculateAdherence(newHistory, state.medicines);


                if (state.isConnected && state.activePairingId && medToUpdate.firebaseKey && database) {
                    const medRef = ref(database, `pairings/${state.activePairingId}/medicines/${medToUpdate.firebaseKey}`);
                    // Overwrite with the makeup dose schedule, or leave it missed if skipped
                    await firebaseSet(medRef, targetMed);
                    const historyListRef = ref(database, `pairings/${state.activePairingId}/medicineHistory`);
                    await firebaseSet(push(historyListRef), historyEvent);
                } else if (state.userName && medToUpdate.firebaseKey && database) {
                    const userMedRef = ref(database, `users/${state.userName}/medicines/${medToUpdate.firebaseKey}`);
                    await firebaseSet(userMedRef, targetMed);
                    const userHistoryListRef = ref(database, `users/${state.userName}/medicineHistory`);
                    await firebaseSet(push(userHistoryListRef), historyEvent);
                } else {
                    set((s) => ({
                        medicines: s.medicines.map(m => m.id === id ? targetMed : m),
                        medicineHistory: newHistory,
                        adherence: newAdherence
                    }));
                }

                if (newMissedCount < 3) {
                    // Send to Consumer
                    state.addNotification({
                        roleTarget: 'consumer',
                        type: 'alert',
                        message: `Missed dose of ${medToUpdate.name}. Please take your medicine. (${newMissedCount}/3 missed)`
                    });
                    // Send strictly to Mentee
                    state.addNotification({
                        roleTarget: 'mentee',
                        type: 'alert',
                        message: `${state.userName || 'Consumer'} missed their dose of ${medToUpdate.name}. Please ensure they take it.`
                    });
                } else if (newMissedCount === 3) {
                    state.addNotification({
                        roleTarget: 'mentee',
                        type: 'CRITICAL ALERT',
                        message: `WARNING: Consumer has missed ${medToUpdate.name} ${newMissedCount} times consecutively. Please intervene immediately.`
                    });

                    state.addNotification({
                        roleTarget: 'consumer',
                        type: 'CRITICAL ALERT',
                        message: `CRITICAL: You have missed ${medToUpdate.name} ${newMissedCount} times. Please take your medicine immediately!`
                    });
                }

                const notificationMsg = shouldSkip
                    ? `Smart AI skipped a makeup dose for ${medToUpdate.name} as it is too close to the next scheduled time.`
                    : `Smart AI rescheduled ${medToUpdate.name} to ${newTime} due to missed dose.`;

                state.addNotification({
                    roleTarget: 'both',
                    type: 'missed',
                    message: notificationMsg
                });
            },

            removeMedicine: async (id) => {
                const state = getStore();
                const medToRemove = state.medicines.find(m => m.id === id);
                if (state.isConnected && state.activePairingId && medToRemove?.firebaseKey && database) {
                    const medRef = ref(database, `pairings/${state.activePairingId}/medicines/${medToRemove.firebaseKey}`);
                    await fbRemove(medRef);
                } else if (state.userName && medToRemove?.firebaseKey && database) {
                    // Sync to personal user database
                    const userMedRef = ref(database, `users/${state.userName}/medicines/${medToRemove.firebaseKey}`);
                    await fbRemove(userMedRef);
                } else {
                    set((s) => ({ medicines: s.medicines.filter(m => m.id !== id) }));
                }
            },

            optimizeSchedule: async () => {
                const state = getStore();
                if (state.medicines.length < 2) return;

                const { optimizeMedicineSchedule } = await import('../utils/aiService');
                const optimizedMeds = await optimizeMedicineSchedule(state.medicines);

                if (!optimizedMeds) {
                    state.addNotification({
                        roleTarget: 'both',
                        type: 'error',
                        message: 'Failed to optimize schedule with AI. Please try again later.'
                    });
                    return;
                }

                // Map the new times back to the original medicines
                const newMedicines = state.medicines.map(med => {
                    const optimized = optimizedMeds.find(o => o.id === med.id);
                    return optimized ? { ...med, time: optimized.time } : med;
                });

                if (state.isConnected && state.activePairingId && database) {
                    const medsListRef = ref(database, `pairings/${state.activePairingId}/medicines`);
                    await firebaseSet(medsListRef, newMedicines.reduce((acc, med, idx) => {
                        const key = med.firebaseKey || `ai_opt_${idx}`;
                        acc[key] = { ...med, firebaseKey: key };
                        return acc;
                    }, {}));
                } else if (state.userName && database) {
                    // Sync to personal user database
                    const userMedsListRef = ref(database, `users/${state.userName}/medicines`);
                    await firebaseSet(userMedsListRef, newMedicines.reduce((acc, med, idx) => {
                        const key = med.firebaseKey || `ai_opt_${idx}`;
                        acc[key] = { ...med, firebaseKey: key };
                        return acc;
                    }, {}));
                } else {
                    set({ medicines: newMedicines });
                }

                state.addNotification({
                    roleTarget: 'both',
                    type: 'system',
                    message: 'Smart AI Agent has successfully optimized your medicine times to prevent interactions and improve adherence.'
                });
            },

            medicineHistory: [],
            adherence: { today: 100, weekly: 100, monthly: 100 },
            notifications: [],
            addNotification: async (notif) => {
                const state = getStore();
                const newNotif = {
                    id: Date.now(),
                    timestamp: Date.now(),
                    ...notif
                };

                // Browser side notification
                if ('Notification' in window && Notification.permission === 'granted') {
                    const currentUserRole = state.userRole;
                    if (notif.roleTarget === 'both' || notif.roleTarget === currentUserRole) {
                        try {
                            new Notification(notif.type === 'CRITICAL ALERT' ? '🚨 CRITICAL ALERT 🚨' : 'MediCare Update', {
                                body: notif.message,
                                icon: '/vite.svg',
                                requireInteraction: notif.type === 'CRITICAL ALERT'
                            });
                        } catch (e) {
                            console.error('Failed to show system notification', e);
                        }
                    }
                }

                // Sync to Firebase
                if (state.isConnected && state.activePairingId && database) {
                    const notifRef = ref(database, `pairings/${state.activePairingId}/notifications`);
                    await firebaseSet(push(notifRef), newNotif);
                } else if (state.userName && database) {
                    const userNotifRef = ref(database, `users/${state.userName}/notifications`);
                    await firebaseSet(push(userNotifRef), newNotif);
                } else {
                    // Fallback to local
                    set((state) => ({
                        notifications: [newNotif, ...state.notifications].slice(0, 100)
                    }));
                }
            },
        }),
        {
            name: 'medicare-storage', // Save state to localStorage
            partialize: (state) => ({
                userId: state.userId,
                userRole: state.userRole,
                userName: state.userName,
                userAge: state.userAge,
                language: state.language,
                isConnected: state.isConnected,
                activePairingId: state.activePairingId
            }),
        }
    )
);
