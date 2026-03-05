export const translations = {
    en: {
        // Auth & Role
        "Login": "Login",
        "Signup": "Signup",
        "Username": "Username",
        "Password": "Password",
        "Create Account": "Create Account",
        "Who Are You?": "Who Are You?",
        "Select your role": "Select your role to continue",
        "Mentee": "Mentee",
        "Caregiver": "Caregiver / Family Member",
        "Consumer": "Consumer",
        "Patient": "Patient / Grandparent",
        "Logout": "Logout",
        "Switch Role": "Switch Role",
        "Connected": "Connected",
        "Disconnected": "Disconnected",
        "Connect": "Connect",
        "Disconnect": "Disconnect",

        // Dashboards
        "Good Morning": "Good Morning",
        "Hello": "Hello",
        "Here's your care overview": "Here's your care overview for today.",
        "Time to take care of your health!": "Time to take care of your health!",
        "Take Now": "Take Now",
        "Mark as Taken": "Mark as Taken",
        "All Caught Up!": "All Caught Up!",
        "No medicines scheduled": "You have taken all your scheduled medicines for now.",
        "Today's Medicines": "Today's Medicines",
        "My Stats": "My Stats",
        "Today": "Today",
        "This Week": "This Week",
        "This Month": "This Month",
        "Add Medicine": "Add Medicine",
        "Consumer Medicine Schedule": "Consumer Medicine Schedule",
        "Consumer Adherence": "Consumer Adherence",
        "Alerts & Activity": "Alerts & Activity",

        // Alarm
        "Medicine Alarm": "Medicine Alarm",
        "Time to take your medicine!": "Time to take your medicine!",
        "Dosage": "Dosage",
        "Snooze (5 min)": "Snooze (5 min)",
        "Acknowledge": "Acknowledge",
        "Set Alarm": "Set Alarm",
        "Alarm Set!": "Alarm Set!",
        "Alarm for": "Alarm for",
        "No pending medicines to set alarm for.": "No pending medicines to set alarm for.",
        "Select a medicine": "Select a medicine",

        // Status
        "Taken": "Taken",
        "Pending": "Pending",
        "Missed": "Missed"
    },
    te: {
        // Auth & Role
        "Login": "లాగిన్",
        "Signup": "సైన్ అప్",
        "Username": "వాడుకరి పేరు",
        "Password": "పాస్‌వర్డ్",
        "Create Account": "ఖాతా సృష్టించండి",
        "Who Are You?": "మీరు ఎవరు?",
        "Select your role": "కొనసాగడానికి మీ పాత్రను ఎంచుకోండి",
        "Mentee": "సంరక్షకుడు (మెంటీ)",
        "Caregiver": "కుటుంబ సభ్యుడు",
        "Consumer": "వినియోగదారుడు",
        "Patient": "తాతయ్య",
        "Logout": "లాగ్అవుట్",
        "Switch Role": "పాత్రను మార్చండి",
        "Connected": "కనెక్ట్ చేయబడింది",
        "Disconnected": "డిస్‌కనెక్ట్ చేయబడింది",
        "Connect": "కనెక్ట్",
        "Disconnect": "డిస్‌కనెక్ట్",

        // Dashboards
        "Good Morning": "శుభోదయం",
        "Hello": "నమస్కారం",
        "Here's your care overview": "ఈ రోజు మీ సంరక్షణ వివరాలు ఇక్కడ ఉన్నాయి.",
        "Time to take care of your health!": "మీ ఆరోగ్యాన్ని చూసుకునే సమయం ఆసన్నమైంది!",
        "Take Now": "ఇప్పుడే వేసుకోండి",
        "Mark as Taken": "వేసుకున్నట్లు గుర్తించండి",
        "All Caught Up!": "అన్ని పూర్తయ్యాయి!",
        "No medicines scheduled": "మీరు ఈ సమయానికి వేసుకోవాల్సిన షెడ్యూల్ చేసిన మందులన్నీ వేసుకున్నారు.",
        "Today's Medicines": "నేటి మందులు",
        "My Stats": "నా గణాంకాలు",
        "Today": "ఈ రోజు",
        "This Week": "ఈ వారం",
        "This Month": "ఈ నెల",
        "Add Medicine": "మందును జోడించండి",
        "Consumer Medicine Schedule": "నిర్ణీత మందుల షెడ్యూల్",
        "Consumer Adherence": "మందుల అనుసరణ",
        "Alerts & Activity": "హెచ్చరికలు & కార్యాచరణ",

        // Alarm
        "Medicine Alarm": "మందు గంట",
        "Time to take your medicine!": "మందు వేసుకునే సమయం వచ్చింది!",
        "Dosage": "మోతాదు",
        "Snooze (5 min)": "వాయిదా వేయి (5 నిమి)",
        "Acknowledge": "సరే",
        "Set Alarm": "అలారం సెట్ చేయి",
        "Alarm Set!": "అలారం సెట్ అయింది!",
        "Alarm for": "కోసం అలారం",
        "No pending medicines to set alarm for.": "అలారం సెట్ చేయడానికి పెండింగ్ మందులు లేవు.",
        "Select a medicine": "మందు ఎంచుకోండి",

        // Status
        "Taken": "వేసుకున్నారు",
        "Pending": "వేసుకోవాలి",
        "Missed": "వేసుకోలేదు"
    }
};

export const getTranslation = (lang, key) => {
    if (translations[lang] && translations[lang][key]) {
        return translations[lang][key];
    }
    return key; // Fallback to key itself
};
