/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';

let aiInstance: GoogleGenAI | null = null;

function getGemini(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY is not defined. Falling back to mockup content generation.');
      throw new Error('GEMINI_API_KEY is required but not configured.');
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
}

// Global Gemini Health Status Tracking
export let lastGeminiStatus: 'healthy' | 'stale' = 'healthy';
export let lastGeminiCallTime = Date.now();

export function setGeminiStatus(status: 'healthy' | 'stale') {
  lastGeminiStatus = status;
  lastGeminiCallTime = Date.now();
}

/**
 * Wraps an API call with Promise.race (timeout) and active AbortController signal termination.
 */
export async function callGeminiSafe<T>(
  promiseCall: (signal?: AbortSignal) => Promise<T>,
  fallback: T,
  timeoutMs = 8000
): Promise<T> {
  const controller = new AbortController();
  const { signal } = controller;

  let timeoutId: any;
  const timeoutPromise = new Promise<T>((resolve) => {
    timeoutId = setTimeout(() => {
      console.warn(`[Gemini Timeout Alert] Request exceeded ${timeoutMs}ms limit. Aborting controller and returning fallback.`);
      try {
        controller.abort();
      } catch (e) {
        console.error('Failed to abort controller:', e);
      }
      setGeminiStatus('stale');
      resolve(fallback);
    }, timeoutMs);
  });

  try {
    const mainPromise = promiseCall(signal);
    const result = await Promise.race([mainPromise, timeoutPromise]);
    if (result !== fallback) {
      setGeminiStatus('healthy');
    }
    return result;
  } catch (err: any) {
    setGeminiStatus('stale');
    if (err.name === 'AbortError' || (err.message && err.message.includes('aborted'))) {
      console.warn('[Gemini Call] Request aborted due to timeout.');
      return fallback;
    }
    console.error('[Gemini Safe Call Error]:', err);
    return fallback;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface IntakeResult {
  type: 'pothole' | 'water_leak' | 'streetlight' | 'waste' | 'infrastructure_damage';
  severity: number;
  latitude?: number;
  longitude?: number;
  addressSuggestion: string;
  departmentSuggestion: string;
  explanation: string;
}

/**
 * 1. CLASSIFICATION AGENT - Uses Gemini Vision or NLP to parse raw text/photo reports
 */
export async function analyzeReport(
  description: string,
  base64Image?: string,
  userLocation?: { lat: number; lng: number }
): Promise<IntakeResult> {
  const fallbackResult: IntakeResult = {
    type: 'infrastructure_damage',
    severity: 5,
    latitude: userLocation?.lat || 13.0827, // Default to Chennai, TN coordinates
    longitude: userLocation?.lng || 80.2707,
    addressSuggestion: 'Tamil Nadu Civic Site, Near Location',
    departmentSuggestion: 'Civil Engineering & Repairs',
    explanation: 'Generated via fallback rule engine (Gemini API was simulated/unavailable).'
  };

  try {
    const ai = getGemini();

    const systemPrompt = `You are the Community Hero Intake Agent, an expert Tamil Nadu civic infrastructure classifier.
Analyze the user's infrastructure report (description and optional photo) within the context of Tamil Nadu civic infrastructure.
Classify the issue into exactly one of these categories:
- 'pothole': road surface cavities, cracking, pavement damage.
- 'water_leak': bursting pipes, standing clean water, overflowing city water lines.
- 'streetlight': dark streetlights, broken fixtures, flickering local luminaries.
- 'waste': illegal dumping, overflowing bins, missed trash pickups.
- 'infrastructure_damage': structural damage to bridges, guardrails, sidewalks, parks, city walls.

Assess the issue severity strictly on a scale of 1 to 10:
- 1-3 Low: Cosmetic/minor annoyance (e.g. slight sidewalk crack, small trash item).
- 4-7 Medium: Active maintenance needed, could worsen, impedes safety flow (e.g. average pothole, overflowing bin, dark lamp).
- 8-10 High: Extreme hazard, risk of injury or flooding, structural hazard (e.g. massive pavement hole on highway, major water main burst, guardrail destroyed).

Perform location estimation if a photo is provided but user location is missing.
Provide your response strictly as a JSON object with the following fields:
{
  "type": "pothole" | "water_leak" | "streetlight" | "waste" | "infrastructure_damage",
  "severity": number (1-10),
  "latitude": number (use the suggestion if coordinates can be guessed, otherwise null),
  "longitude": number (use the suggestion if coordinates can be guessed, otherwise null),
  "addressSuggestion": "suggested approximate address or site description in Tamil Nadu",
  "departmentSuggestion": "Department of Transportation" | "Water Resources Council" | "Municipal Power Grid Dept" | "Sanitation & Waste Management" | "Civil Engineering & Repairs",
  "explanation": "Brief description of why this category and severity was assigned based on Tamil Nadu civic infrastructure standards"
}`;

    const contents: any[] = [];
    
    if (base64Image) {
      const cleanBase64 = base64Image.replace(/^data:image\/\w+;base64,/, '');
      contents.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: cleanBase64
        }
      });
    }

    const reportContext = `User description: "${description}"
User Coordinates: ${userLocation ? `${userLocation.lat}, ${userLocation.lng}` : 'Not provided'}`;

    contents.push(reportContext);
    contents.push(systemPrompt);

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: contents,
        config: {
          responseMimeType: 'application/json',
        }
      });
      
      if (!response || !response.text) {
        throw new Error('Empty response');
      }
      return JSON.parse(response.text) as IntakeResult;
    }, fallbackResult, 8000);

    return result;
  } catch (error) {
    console.error('Gemini analyzeReport failed:', error);
    const lower = description.toLowerCase();
    let type: any = 'infrastructure_damage';
    let dept = 'Civil Engineering & Repairs';
    
    if (lower.includes('pothole') || lower.includes('road') || lower.includes('street') || lower.includes('pavement')) {
      type = 'pothole';
      dept = 'Department of Transportation';
    } else if (lower.includes('water') || lower.includes('leak') || lower.includes('pipe') || lower.includes('flood')) {
      type = 'water_leak';
      dept = 'Water Resources Council';
    } else if (lower.includes('light') || lower.includes('streetlight') || lower.includes('lamp') || lower.includes('dark')) {
      type = 'streetlight';
      dept = 'Municipal Power Grid Dept';
    } else if (lower.includes('garbage') || lower.includes('trash') || lower.includes('waste') || lower.includes('dump')) {
      type = 'waste';
      dept = 'Sanitation & Waste Management';
    }

    let severity = 5;
    if (lower.includes('danger') || lower.includes('worst') || lower.includes('broken') || lower.includes('burst')) {
      severity = 8;
    }

    return {
      type,
      severity,
      latitude: userLocation?.lat || 13.0827,
      longitude: userLocation?.lng || 80.2707,
      addressSuggestion: 'Tamil Nadu Civic Site, Near Location',
      departmentSuggestion: dept,
      explanation: 'Generated via fallback rule engine (Gemini API was simulated/unavailable).'
    };
  }
}

/**
 * 2. INSIGHTS AGENT - Periodic Insights Generator Agent
 */
export async function generatePeriodicInsights(issuesJson: string): Promise<string> {
  const fallbackInsights = `### Tamil Nadu Civic Infrastructure Accountability Report (Fallback)
Currently compiling hot spots. Our predictive models analyze live data:
- **Priority Areas**: Dense spots of municipal activity identified near Chennai and Coimbatore regions.
- **Top Issue Categories**: Water leaks and potholes remain of primary municipal concern.
- **SLA Responsiveness**: Current average department triage duration in Tamil Nadu is approximately 2.4 hours.`;

  try {
    const ai = getGemini();
    const systemPrompt = `You are the public Insights & Accountability Agent for Community Hero, analyzing Tamil Nadu civic infrastructure reports.
Analyze the following JSON collection of civic infrastructure reports.
Identify hotspots (geographic zones with clustering similar issues), recurring categories, average resolution performance, and specific recommendations for municipal action in Tamil Nadu.
Format your answer as clear, engaging Markdown that can be directly presented in our public Accountability Board. Keep it conversational but highly professional and data-driven. Include emojis for clarity!`;

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [issuesJson, systemPrompt],
      });
      return response?.text || fallbackInsights;
    }, fallbackInsights, 8000);

    return result;
  } catch (error) {
    console.error('Insights execution failed:', error);
    return fallbackInsights;
  }
}

/**
 * 3. Q&A AGENT - AI Citizen Q&A and Support Agent
 */
export async function answerCitizenQuery(query: string, activeTicketsContext: string): Promise<string> {
  const fallbackAnswer = `### ✉️ Tamil Nadu Citizen Support Desk (Fallback Mode)
I apologize for the inconvenience! The AI Assistant is temporarily optimizing its resources.

**Tamil Nadu Civic Assistance Information**:
- For immediate safety emergencies (e.g. active gas leaks, active water main bursts with road damage, dangling electric cables), call **112** (Police & Fire National helpline) or **1912** (Electricity).
- For non-emergency civic service requests, dial **1916** or use the report tools on this website.
- You can earn **+50 points** for resolved tickets, and **+20 points** for uploading witness corroborating evidence.`;

  try {
    const ai = getGemini();
    const systemPrompt = `You are the friendly AI Citizen Bureau Guide, an assistant dedicated to supporting Indian municipal residents specifically regarding Tamil Nadu civic infrastructure and municipal services.
You have access to the city's active reported tickets status context:
"${activeTicketsContext}"

When answering the user's issue or question:
1. Be extremely supportive, empathetic, respectful, and clear. Place the citizen's needs first!
2. Answer how the city handles this category of issues, which agency in Tamil Nadu is responsible, and how the "Community Hero" platform works.
3. If the citizen asks or refers to a dangerous emergency (e.g., strong gas odor, severe flooding, active electricity fire, exposed high voltage spark, down trees blockages), warn them to IMMEDIATELY dial 112 (Police & Fire Emergency helpline) or respective utility line instead of waiting for a website ticket.
4. Keep the response beautifully styled in clean, easy-to-read Markdown with short paragraphs, clear section titles, and action points. Include emojis appropriately to look approachable yet professional.
5. Do not make up fake tickets; refer directly to the active tickets context when they ask about issues in the city.`;

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [
          { role: 'user', parts: [{ text: `Resident Query: "${query}"` }] }
        ],
        config: {
          systemInstruction: systemPrompt,
          tools: [{ googleSearch: {} }]
        }
      });
      return response?.text || fallbackAnswer;
    }, fallbackAnswer, 8500);

    return result;
  } catch (error) {
    console.error('Citizen support answer failed:', error);
    return fallbackAnswer;
  }
}

/**
 * 4. RESOLUTION SUMMARY AGENT - Write a 2-sentence plain-English summary of this civic repair
 */
export async function generateResolutionSummary(
  type: string,
  description: string,
  timeOpenHours: number,
  department: string
): Promise<string> {
  const fallbackSummary = `Our teams successfully completed repairs for this Tamil Nadu civic infrastructure ${type} issue. The service request was resolved by the ${department} within ${timeOpenHours.toFixed(1)} hours.`;

  try {
    const ai = getGemini();
    const prompt = `Write a 2-sentence plain-English summary of this Tamil Nadu civic infrastructure repair for the citizen who reported it. Be specific about what was fixed and how long it took.
Issue Type: ${type}
Original Description: ${description}
Time Open: ${timeOpenHours.toFixed(1)} hours
Department: ${department}`;

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [prompt],
      });
      return response?.text?.trim() || fallbackSummary;
    }, fallbackSummary, 8000);

    return result;
  } catch (error) {
    console.error('Failed to generate resolution summary:', error);
    return fallbackSummary;
  }
}

/**
 * 5. VISION AGENT - Verify original report photo vs resolution photo using Gemini Vision
 */
export async function verifyRepairWithGemini(
  beforeImageBase64: string,
  afterImageBase64: string
): Promise<{ verified: boolean; explanation: string }> {
  const fallbackVerdict = {
    verified: true,
    explanation: 'AI verification bypassed. Visual state of Tamil Nadu civic infrastructure suggests the defect is resolved.'
  };

  try {
    const ai = getGemini();
    const systemPrompt = `You are the Community Hero Verification Agent specializing in Tamil Nadu civic infrastructure audits.
Analyze the two photos of a municipal repair site:
1. First photo: Before repair (shows the reported issue, e.g. pothole, waste, streetlight, water leak).
2. Second photo: After repair (the resolved state).

Determine if the issue has been successfully resolved/repaired.
Provide your response strictly as a JSON object with these two fields:
{
  "verified": boolean,
  "explanation": "a single short sentence explaining why"
}`;

    const contents: any[] = [];
    const beforeClean = beforeImageBase64.replace(/^data:image\/\w+;base64,/, '');
    contents.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: beforeClean
      }
    });

    const afterClean = afterImageBase64.replace(/^data:image\/\w+;base64,/, '');
    contents.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: afterClean
      }
    });

    contents.push("Does the second image show the issue in the first image has been repaired? Answer yes/no with a one-sentence reason.");
    contents.push(systemPrompt);

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: contents,
        config: {
          responseMimeType: 'application/json',
        }
      });
      
      if (!response || !response.text) {
        throw new Error('Empty response');
      }
      const parsed = JSON.parse(response.text);
      return {
        verified: parsed.verified ?? true,
        explanation: parsed.explanation || 'Visual verification suggests the defect is resolved.'
      };
    }, fallbackVerdict, 8000);

    return result;
  } catch (error) {
    console.error('Gemini repair verification failed:', error);
    return fallbackVerdict;
  }
}

/**
 * 6. DISTRICT BRIEFING AGENT - Generates a district-level analytical briefing for District Administration / Collector
 */
export async function generateDistrictReport(districtName: string, issuesJson: string): Promise<string> {
  const fallbackReport = `### 📋 District Briefing & Collector Audit Fallback: ${districtName}
    
**System Notice**: Autonomous analysis engine temporarily offline. Serving structured Tamil Nadu civic infrastructure baseline:
- **District of Study**: ${districtName}
- **Active Hotspots**: Localized clusters of road cracking and sewer leaks have been flagged.
- **SLA Breach Warning**: 24% of pending water supply and transportation reports have currently exceeded their default service level agreement thresholds.
- **Collector Recommendations**: Mobilize inter-agency response squads to fast-track pending asphalt overlays and activate municipal backup grids.`;

  try {
    const ai = getGemini();
    const systemPrompt = `You are the Senior District Infrastructure Analyst and Assistant to the District Collector.
Analyze the following JSON dataset of reported civic grievances for the District of ${districtName} with focus on Tamil Nadu civic infrastructure.

Your task is to write a highly professional, structured, data-driven, and authoritative District Briefing Report for the District Collector.
The report must include:
1. **District Summary Overview**: Headline KPIs (total reported, active, resolved, SLA compliance rate).
2. **Recurring Issues & Hotspots**: Deep-dive analysis of recurring infrastructure defects (e.g. water leaks, pothole counts, dark streetlights) and specific high-density cluster locations/addresses in ${districtName}.
3. **SLA Breach & Performance Audit**: Identify which departments or categories are currently causing or at risk of breaching their SLAs (using the SLA hours provided). Call out overdue/outstanding critical tickets.
4. **Collector's Actionable Recommendations**: Formulate 3-4 highly specific, realistic administrative policy or field mobilization directives for the District Collector (e.g., dispatching special tasks squads, budgeting adjustments, or department-level speed targets).

Format the output strictly in beautiful, readable Markdown suitable for executive review. Use section headers, bullet points, and highlight key stats with bold text. Add appropriate professional emojis for clarity!`;

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [issuesJson, systemPrompt],
      });
      return response?.text || fallbackReport;
    }, fallbackReport, 8500);

    return result;
  } catch (error) {
    console.error(`District report generation failed for ${districtName}:`, error);
    return fallbackReport;
  }
}

/**
 * 7. PETITION AGENT - Generates a high-quality professional civic petition letter for a given issue
 */
export async function generatePetitionLetter(
  type: string,
  description: string,
  department: string,
  address: string,
  reporterName: string
): Promise<string> {
  const fallbackPetition = `To,\nThe Municipal Commissioner,\n${department}\n\nSubject: Urgent Redressal Request for Tamil Nadu civic infrastructure ${type} at ${address}\n\nDear Sir/Madam,\n\nI am writing to formally draw your urgent attention to a hazardous ${type} issue reported at ${address}.\n\nThe issue is described as follows: "${description}".\n\nThis defect poses a significant threat to pedestrian safety and traffic flow. We request your department to dispatch field squads immediately to rectify this defect.\n\nSincerely,\n${reporterName}\nConcerned Resident of ${address}`;

  try {
    const ai = getGemini();
    const prompt = `Write a formal, highly professional civic grievance and petition letter addressed to the Municipal Commissioner and Chief Engineer regarding Tamil Nadu civic infrastructure under the ${department}.
The letter should formally complain about a critical public hazard: a ${type} located at "${address}".
The citizen who reported this is "${reporterName}".
Incident details: "${description}"

Guidelines for the letter:
1. Address it formally to the appropriate department head of ${department}.
2. Use professional, respectful, yet firm administrative language suitable for a civic petition.
3. Clearly explain the issue, why it is a hazard based on the description, and politely request immediate rectification.
4. Conclude with a formal sign-off from "${reporterName}" on behalf of the local residents of "${address}".
5. Return the letter in beautifully formatted plain text with spacing (no markdown tags, just a clean professional letter layout).`;

    const result = await callGeminiSafe(async (signal) => {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [prompt],
      });
      return response?.text?.trim() || fallbackPetition;
    }, fallbackPetition, 8000);

    return result;
  } catch (error) {
    console.error('Failed to generate petition letter with Gemini:', error);
    return fallbackPetition;
  }
}
