import { Request, Response } from 'express';
import https from 'https';

interface ChatMessage {
  sender: string;
  text: string;
}

interface TriageRule {
  keywords: string[];
  reply: string;
  recommendedService?: { name: string; screen: 'PatientDashboard' | 'VideoConsult' | 'HealthRecords' | 'Subscription' };
  urgency?: 'emergency' | 'consult' | 'routine';
}

const TRIAGE_RULES: TriageRule[] = [
  {
    keywords: ['chest pain', 'heart attack', 'stroke', 'paralysis sudden', 'unconscious', 'fainted', 'seizure', 'fits', 'not breathing', 'cannot breathe', 'severe bleeding', 'heavy bleeding', 'poison', 'overdose'],
    urgency: 'emergency',
    reply:
      '🚨 This may be a life-threatening medical emergency. NurseGo is a home healthcare platform, NOT an ambulance or emergency service.\n\nPlease call 108 / 112 immediately or go to the nearest hospital Emergency Room right away.',
  },
  {
    keywords: ['cut', 'wound', 'burn', 'bandage', 'dressing', 'ulcer', 'bedsore', 'pus', 'infection on skin'],
    urgency: 'routine',
    reply:
      'For cuts, burns, bedsores, or surgical wounds:\n• Keep the area clean and dry; avoid applying unprescribed creams.\n• Watch for spreading redness, warmth, swelling, or fever.\n\nYou can book our Wound Dressing service for sterile cleaning and dressing at home.',
    recommendedService: { name: 'Wound Dressing', screen: 'PatientDashboard' },
  },
  {
    keywords: ['stitch', 'stitches', 'suture', 'staple'],
    urgency: 'routine',
    reply:
      'Suture or staple removal should only be done once your surgeon confirms the incision has healed (usually 7–14 days post-surgery). Our certified nurses perform sterile suture removal and wound inspection safely at home.',
    recommendedService: { name: 'Wound Dressing', screen: 'PatientDashboard' },
  },
  {
    keywords: ['post op', 'post-op', 'post operative', 'surgery', 'operation', 'discharged', 'drain care'],
    urgency: 'consult',
    reply:
      'Post-operative recovery at home requires monitoring vitals, keeping the surgical site sterile, and following your discharge medications.\n• Tell me what surgery was done and how many days ago so I can guide you better.\n• You can also request a Telehealth Nurse Consult to upload your discharge summary.',
    recommendedService: { name: 'Telehealth Consult', screen: 'VideoConsult' },
  },
  {
    keywords: ['physio', 'physiotherapy', 'back pain', 'neck pain', 'knee pain', 'joint pain', 'shoulder pain', 'stiffness', 'sciatica', 'rehab', 'rehabilitation', 'frozen shoulder'],
    urgency: 'routine',
    reply:
      'For joint, back, neck pain, or post-injury stiffness:\n• Avoid heavy lifting and sudden twisting.\n• Gentle heat or ice packs (20 mins) can ease acute discomfort depending on whether it is muscle stiffness or fresh swelling.\n\nA home Physiotherapy Session can give you guided mobility & pain-relief exercises.',
    recommendedService: { name: 'Physiotherapy Session', screen: 'PatientDashboard' },
  },
  {
    keywords: ['fracture', 'broken bone', 'x-ray', 'xray', 'radiology', 'sprain', 'twisted ankle'],
    urgency: 'consult',
    reply:
      'If you suspect a fracture or severe sprain:\n• Immobilize the limb, elevate it, and apply a cold pack wrapped in cloth.\n• Do not try to forcefully straighten or massage the joint.\n\nYou can request a Telehealth Consult with our nurse to review your doctor’s advice or arrange home care.',
    recommendedService: { name: 'Telehealth Consult', screen: 'VideoConsult' },
  },
  {
    keywords: ['catheter', 'urine tube', 'foley', 'ryle', 'feeding tube', 'ng tube'],
    urgency: 'routine',
    reply:
      'Catheter and feeding tube care tips:\n• Always keep a urinary drainage bag below bladder level to prevent backflow.\n• Check for blockages, leaking, pain, or cloudy/bloody output.\n\nNote: Tube insertion/replacement requires a doctor’s order. You can book our Catheterization service with a valid prescription.',
    recommendedService: { name: 'Catheterization', screen: 'PatientDashboard' },
  },
  {
    keywords: ['iv ', 'iv drip', 'intravenous', 'drip', 'saline', 'cannula', 'dehydration', 'electrolyte', 'vomiting', 'diarrhea', 'loose motion'],
    urgency: 'consult',
    reply:
      'For vomiting, loose motions, or weakness:\n• Start small, frequent sips of ORS (oral rehydration solution) to prevent dehydration.\n• If a doctor has already prescribed IV fluids or IV antibiotics, you can book an IV Injection / Drip nurse at home (valid prescription required).',
    recommendedService: { name: 'IV Injection', screen: 'PatientDashboard' },
  },
  {
    keywords: ['im injection', 'injection', 'vaccine', 'shot', 'vitamin b12', 'neurobion', 'tt injection'],
    urgency: 'routine',
    reply:
      'For doctor-prescribed intramuscular (IM) injections:\n• Please keep the valid doctor prescription and sealed medicine ready before the nurse arrives.\n• After an IM injection, mild soreness is normal—do not rub vigorously.',
    recommendedService: { name: 'IM Injection', screen: 'PatientDashboard' },
  },
  {
    keywords: ['fever', 'temperature', 'chills', 'viral', 'malaria', 'dengue', 'typhoid', 'body ache', 'flu'],
    urgency: 'consult',
    reply:
      'For fever or body ache:\n• Stay hydrated, rest, and track your temperature every 4–6 hours.\n• If fever exceeds 102°F (38.9°C), lasts more than 3 days, or comes with rash/severe weakness, consult a doctor or book a home Blood Sample Collection for CBC/dengue/typhoid panels.',
    recommendedService: { name: 'Blood Sample Collection', screen: 'PatientDashboard' },
  },
  {
    keywords: ['cough', 'cold', 'asthma', 'wheezing', 'nebuliz', 'sore throat', 'phlegm', 'sinus'],
    urgency: 'consult',
    reply:
      'For cough, congestion, or mild wheezing:\n• Steam inhalation, warm fluids, and prescribed nebulization can help clear airways.\n• Monitor oxygen saturation (SpO2) if available; seek urgent care if SpO2 drops below 94% or breathing becomes laboured.',
    recommendedService: { name: 'Telehealth Consult', screen: 'VideoConsult' },
  },
  {
    keywords: ['bp', 'blood pressure', 'hypertension', 'dizzy', 'dizziness', 'headache', 'migraine'],
    urgency: 'consult',
    reply:
      'For blood pressure concerns, headaches, or dizziness:\n• Sit or lie down calmly for 5–10 minutes and check your BP reading.\n• Avoid sudden standing and stay hydrated.\n• If BP is ≥180/120 with chest pain, blurred vision, or numbness, go to an emergency room immediately. Otherwise, share your BP reading or upload your chart in Telehealth.',
    recommendedService: { name: 'Telehealth Consult', screen: 'VideoConsult' },
  },
  {
    keywords: ['sugar', 'diabetes', 'glucose', 'insulin', 'hba1c'],
    urgency: 'consult',
    reply:
      'For blood sugar management:\n• Check fasting and post-meal glucose if you feel shaky, sweaty, or unusually fatigued.\n• Keep glucose tablets/juice handy in case blood sugar drops below 70 mg/dL.\n\nYou can also book an HbA1c / blood test at home or review your readings with a nurse.',
    recommendedService: { name: 'Blood Sample Collection', screen: 'PatientDashboard' },
  },
  {
    keywords: ['blood test', 'lab', 'sample', 'cbc', 'thyroid', 'lipid', 'urine test', 'ecg'],
    urgency: 'routine',
    reply:
      'You can schedule a certified technician for Blood Sample Collection or an ECG Test at Home directly from the home screen—digital reports appear in your Health Records once processed.',
    recommendedService: { name: 'Blood Sample Collection', screen: 'PatientDashboard' },
  },
  {
    keywords: ['elder', 'elderly', 'grandmother', 'grandfather', 'parents', 'senior', 'caretaker', 'attendant', 'bedridden'],
    urgency: 'routine',
    reply:
      'Our Elderly Care (12h) service provides dedicated support at home including vitals checks, timely medication reminders, hygiene, feeding assistance, and mobility help.',
    recommendedService: { name: 'Elderly Care (12h)', screen: 'PatientDashboard' },
  },
  {
    keywords: ['video', 'telehealth', 'doctor', 'consult', 'call', 'prescription', 'report'],
    urgency: 'consult',
    reply:
      'In our Telehealth section, you can upload your medical report or prescription, choose a preferred date & time slot, and submit a request. Once a verified nurse accepts it, you can join a live video call and receive written clinical guidance.',
    recommendedService: { name: 'Telehealth Consult', screen: 'VideoConsult' },
  },
  {
    keywords: ['care+', 'care plus', 'subscription', 'membership', 'discount', 'price', 'cost', 'refund', 'cancel'],
    urgency: 'routine',
    reply:
      'NurseGo Care+ (₹499/month) gives priority nurse matching, 10% flat discount on home procedures, and telehealth access. Prices for every service (including travel & 18% GST) are shown clearly at Checkout before you pay.',
    recommendedService: { name: 'NurseGo Care+', screen: 'Subscription' },
  },
];

async function callGeminiIfConfigured(message: string, history: ChatMessage[]): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const systemPrompt =
    'You are NurseGo AI, a careful, helpful clinical triage and home-healthcare assistant for NurseGo Healthcare Company in India (Chandigarh/Mohali/Kharar Tricity). ' +
    'Give clear, practical, empathetic guidance tailored to the user’s exact message. Never diagnose definitively; always warn for emergency red flags (call 108/112 or visit ER). ' +
    'When relevant, recommend matching NurseGo services (IM Injection, IV Injection, Wound Dressing, Catheterization, Blood Sample Collection, ECG Test at Home, Elderly Care (12h), Physiotherapy Session, or Telehealth Consult). Keep responses concise (3–6 short lines).';

  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.sender === 'USER' || m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  const body = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig: { temperature: 0.4, maxOutputTokens: 320 },
  });

  return new Promise((resolve) => {
    const req = https.request(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
            resolve(text || null);
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.setTimeout(8000, () => {
      req.destroy();
      resolve(null);
    });
    req.write(body);
    req.end();
  });
}

export const chatWithAI = async (req: Request, res: Response): Promise<void> => {
  try {
    const { message, history = [] } = req.body as { message?: string; history?: ChatMessage[] };
    const clean = (message || '').trim();

    if (!clean) {
      res.status(400).json({ success: false, message: 'Message is required' });
      return;
    }

    const q = clean.toLowerCase();

    // Try live Gemini API first if key is present in environment
    const llmReply = await callGeminiIfConfigured(clean, history);
    if (llmReply) {
      const matchedRule = TRIAGE_RULES.find((r) => r.keywords.some((k) => q.includes(k)));
      res.json({
        success: true,
        reply: llmReply,
        recommendedService: matchedRule?.recommendedService || null,
        urgency: matchedRule?.urgency || 'routine',
      });
      return;
    }

    // Conversational greetings & polite exchanges
    if (/^(hi+|hlo+|hello+|hey+|namaste|good\s*(morning|afternoon|evening)|hii+)\b/.test(q) && q.length < 30) {
      res.json({
        success: true,
        reply:
          'Hello! I am NurseGo AI. Tell me what symptoms you or your family member are having (for example: fever, wound dressing, injection, back pain, high BP, or post-surgery care), and I will guide you on next steps or the right service.',
        recommendedService: null,
        urgency: 'routine',
      });
      return;
    }

    if (/^(thanks|thank you|thx|ok|okay|got it|bye|goodbye)\b/.test(q) && q.length < 30) {
      res.json({
        success: true,
        reply: 'You’re welcome! Take care, and let me know anytime if you have more symptoms, medication questions, or need help booking a nurse.',
        recommendedService: null,
        urgency: 'routine',
      });
      return;
    }

    // Match specific clinical & platform intents
    const matched = TRIAGE_RULES.find((rule) => rule.keywords.some((kw) => q.includes(kw)));
    if (matched) {
      res.json({
        success: true,
        reply: matched.reply,
        recommendedService: matched.recommendedService || null,
        urgency: matched.urgency || 'routine',
      });
      return;
    }

    // Contextual fallback asking clarifying questions instead of repeating a canned IV recommendation
    res.json({
      success: true,
      reply:
        `I see you asked about "${clean}". To give you accurate guidance, could you share:\n` +
        '1. Main symptom(s) and how long they have lasted?\n' +
        '2. Any fever, pain level (1–10), or existing conditions/medications?\n\n' +
        'If you want a verified nurse to review your reports or symptoms directly, you can also submit a Telehealth Consult request.',
      recommendedService: { name: 'Telehealth Consult', screen: 'VideoConsult' },
      urgency: 'consult',
    });
  } catch (error) {
    console.error('AI Chat Error:', error);
    res.status(500).json({ success: false, message: 'Failed to process AI request' });
  }
};
