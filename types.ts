
export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export type DetectionLabel = 
  | 'Helmet' | 'Glove' | 'Vest' 
  | 'Boots' | 'Gloves' | 'Hardhat' | 'Person'
  | 'Missing Boots' | 'Missing Gloves' | 'Missing Hardhat'
  | 'Missing Helmet' | 'Missing Glove' | 'Missing Vest' 
  | 'Danger Zone' | 'Hole' | 'Child' | 'Elderly' | 'Vulnerable Person' 
  | 'Person' | 'Unknown';

export interface Detection {
  label: DetectionLabel;
  confidence: number;
  box: BoundingBox;
  compliant: boolean;
  severity?: 'low' | 'medium' | 'high';
}

export interface PPEStatusSummary {
  boots: 'worn' | 'missing' | 'not_confirmed';
  gloves: 'worn' | 'missing' | 'not_confirmed';
  hardhat: 'worn' | 'missing' | 'not_confirmed';
  vest: 'worn' | 'missing' | 'not_confirmed';
}

export interface AnalysisResult {
  id: string;
  timestamp: number;
  imageUrl: string;
  detections: Detection[];
  ppeStatus?: PPEStatusSummary;
  summary: {
    helmetCompliant: boolean;
    glovesCompliant: boolean;
    vestCompliant: boolean;
    bootsCompliant?: boolean;
    violationsCount: number;
    hazardCount: number;
    vulnerableCount: number;
  };
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar: string;
  lastLogin: number;
}

export interface AppState {
  history: AnalysisResult[];
  currentUser: User | null;
}
