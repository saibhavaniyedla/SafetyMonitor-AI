
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { AnalysisResult, Detection, DetectionLabel } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || process.env.API_KEY });

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    detections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { 
            type: Type.STRING, 
            description: "Object type: Helmet, Glove, Vest, Missing Helmet, Missing Glove, Missing Vest, Danger Zone, Hole, Child, Elderly, Worker" 
          },
          confidence: { type: Type.NUMBER, description: "Confidence score 0-1" },
          compliant: { type: Type.BOOLEAN, description: "True if PPE is correctly worn, False if violation or hazard" },
          severity: { type: Type.STRING, description: "low, medium, or high risk" },
          box_2d: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
            description: "Bounding box [ymin, xmin, ymax, xmax] normalized 0-1000"
          }
        },
        required: ["label", "confidence", "compliant", "box_2d"]
      }
    }
  },
  required: ["detections"]
};

export const analyzeSafetyCompliance = async (base64Image: string): Promise<AnalysisResult> => {
  // Use Gemini 3 Flash for the best balance of speed and complex vision reasoning
  const model = 'gemini-3-flash-preview';
  
  const prompt = `Perform a high-precision industrial safety audit. 

CRITICAL PROTOCOL:
1. IDENTIFY HUMAN ENTITIES: Detect every 'Worker', 'Child', or 'Elderly' person.
2. PPE ANATOMY CHECK: For every detected person, perform a localized scan:
   - HEAD: Is a 'Helmet' present? If not, label 'Missing Helmet'.
   - HANDS: Are 'Glove's present? If not, label 'Missing Glove'.
   - TORSO: Is a 'Vest' present? If not, label 'Missing Vest'.
3. VULNERABLE PERSONS: Children and Elderly are strictly prohibited in industrial zones. Label them as 'Child' or 'Elderly' with 'severity: high'.
4. HAZARDS: Label 'Hole' or 'Danger Zone' for structural or equipment risks.

ACCURACY NOTE: Be extremely strict. If a worker is visible but their head is bare, it MUST be 'Missing Helmet'. If hands are bare in a work zone, 'Missing Glove'.

Return results in valid JSON with [ymin, xmin, ymax, xmax] coordinates.`;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { inlineData: { data: base64Image.split(',')[1], mimeType: 'image/jpeg' } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA
      }
    });

    const json = JSON.parse(response.text || "{}");
    const rawDetections = json.detections || [];

    const detections: Detection[] = rawDetections.map((d: any) => ({
      label: d.label as DetectionLabel,
      confidence: Math.round(d.confidence * 100) / 100,
      compliant: d.compliant,
      severity: d.severity || (d.compliant ? 'low' : 'medium'),
      box: {
        ymin: Math.round(d.box_2d[0]),
        xmin: Math.round(d.box_2d[1]),
        ymax: Math.round(d.box_2d[2]),
        xmax: Math.round(d.box_2d[3])
      }
    }));

    const violations = detections.filter(d => d.label.includes('Missing'));
    const hazards = detections.filter(d => d.label === 'Hole' || d.label === 'Danger Zone');
    const vulnerable = detections.filter(d => d.label === 'Child' || d.label === 'Elderly');
    
    return {
      id: `audit-${Date.now()}`,
      timestamp: Date.now(),
      imageUrl: base64Image,
      detections,
      summary: {
        helmetCompliant: !detections.some(d => d.label === 'Missing Helmet'),
        glovesCompliant: !detections.some(d => d.label === 'Missing Glove'),
        vestCompliant: !detections.some(d => d.label === 'Missing Vest'),
        violationsCount: violations.length,
        hazardCount: hazards.length,
        vulnerableCount: vulnerable.length
      }
    };
  } catch (error) {
    console.error("AI Logic Error:", error);
    throw error;
  }
};
