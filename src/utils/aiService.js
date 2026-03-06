import { useAppStore } from '../store/useAppStore';
import { GoogleGenerativeAI } from "@google/generative-ai";

// ─── CONFIGURATION ─────────────────────────────────────────────────────────

const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";
const OPENROUTER_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || "";

// Initialize Google SDK
const genAI = new GoogleGenerativeAI(GEMINI_KEY);
const geminiModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// OpenRouter Models (Fallbacks)
const OR_MODELS = [
    "google/gemini-flash-1.5-8b",
    "google/gemini-2.0-flash-001",
    "meta-llama/llama-3.1-8b-instruct:free"
];

// ─── UTILS ─────────────────────────────────────────────────────────────────

const withTimeout = (promise, ms = 30000) => {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('AI Request Timeout')), ms))
    ]);
};

// ─── CORE PROVIDERS ────────────────────────────────────────────────────────

const callNativeGemini = async (prompt) => {
    if (!GEMINI_KEY) throw new Error("GEMINI_KEY_MISSING");
    const result = await geminiModel.generateContent(prompt);
    const response = await result.response;
    return response.text();
};

const callOpenRouterSync = async (prompt) => {
    if (!OPENROUTER_KEY) throw new Error("OPENROUTER_KEY_MISSING");

    for (const modelName of OR_MODELS) {
        try {
            const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${OPENROUTER_KEY}`,
                    "Content-Type": "application/json",
                    "HTTP-Referer": window.location.origin,
                    "X-Title": "MediCare App"
                },
                body: JSON.stringify({
                    model: modelName,
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.1
                })
            });

            if (response.ok) {
                const data = await response.json();
                return data.choices[0].message.content;
            }

            if (response.status === 429) continue; // Try next model if rate limited

        } catch (e) {
            console.error(`OR Model ${modelName} failed:`, e);
            continue;
        }
    }
    throw new Error("ALL_OR_MODELS_FAILED");
};

// ─── UNIFIED AI CALLER ─────────────────────────────────────────────────────

const callAI = async (prompt) => {
    // Stage 1: Try Native Google SDK (Best Quality)
    try {
        console.log("Attempting Native Gemini...");
        return await withTimeout(callNativeGemini(prompt));
    } catch (error) {
        console.warn("Native Gemini failed or Blocked. Falling back to OpenRouter...", error.message);

        // Stage 2: Fallback to OpenRouter (Very reliable alternate models)
        try {
            return await withTimeout(callOpenRouterSync(prompt));
        } catch (orError) {
            console.error("OpenRouter fallback also failed.", orError.message);
            throw new Error(orError.message === 'ALL_OR_MODELS_FAILED' ? 'RATE_LIMIT' : 'SERVICE_UNAVAILABLE');
        }
    }
};

// ─── EXPORTED SERVICES ─────────────────────────────────────────────────────

export const analyzeMedicineQuery = async (query) => {
    const userAge = useAppStore.getState().userAge;
    const lang = useAppStore.getState().language;

    try {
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
            const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const jsonStart = cleanedText.indexOf('{');
            const jsonEnd = cleanedText.lastIndexOf('}') + 1;
            return JSON.parse(cleanedText.substring(jsonStart, jsonEnd));
        } catch (e) {
            console.error("JSON Parse Error:", text);
            return {
                type: 'text',
                text: lang === 'en'
                    ? 'I found information but had trouble formatting it: ' + text.substring(0, 200) + '...'
                    : 'సమాచారం దొరికింది కానీ ఫార్మాట్ చేయడంలో ఇబ్బందిగా ఉంది: ' + text.substring(0, 200) + '...'
            };
        }
    } catch (error) {
        const isRateLimit = error.message === 'RATE_LIMIT';
        const msgEn = isRateLimit ? 'AI Service is temporarily busy. Please try again in 30 seconds.' : 'AI Service is offline. Please check your internet or try later.';
        const msgTe = isRateLimit ? 'AI సేవ ప్రస్తుతం రద్దీగా ఉంది. దయచేసి 30 సెకన్ల తర్వాత ప్రయత్నించండి.' : 'AI సేవ ఆఫ్‌లైన్‌లో ఉంది. దయచేసి ఇంటర్నెట్ తనిఖీ చేయండి లేదా తర్వాత ప్రయత్నించండి.';
        return { type: 'text', text: lang === 'en' ? msgEn : msgTe };
    }
};

import { mockMedicineDatabase } from './medicineDatabase';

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
        return { name: medicineName, usage: "Database currently unavailable.", symptoms: "Database currently unavailable.", mainDrug: "Unknown", dosageRules: () => "N/A" };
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
