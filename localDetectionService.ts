import { AnalysisResult, Detection, DetectionLabel } from './types';

export type PPEItem = 'boots' | 'gloves' | 'hardhat' | 'vest';
export type PPEStatus = 'worn' | 'missing' | 'not_confirmed';
export type PPEStatusMap = Record<PPEItem, {
  status: PPEStatus;
  confidence: number | null;
}>;

interface DetectionResponse {
  detections: {
    class_name: string;
    confidence: number;
    box: Detection['box'];
  }[];
  ppe_status: PPEStatusMap;
  inference_ms: number;
}

const DETECTION_URL = import.meta.env.VITE_DETECTION_API_URL || 'http://127.0.0.1:5001/detect';

const PPE_LABELS: Record<string, DetectionLabel> = {
  boots: 'Boots',
  gloves: 'Gloves',
  hardhat: 'Hardhat',
  no_boots: 'Missing Boots',
  no_gloves: 'Missing Gloves',
  no_hardhat: 'Missing Hardhat',
  no_vest: 'Missing Vest',
  person: 'Person',
  vest: 'Vest',
};

export const analyzeLocalPPEImage = async (image: string) => {
  let response: Response;
  try {
    response = await fetch(DETECTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image }),
    });
  } catch (error) {
    throw new Error('Could not connect to the local PPE detection service on port 5001. Make sure it is running.');
  }

  let data: DetectionResponse | { error?: string };
  try {
    data = await response.json() as DetectionResponse | { error?: string };
  } catch {
    throw new Error(`The local PPE detection service returned an invalid response (${response.status}).`);
  }

  if (!response.ok) {
    throw new Error('error' in data && data.error ? data.error : `Local detection failed (${response.status}).`);
  }
  if (!('detections' in data) || !Array.isArray(data.detections) || !data.ppe_status) {
    throw new Error('The local PPE detection service returned incomplete detection results.');
  }

  const detections: Detection[] = data.detections.map(detection => ({
    label: PPE_LABELS[detection.class_name] || 'Unknown',
    confidence: detection.confidence,
    box: detection.box,
    compliant: !detection.class_name.startsWith('no_'),
    severity: detection.class_name.startsWith('no_') ? 'high' : 'low',
  }));
  const violationsCount = Object.values(data.ppe_status)
    .filter(status => status.status === 'missing').length;
  const timestamp = Date.now();

  const result: AnalysisResult = {
    id: `audit-${timestamp}`,
    timestamp,
    imageUrl: image,
    detections,
    ppeStatus: data.ppe_status,
    summary: {
      helmetCompliant: data.ppe_status.hardhat.status !== 'missing',
      glovesCompliant: data.ppe_status.gloves.status !== 'missing',
      vestCompliant: data.ppe_status.vest.status !== 'missing',
      bootsCompliant: data.ppe_status.boots.status !== 'missing',
      violationsCount,
      hazardCount: 0,
      vulnerableCount: 0,
    },
  };

  return { result, ppeStatus: data.ppe_status, inferenceMs: data.inference_ms };
};

export const getDetectionHealthUrl = () => {
  const healthUrl = new URL(DETECTION_URL);
  healthUrl.pathname = '/health';
  return healthUrl;
};
