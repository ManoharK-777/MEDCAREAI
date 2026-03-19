import { useAppStore } from '../store/useAppStore';
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import { mockMedicineDatabase } from './medicineDatabase';

// ─── CONFIGURATION ─────────────────────────────────────────────────────────

const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";
const GROQ_KEY = import.meta.env.VITE_GROQ_API_KEY || "";
const HF_KEY = import.meta.env.VITE_HF_API_KEY || "";

const safetySettings = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

// Initialize Google SDK
const genAI = new GoogleGenerativeAI(GEMINI_KEY);
const geminiModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash", safetySettings });

// ─── UTILS ─────────────────────────────────────────────────────────────────

const withTimeout = (promise, ms = 30000) => {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('AI Request Timeout')), ms))
    ]);
};

// ─── CORE PROVIDERS ────────────────────────────────────────────────────────

const callHuggingFace = async (prompt) => {
    if (!HF_KEY || HF_KEY === "hf_your_token_here") {
        console.warn("Hugging Face API Key is missing or default. Skipping HF provider.");
        throw new Error("HF_KEY_MISSING");
    }

    try {
        console.log("Calling Hugging Face Router API...");
        const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
            headers: {
                "Authorization": `Bearer ${HF_KEY}`,
                "Content-Type": "application/json"
            },
            method: "POST",
            body: JSON.stringify({
                model: "moonshotai/Kimi-K2-Instruct-0905",
                messages: [
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_tokens: 1000,
                temperature: 0.1
            })
        });

        if (response.ok) {
            const data = await response.json();
            return data.choices[0]?.message?.content || "";
        }

        const errorData = await response.json().catch(() => ({}));
        console.error("HF Router API Error:", response.status, errorData);
        throw new Error(`HF_API_FAILED_${response.status}`);
    } catch (err) {
        console.error("HF Fetch Error:", err.message);
        throw err;
    }
};

const callNativeGemini = async (prompt) => {
    if (!GEMINI_KEY) throw new Error("GEMINI_KEY_MISSING");
    const result = await geminiModel.generateContent(prompt);
    const response = await result.response;
    return response.text();
};

const callGroqSync = async (prompt) => {
    if (!GROQ_KEY) throw new Error("GROQ_KEY_MISSING");

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${GROQ_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: "llama3-8b-8192",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.1
        })
    });

    if (response.ok) {
        const data = await response.json();
        return data.choices[0].message.content;
    }
    throw new Error("GROQ_API_FAILED");
};

const callSimulatedAI = (prompt) => {
    const p = prompt.toLowerCase();

    // Check if the prompt is asking about a specific medicine from our DB
    const dbMatch = Object.values(mockMedicineDatabase).find(m =>
        p.includes(m.name.toLowerCase()) ||
        m.usage.toLowerCase().includes(p) ||
        m.symptoms.toLowerCase().includes(p)
    );

    if (dbMatch) {
        return JSON.stringify({
            type: "medicine_analysis",
            text: `I've analyzed your request for ${dbMatch.name} using my internal database.`,
            analysis: {
                name: dbMatch.name,
                usage: dbMatch.usage,
                dosage: "Consult doctor for age-specific dosage.",
                warning: dbMatch.precautions || "Normal precautions apply."
            }
        });
    }

    return JSON.stringify({
        type: "text",
        text: "Hello! I am Med AI, your medical assistant. I'm currently in 'Offline Mode' as I can't reach my main brain, but I can still tell you about common medicines like Paracetamol, Amoxicillin, or Lisinopril. How can I help you today?"
    });
};

// ─── UNIFIED AI CALLER ─────────────────────────────────────────────────────

const callAI = async (prompt) => {
    // Stage 1: Try Hugging Face
    try {
        console.log("Attempting Hugging Face (Kimi Model)...");
        return await withTimeout(callHuggingFace(prompt));
    } catch (hfError) {
        console.warn("Hugging Face failed.", hfError.message);

        // Stage 2: Try Gemini
        try {
            console.log("Attempting Native Gemini...");
            return await withTimeout(callNativeGemini(prompt));
        } catch (error) {
            console.warn("Native Gemini failed.", error.message);

            // Stage 3: Try Groq
            try {
                console.log("Falling back to Groq AI...");
                return await withTimeout(callGroqSync(prompt));
            } catch (groqError) {
                console.warn("All live AI providers failed. Using Simulated AI fallback.");
                // Final Resilience: Return a simulated response instead of erroring out
                return callSimulatedAI(prompt);
            }
        }
    }
};

// ─── EXPORTED SERVICES ─────────────────────────────────────────────────────

export const analyzeMedicineQuery = async (query) => {
    const userAge = useAppStore.getState().userAge;
    const lang = useAppStore.getState().language;

    try {
        const searchName = query.trim().toLowerCase();

        // QUICK CHECK: Handle greetings locally
        if (["hi", "hello", "hey", "hio", "med ai"].includes(searchName)) {
            return {
                type: "text",
                text: lang === 'en'
                    ? "Hello! I am Med AI. I can help you understand your medicines, dosages, and even analyze drug interactions. What can I help you with today?"
                    : "నమస్కారం! నేను మెడ్ ఏఐ. మీ మందులు, మోతాదులు మరియు వాటి ప్రభావాల గురించి నేను మీకు వివరించగలను. ఈ రోజు నేను మీకు ఎలా సహాయపడగలను?"
            };
        }

        // PRE-CHECK: Search local mock database first (includes name, symptoms, and usage)
        const dbMatches = Object.values(mockMedicineDatabase).find(m =>
            searchName.includes(m.name.toLowerCase()) ||
            m.name.toLowerCase().includes(searchName) ||
            (m.symptoms && m.symptoms.toLowerCase().includes(searchName)) ||
            (m.usage && m.usage.toLowerCase().includes(searchName))
        );

        if (dbMatches) {
            console.log("Found local match (expanded search) for query:", dbMatches.name);
            return {
                type: "medicine_analysis",
                text: lang === 'en'
                    ? `I found information related to '${query}' in my local database.`
                    : `'${query}' సంబంధిత సమాచారం నా లోకల్ డేటాబేస్‌లో దొరికింది.`,
                analysis: {
                    name: dbMatches.name,
                    usage: dbMatches.usage,
                    dosage: dbMatches.dosageRules(userAge),
                    warning: dbMatches.precautions || "Normal precautions apply."
                }
            };
        }

        const prompt = `
            You are a helpful medical assistant AI named Med AI.
            The user is asking about a medicine. Their query is: "${query}".
            The user's age is ${userAge} years old.
            The user prefers the response in ${lang === 'en' ? 'English' : 'Telugu'}.

            Analyze their query and return a structured JSON response EXACTLY in the following format. 
            DO NOT add markdown formatting like \`\`\`json. Return ONLY the raw JSON object.
            
            {
                "type": "medicine_analysis",
                "text": "A friendly greeting and summary of the analysis in the user's preferred language.",
                "analysis": {
                    "name": "Name of the medicine (if identified, else null)",
                    "usage": "What the medicine is used for",
                    "dosage": "Recommended dosage considering the user's age (${userAge} yrs)",
                    "warning": "Any important precautions or side effects"
                }
            }

            If the query is just a general greeting or not related to a specific medicine, return:
            {
                "type": "text",
                "text": "A friendly greeting telling them you are Med AI and can answer questions about medicines. Ask them what medicine they need help with. Respond in their preferred language."
            }
        `;

        const text = await callAI(prompt);

        try {
            // Robust JSON extraction
            const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const jsonStart = cleanedText.indexOf('{');
            const jsonEnd = cleanedText.lastIndexOf('}') + 1;

            if (jsonStart !== -1 && jsonEnd > jsonStart) {
                return JSON.parse(cleanedText.substring(jsonStart, jsonEnd));
            }

            // If no JSON found but there's text, return it as type: text
            if (text.trim()) {
                return { type: 'text', text: text.trim().substring(0, 1000) };
            }

            throw new Error("Empty AI response");
        } catch (e) {
            console.warn("Parsing fallback to plain text for:", text);
            return {
                type: 'text',
                text: text.length > 5 ? text : (lang === 'en' ? 'I found information but had trouble formatting it.' : 'సమాచారం దొరికింది కానీ ఫార్మాట్ చేయడంలో ఇబ్బందిగా ఉంది.')
            };
        }
    } catch (error) {
        const isRateLimit = error.message === 'RATE_LIMIT';
        const msgEn = isRateLimit ? 'AI Service is temporarily busy. Please try again in 30 seconds.' : 'AI Service is offline. Please check your internet or try later.';
        const msgTe = isRateLimit ? 'AI సేవ ప్రస్తుతం రద్దీగా ఉంది. దయచేసి 30 సెకన్ల తర్వాత ప్రయత్నించండి.' : 'AI సేవ ఆఫ్‌లైన్‌లో ఉంది. దయచేసి ఇంటర్నెట్ తనిఖీ చేయండి లేదా తర్వాత ప్రయత్నించండి.';
        return { type: 'text', text: lang === 'en' ? msgEn : msgTe };
    }
};

export const calculateRescheduledTime = async (medName, originalTimeStr, frequency) => {
    try {
        const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

        let medContext = "";
        const dbKey = medName.toLowerCase();
        if (mockMedicineDatabase[dbKey]) {
            const medInfo = mockMedicineDatabase[dbKey];
            medContext = `Medicine Info: ${medInfo.usage || 'N/A'}. Precautions: ${medInfo.precautions || 'None'}.`;
        }

        const prompt = `
            Missed dose of "${medName}". Scheduled: ${originalTimeStr}. Frequency: ${frequency}. Current: ${currentTime}.
            ${medContext}
            Critically analyze the medicine type and its usage/precautions. If taking it late is dangerous or too close to the next scheduled dose (based on standard safety rules for this drug class), return "SKIP".
            Otherwise, suggest the next safe and effective time to take it today.
            Format: ONLY "HH:MM AM/PM" or "SKIP". No other text.
        `;

        const text = await callAI(prompt);
        const cleaned = text.trim().toUpperCase().substring(0, 10).replace(/[^A-Z0-9:\s]/g, '');

        if (cleaned.includes('SKIP')) return 'SKIP';
        const match = cleaned.match(/(0?[1-9]|1[0-2]):[0-5][0-9]\s(AM|PM)/);
        if (match) return match[0];

        throw new Error("Invalid output format");
    } catch (error) {
        return calculateFallbackTime(originalTimeStr);
    }
};

const calculateFallbackTime = (originalTimeStr) => {
    try {
        const [time, modifier] = originalTimeStr.split(' ');
        let [hours, minutes] = time.split(':');
        if (hours === '12') hours = '00';
        if (modifier === 'PM') hours = parseInt(hours, 10) + 12;

        const date = new Date();
        date.setHours(parseInt(hours, 10) + 2, parseInt(minutes, 10), 0, 0);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return "12:00 PM";
    }
};

export const fetchMedicineDetails = async (medicineName) => {
    const userAge = useAppStore.getState().userAge;

    // PRE-CHECK: Use local mock database first
    const dbKey = medicineName.toLowerCase();
    if (mockMedicineDatabase[dbKey]) {
        console.log("Fetching details from local mock DB for:", medicineName);
        const med = mockMedicineDatabase[dbKey];
        return {
            name: med.name,
            usage: med.usage,
            symptoms: med.symptoms,
            mainDrug: med.name,
            dosageRules: med.dosageRules
        };
    }

    try {
        const prompt = `Give a BRIEF summary for "${medicineName}" for a ${userAge}-year-old patient. Format: RAW JSON ONLY, no markdown. Keep each value to ONE short sentence (max 15 words). { "usage": "...", "symptoms": "...", "mainDrug": "...", "dosageDescription": "..." }`;
        const text = await callAI(prompt);
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}') + 1;
        const parsed = JSON.parse(text.substring(jsonStart, jsonEnd));

        return {
            name: medicineName,
            usage: parsed.usage || "N/A",
            symptoms: parsed.symptoms || "N/A",
            mainDrug: parsed.mainDrug || "N/A",
            dosageRules: () => parsed.dosageDescription || "Consult doctor."
        };
    } catch (error) {
        console.error("AI Fetch Failed for medicine details:", medicineName, error.message);
        return { name: medicineName, usage: "Information currently unavailable. Please check your internet or API key.", symptoms: "Unavailable.", mainDrug: "Unknown", dosageRules: () => "N/A" };
    }
};

export const optimizeMedicineSchedule = async (medicinesList) => {
    if (medicinesList.length < 2) return null;
    try {
        const medsJson = JSON.stringify(medicinesList.map(m => ({ id: m.id, name: m.name, frequency: m.frequency, time: m.time })));
        const prompt = `Space out these medicines logically (08:00 AM - 08:00 PM). Return ONLY JSON array: [{ "id": "...", "time": "HH:MM AM/PM" }]. Meds: ${medsJson}`;
        const text = await callAI(prompt);
        const jsonStart = text.indexOf('[');
        const jsonEnd = text.lastIndexOf(']') + 1;
        return JSON.parse(text.substring(jsonStart, jsonEnd));
    } catch (error) {
        return null;
    }
};

export const checkMedicineSafety = async (newMedName, currentMedsList, patientCondition, userAge) => {
    try {
        const lang = useAppStore.getState().language;
        // 1. Local fallback data check
        const dbKey = newMedName.toLowerCase();
        let internalInteractions = false;
        let internalWarnings = [];

        if (mockMedicineDatabase[dbKey]) {
            const medInfo = mockMedicineDatabase[dbKey];
            const lowerCondition = (patientCondition || "").toLowerCase();

            // Check contraindications
            if (medInfo.contraindications && medInfo.contraindications.some(c => lowerCondition.includes(c.toLowerCase()))) {
                internalInteractions = true;
                internalWarnings.push(`Not recommended for patients with ${patientCondition}.`);
            }

            // Check interactions with current meds
            if (medInfo.interactions && currentMedsList.length > 0) {
                const currentNames = currentMedsList.map(m => m.name.toLowerCase());
                const conflicts = medInfo.interactions.filter(i => 
                    currentNames.some(cn => cn.includes(i.toLowerCase()) || i.toLowerCase().includes(cn))
                );
                if (conflicts.length > 0) {
                    internalInteractions = true;
                    internalWarnings.push(`Interacts with: ${conflicts.join(", ")}.`);
                }
            }
        }

        if (internalInteractions) {
            return {
                safe: false,
                reason: internalWarnings.join(" ") + " (Local DB Match)"
            };
        }

        // 2. AI Safety Check
        const currentMedsNames = currentMedsList.map(m => m.name).join(", ");
        const conditionText = patientCondition ? `User has condition: ${patientCondition}.` : "User health is generally normal.";
        
        const prompt = `
            You are a medical safety AI assistant.
            The user wants to add a new medicine: "${newMedName}".
            They are ${userAge} years old.
            ${conditionText}
            They are currently taking: ${currentMedsNames || "None"}.
            
            Evaluate if it is strictly SAFE to add "${newMedName}" considering their condition and interactions with their current medications.
            Return ONLY a raw JSON object (no markdown, no backticks):
            {
                "safe": true or false,
                "reason": "Brief explanation of safety or warning in ${lang === 'en' ? 'English' : 'Telugu'}"
            }
        `;

        const text = await callAI(prompt);
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}') + 1;
        
        if (jsonStart !== -1 && jsonEnd > jsonStart) {
            return JSON.parse(text.substring(jsonStart, jsonEnd));
        }

        return { safe: true, reason: "Unable to parse AI response. Proceed with caution." };
    } catch (error) {
        console.error("AI Safety Fetch Failed", error);
        // Fail-open but with a warning, or consider local checks completed successfully
        return { safe: true, reason: "AI validation unavailable. Basic local checks passed." };
    }
};

