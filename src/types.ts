/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AgentLog {
  agent: 'Intake' | 'Validation' | 'Routing' | 'Tracker' | 'Insights';
  action: string;
  timestamp: number;
  details: string;
}

export interface Corroboration {
  id: string;
  reporterId: string;
  reporterName: string;
  imageUrl: string;
  timestamp: number;
  note?: string;
}

export interface Issue {
  id: string;
  type: string; // Widened to support custom taxonomy categories
  description: string;
  imageUrl?: string;
  severity: number; // 1-10 assessment by Gemini Vision
  latitude: number;
  longitude: number;
  address: string;
  status: 'Reported' | 'Validated' | 'Assigned' | 'In Progress' | 'Resolved';
  assignedDepartment: string;
  reporterId: string;
  reporterName: string;
  createdAt: number;
  updatedAt: number;
  upvotesCount: number;
  upvotedBy: string[]; // User IDs who upvoted to prevent multiple votes
  corroborations: Corroboration[];
  duplicates: string[]; // List of issue IDs flagged as duplicate of this
  isDuplicate: boolean;
  duplicateOf: string | null;
  triageScore: number; // Option 2 calculated priority score
  footTrafficLevel: 'High' | 'Medium' | 'Low';
  resolutionTime: number | null; // in seconds
  agentLogs: AgentLog[];
  resolutionSummary?: string;
  resolutionImage?: string;
  resolutionNotes?: string;
  verificationStatus?: { verified: boolean; explanation: string };
  resolutionCertificate?: string;
  slaHours?: number;
  assignedAt?: number;
  // Indian Cascading Location fields
  state?: string;
  district?: string;
  taluk?: string;
  town?: string;
  // Multi-level Department classification fields
  primaryDepartment?: string;
  subDepartment?: string;
  issueCategory?: string;
  // Particular Officer Assignee fields
  assignedOfficer?: string;
  assignedOfficerContact?: string;
  assignedOfficerDesignation?: string;
}

export interface UserNotification {
  id: string;
  issueId: string;
  message: string;
  timestamp: number;
  read: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  role?: 'citizen' | 'official';
  department?: string; // e.g., 'Revenue & Disaster Management'
  designation?: string; // e.g., 'Tahsildar / Block Officer'
  points: number;
  badges: string[];
  reportsCount: number;
  createdAt: number;
  notifications?: UserNotification[];
}

export interface Hotspot {
  latitude: number;
  longitude: number;
  count: number;
  type: string;
  address: string;
  radius: number;
}

export interface DashboardStats {
  totalReported: number;
  totalResolved: number;
  avgResolutionTime: number; // in hours
  categoryBreakdown: Record<string, number>;
  departmentPerformance: Record<string, { assigned: number; resolved: number; avgTime: number }>;
  hotspots: Hotspot[];
}
