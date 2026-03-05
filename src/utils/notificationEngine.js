import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { requestForToken, onMessageListener } from '../lib/firebase';

export const useNotificationEngine = () => {
    const medicines = useAppStore(state => state.medicines);
    const addNotification = useAppStore(state => state.addNotification);
    const markMissed = useAppStore(state => state.markMissed);

    useEffect(() => {
        // 1. Request Browser Notification Permissions on Load
        if ('Notification' in window) {
            Notification.requestPermission().then((permission) => {
                if (permission === 'granted') {
                    console.log('Notification permission granted.');
                    // 2. Register Device to Firebase Cloud Messaging (FCM) via VAPID
                    requestForToken();
                } else {
                    console.warn('Native Notification permission denied by user.');
                }
            });
        }

        // 3. Listen for Background Foreground FCM Messages
        onMessageListener().then((payload) => {
            console.log("FCM Payload Received: ", payload);
            // We can handle raw FCM foreground messages here if needed,
            // but the AppStore handles local Native Notifications already
        }).catch((err) => console.log('failed: ', err));


        // Note: The periodic medicine checking logic has been centralized inside ConsumerDashboard.jsx
        // to prevent duplicate background notifications.
    }, [medicines, addNotification]);
};
