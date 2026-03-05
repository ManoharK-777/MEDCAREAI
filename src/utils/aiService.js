import { mockMedicineDatabase } from './medicineDatabase';
import { useAppStore } from '../store/useAppStore';
import Groq from 'groq-sdk';

// Initialize Groq
const apiKey = import.meta.env.VITE_GROQ_API_KEY;
const groq = new Groq({ apiKey, dangerouslyAllowBrowser: true });

// Helper to prevent AI from hanging indefinitely
const withTimeout = (promise, ms = 30000) => {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('AI Request Timeout')), ms))
    ]);
};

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

        const response = await withTimeout(groq.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'llama-3.3-70b-versatile',
            temperature: 0.1
        }));

        const text = response.choices[0]?.message?.content || "";

        try {
            // Attempt to parse the JSON response
            const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const parsedData = JSON.parse(cleanedText);
            return parsedData;
        } catch (e) {
            console.error("Failed to parse AI response as JSON:", text);
            return {
                type: 'text',
                text: lang === 'en'
                    ? 'I understood your question, but I am having trouble formatting the response. Here is what I know: ' + text
                    : 'నేను మీ ప్రశ్నను అర్థం చేసుకున్నాను, కానీ సమాధానాన్ని ఫార్మాట్ చేయడంలో ఇబ్బంది పడుతున్నాను: ' + text
            };
        }
    } catch (error) {
        console.error("Groq API Error:", error);
        return {
            type: 'text',
            text: lang === 'en'
                ? 'API Error occurred: ' + (error.message || JSON.stringify(error))
                : 'API Error occurred: ' + (error.message || JSON.stringify(error))
        };
    }
};

export const calculateRescheduledTime = async (medName, originalTimeStr, frequency) => {
    try {
        const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

        const prompt = `
            The user missed a dose of "${medName}".
            The originally scheduled time was ${originalTimeStr}.
            The medicine is taken ${frequency}.
            The current time is ${currentTime}.

            As an AI medical assistant, suggest the best time to take the missed dose so the user can try taking it again.
            Provide ONLY the rescheduled time in "HH:MM AM/PM" format.
            You must provide a valid time format. Do not output anything else.
        `;

        const response = await withTimeout(groq.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'llama-3.3-70b-versatile',
            temperature: 0.1
        }));

        const suggestedTime = response.choices[0]?.message?.content?.trim() || "";

        // Validate the output format roughly
        if (suggestedTime === 'SKIP' || /^(0?[1-9]|1[0-2]):[0-5][0-9]\s(AM|PM)$/i.test(suggestedTime)) {
            return suggestedTime;
        }

        throw new Error("Invalid time format from AI: " + suggestedTime);
    } catch (error) {
        console.error("AI Reschedule Error:", error);
        // Fallback
        const [time, modifier] = originalTimeStr.split(' ');
        let [hours, minutes] = time.split(':');
        if (hours === '12') hours = '00';
        if (modifier === 'PM') hours = parseInt(hours, 10) + 12;

        const date = new Date();
        date.setHours(parseInt(hours, 10) + 2, parseInt(minutes, 10), 0, 0); // Shift 2 hours
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
};

export const fetchMedicineDetails = async (medicineName) => {
    const userAge = useAppStore.getState().userAge;

    try {
        const prompt = `
            You are a medical database AI. The user is asking for clinical details about the medicine: "${medicineName}".

            Return a structured JSON response EXACTLY in this format.
            DO NOT add markdown formatting like \`\`\`json. Return ONLY the raw JSON object.
            
            {
                "usage": "A brief description of what this medicine is primarily used for.",
                "symptoms": "A brief list of symptoms it typically treats.",
                "mainDrug": "The primary active ingredient or generic name of this drug.",
                "dosageDescription": "A safe dosage guideline considering a patient who is ${userAge} years old."
            }
        `;

        const response = await withTimeout(groq.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'llama-3.3-70b-versatile',
            temperature: 0.1
        }));

        const text = response.choices[0]?.message?.content || "";

        try {
            const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            const parsedData = JSON.parse(cleanedText);

            return {
                name: medicineName,
                usage: parsedData.usage || "Data not available",
                symptoms: parsedData.symptoms || "Data not available",
                mainDrug: parsedData.mainDrug || "Data not available",
                dosageRules: () => parsedData.dosageDescription || "Consult a doctor for dosage."
            };
        } catch (e) {
            console.error("Failed to parse AI details response format:", text);
            throw new Error("Failed to parse response");
        }
    } catch (error) {
        console.error("API Error fetching details:", error);
        return {
            name: medicineName,
            usage: "Failed to connect to AI Database.",
            symptoms: "Failed to connect to AI Database.",
            mainDrug: "Unknown",
            dosageRules: () => "Network error."
        };
    }
};

export const optimizeMedicineSchedule = async (medicinesList) => {
    if (medicinesList.length < 2) return null;

    try {
        const medsJson = JSON.stringify(medicinesList.map(m => ({ id: m.id, name: m.name, frequency: m.frequency, currentTime: m.time })));

        const prompt = `
            You are a medical AI assistant scheduling medicines to avoid interactions and improve adherence.
            Here is a list of medicines the patient needs to take today:
            ${medsJson}

            Please optimize the "time" for each medicine so they are logically spaced out throughout the day (between "08:00 AM" and "08:00 PM").
            If two medicines shouldn't be taken together commonly, space them out.
            Return a JSON array exactly in this format. DO NOT add markdown blocks, just the raw JSON array.
            
            [
              { "id": "original_id", "time": "HH:MM AM/PM" }
            ]
        `;

        const response = await withTimeout(groq.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'llama-3.3-70b-versatile',
            temperature: 0.1
        }));

        const text = response.choices[0]?.message?.content || "";

        const cleanedText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const parsedMeds = JSON.parse(cleanedText);

        return parsedMeds; // Array mapping id to new "time"
    } catch (error) {
        console.error("AI Schedule Optimization error:", error);
        return null;
    }
};
