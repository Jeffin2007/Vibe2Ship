/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApp, getApps } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  updateDoc, 
  query, 
  where,
  deleteDoc,
  addDoc,
  serverTimestamp
} from 'firebase/firestore';
import { Issue, UserProfile, AgentLog, Corroboration } from '../types';
import * as fs from 'fs';
import * as path from 'path';

// Load credentials
let firebaseConfig: any = null;
try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const rawConfig = fs.readFileSync(configPath, 'utf-8');
    firebaseConfig = JSON.parse(rawConfig);
  }
} catch (err) {
  console.warn('Failed to load firebase-applet-config.json, using environment overrides:', err);
}

// Memory database fallback - ensures 100% uptime if Firebase faces networking limits in container
const memoryDb = {
  issues: [] as Issue[],
  users: [] as UserProfile[],
  agentLogs: [] as AgentLog[],
};

// Seed initial memory db with mock reports for immediate rich dashboard viewing!
const SEED_ISSUES: Issue[] = [
  {
    id: "issue-1",
    type: "pothole",
    description: "Deep pothole near the Anna Salai intersection, causing major traffic jams and motorbikes swerving dangerously.",
    severity: 8,
    latitude: 13.0600,
    longitude: 80.2500,
    address: "Anna Salai Road, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Mylapore",
    status: "Reported",
    assignedDepartment: "State Highways Department",
    reporterId: "user-1",
    reporterName: "Rajesh Kumar",
    createdAt: Date.now() - 3600000 * 2, // 2 hours ago
    updatedAt: Date.now() - 3600000 * 2,
    upvotesCount: 3,
    upvotedBy: ["user-1", "user-2", "user-3"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 8 * 3 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Categorized", timestamp: Date.now() - 3600000 * 2, details: "Issue intake categorized as pothole on high-density Anna Salai Corridor. Severity code 8 estimated." }
    ]
  },
  {
    id: "issue-2",
    type: "water_leak",
    description: "Clean drinking water pipe burst on Avinashi Road near PSG College, spraying water onto the pedestrian lane.",
    severity: 6,
    latitude: 11.0200,
    longitude: 77.0200,
    address: "Avinashi Road, Coimbatore, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Coimbatore",
    taluk: "Coimbatore North",
    status: "Reported",
    assignedDepartment: "TWAD Board (Tamil Nadu Water Supply)",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 4,
    updatedAt: Date.now() - 3600000 * 4,
    upvotesCount: 2,
    upvotedBy: ["user-2", "user-3"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 6 * 2 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Categorized", timestamp: Date.now() - 3600000 * 4, details: "Water leak detected on main Avinashi arterial corridor. Severity 6 assigned." }
    ]
  },
  {
    id: "issue-3",
    type: "streetlight",
    description: "Streetlights not working on the main temple access road, causing severe dark zones for pilgrims.",
    severity: 7,
    latitude: 10.8600,
    longitude: 78.6900,
    address: "Srirangam Temple Access Road, Trichy, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Trichy",
    taluk: "Srirangam",
    status: "Reported",
    assignedDepartment: "TNEB (Electricity Board)",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 6,
    updatedAt: Date.now() - 3600000 * 6,
    upvotesCount: 5,
    upvotedBy: ["user-3", "user-1", "user-2", "user-4", "user-5"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 7 * 5 * 1.5,
    footTrafficLevel: "Medium",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Ingested", timestamp: Date.now() - 3600000 * 6, details: "Streetlight outage logged near temple entrance. Initial severity flagged at 7." }
    ]
  },
  {
    id: "issue-4",
    type: "waste",
    description: "Massive pile of solid garbage and plastic litter rotting near the east gate of Meenakshi temple, stray dogs scavenging.",
    severity: 8,
    latitude: 9.9190,
    longitude: 78.1190,
    address: "East Chithirai Street, Madurai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Madurai",
    taluk: "Madurai South",
    status: "Reported",
    assignedDepartment: "Madurai City Municipal Corporation",
    reporterId: "user-1",
    reporterName: "Rajesh Kumar",
    createdAt: Date.now() - 3600000 * 8,
    updatedAt: Date.now() - 3600000 * 8,
    upvotesCount: 4,
    upvotedBy: ["user-1", "user-2", "user-3", "user-4"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 8 * 4 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 8, details: "Sanitation failure detected near heritage zone East Chithirai St. Severity 8." }
    ]
  },
  {
    id: "issue-5",
    type: "infrastructure_damage",
    description: "Pedestrian concrete safety barricade is broken and dangling over the side-lane near Sholinganallur junction.",
    severity: 5,
    latitude: 12.9700,
    longitude: 80.2200,
    address: "OMR Road, Sholinganallur, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Tambaram",
    status: "Reported",
    assignedDepartment: "Chennai Municipal Corporation",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 12,
    updatedAt: Date.now() - 3600000 * 12,
    upvotesCount: 2,
    upvotedBy: ["user-2", "user-1"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 5 * 2 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Classified", timestamp: Date.now() - 3600000 * 12, details: "Structural safety defect identified on OMR Expressway. Severity 5." }
    ]
  },
  {
    id: "issue-6",
    type: "pothole",
    description: "Craters on Mount Road causing vehicle alignments to smash and traffic slowing down significantly.",
    severity: 7,
    latitude: 13.0400,
    longitude: 80.2400,
    address: "Mount Road, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Mylapore",
    status: "Validated",
    assignedDepartment: "State Highways Department",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 24, // 1 day ago
    updatedAt: Date.now() - 3600000 * 20,
    upvotesCount: 6,
    upvotedBy: ["user-3", "user-1", "user-2", "user-4", "user-5", "user-6"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 7 * 6 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Categorized", timestamp: Date.now() - 3600000 * 24, details: "Classified as Pothole on busy corridor. Severity 7." },
      { agent: "Validation", action: "Ticket Validated", timestamp: Date.now() - 3600000 * 20, details: "Validated automatically by reaching consensus upvotes target (>=3). Queue status raised to Validated." }
    ]
  },
  {
    id: "issue-7",
    type: "streetlight",
    description: "Multiple decorative and safety streetlights along RS Puram walking pathways are dark.",
    severity: 6,
    latitude: 11.0100,
    longitude: 76.9400,
    address: "RS Puram, Coimbatore, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Coimbatore",
    taluk: "Coimbatore South",
    status: "Validated",
    assignedDepartment: "Coimbatore Municipal Corporation",
    reporterId: "user-1",
    reporterName: "Rajesh Kumar",
    createdAt: Date.now() - 3600000 * 28,
    updatedAt: Date.now() - 3600000 * 22,
    upvotesCount: 5,
    upvotedBy: ["user-1", "user-2", "user-3", "user-4", "user-5"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 6 * 5 * 1.2,
    footTrafficLevel: "Medium",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 28, details: "Streetlight outage logged in RS Puram. Severity 6." },
      { agent: "Validation", action: "Auto-Validated", timestamp: Date.now() - 3600000 * 22, details: "Community corroboration reached. Ticket status elevated to Validated." }
    ]
  },
  {
    id: "issue-8",
    type: "waste",
    description: "Plastic bags and heavy domestic garbage overflowing on the walkway of Thillai Nagar 10th Cross.",
    severity: 5,
    latitude: 10.8200,
    longitude: 78.6800,
    address: "Thillai Nagar, Trichy, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Trichy",
    taluk: "Trichy East",
    status: "Validated",
    assignedDepartment: "Trichy Municipal Corporation",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 30,
    updatedAt: Date.now() - 3600000 * 26,
    upvotesCount: 4,
    upvotedBy: ["user-2", "user-1", "user-3", "user-4"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 5 * 4 * 1.0,
    footTrafficLevel: "Medium",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Logged", timestamp: Date.now() - 3600000 * 30, details: "Sanitation waste accumulation logged. Severity 5." },
      { agent: "Validation", action: "Ticket Validated", timestamp: Date.now() - 3600000 * 26, details: "Validated via active community upvotes. Forwarded to dispatch." }
    ]
  },
  {
    id: "issue-9",
    type: "water_leak",
    description: "Drinking water distribution pipe leaking heavily, causing local pool flooding near KK Nagar park entrance.",
    severity: 6,
    latitude: 9.9250,
    longitude: 78.1450,
    address: "KK Nagar, Madurai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Madurai",
    taluk: "Madurai North",
    status: "Validated",
    assignedDepartment: "TWAD Board (Tamil Nadu Water Supply)",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 32,
    updatedAt: Date.now() - 3600000 * 28,
    upvotesCount: 5,
    upvotedBy: ["user-3", "user-1", "user-2", "user-4", "user-5"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 6 * 5 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 32, details: "Water pipeline leakage logged in Madurai North. Severity 6." },
      { agent: "Validation", action: "Deduplication Clear", timestamp: Date.now() - 3600000 * 28, details: "Verified as unique record in cluster. Status raised to Validated." }
    ]
  },
  {
    id: "issue-10",
    type: "water_leak",
    description: "Main underground water pipe leak, eroding soil beneath the road and forming a small sinkhole on Usman Road.",
    severity: 8,
    latitude: 13.0400,
    longitude: 80.2300,
    address: "Usman Road, T Nagar, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Mylapore",
    status: "In Progress",
    assignedDepartment: "CMWSSB (Chennai Water & Sewerage Board)",
    reporterId: "user-1",
    reporterName: "Rajesh Kumar",
    createdAt: Date.now() - 3600000 * 48, // 2 days ago
    updatedAt: Date.now() - 3600000 * 40,
    upvotesCount: 9,
    upvotedBy: ["user-1", "user-2", "user-3", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 8 * 9 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 48, details: "Usman Road underground pipe failure identified. Severity 8." },
      { agent: "Routing", action: "Assigned & Dispatched", timestamp: Date.now() - 3600000 * 44, details: "SLA routing matched with CMWSSB. Ticket set as IN PROGRESS with assigned field crew #804." }
    ]
  },
  {
    id: "issue-11",
    type: "waste",
    description: "Litter and market vegetable waste dumped near the bus stand causing severe stink and public complaints.",
    severity: 6,
    latitude: 11.0180,
    longitude: 76.9680,
    address: "Gandhipuram Bus Stand Road, Coimbatore, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Coimbatore",
    taluk: "Coimbatore South",
    status: "In Progress",
    assignedDepartment: "Coimbatore Municipal Corporation",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 50,
    updatedAt: Date.now() - 3600000 * 42,
    upvotesCount: 7,
    upvotedBy: ["user-2", "user-1", "user-3", "user-4", "user-5", "user-6", "user-7"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 6 * 7 * 1.2,
    footTrafficLevel: "Medium",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Classified", timestamp: Date.now() - 3600000 * 50, details: "Marketplace waste accumulation classified. Severity 6." },
      { agent: "Routing", action: "Assigned To Division", timestamp: Date.now() - 3600000 * 42, details: "Assigned to Zone 4 Sanitation Team. Progress set to IN PROGRESS." }
    ]
  },
  {
    id: "issue-12",
    type: "streetlight",
    description: "Entire stretch of highway light poles near Cantonment park are malfunctioning.",
    severity: 7,
    latitude: 10.8050,
    longitude: 78.6850,
    address: "Cantonment High Road, Trichy, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Trichy",
    taluk: "Trichy East",
    status: "In Progress",
    assignedDepartment: "TNEB (Electricity Board)",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 52,
    updatedAt: Date.now() - 3600000 * 45,
    upvotesCount: 8,
    upvotedBy: ["user-3", "user-1", "user-2", "user-4", "user-5", "user-6", "user-7", "user-8"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 7 * 8 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 52, details: "Cantonment electrical grid failure categorized. Severity 7." },
      { agent: "Routing", action: "Assigned to TNEB", timestamp: Date.now() - 3600000 * 45, details: "Assigned to TNEB Trichy East Field Division. Status: IN PROGRESS." }
    ]
  },
  {
    id: "issue-13",
    type: "pothole",
    description: "Extremely deep water-filled potholes on the busy Madurai main highway, slowing down intercity buses.",
    severity: 8,
    latitude: 9.9150,
    longitude: 78.1400,
    address: "Anna Nagar Main Road, Madurai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Madurai",
    taluk: "Madurai South",
    status: "In Progress",
    assignedDepartment: "State Highways Department",
    reporterId: "user-1",
    reporterName: "Rajesh Kumar",
    createdAt: Date.now() - 3600000 * 54,
    updatedAt: Date.now() - 3600000 * 48,
    upvotesCount: 11,
    upvotedBy: ["user-1", "user-2", "user-3", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9", "user-10", "user-11"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 8 * 11 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 54, details: "Major highway potholes flagged. Severity 8." },
      { agent: "Routing", action: "Route Dispatched", timestamp: Date.now() - 3600000 * 48, details: "Highways department team 12 dispatched for cold-mix patch laying. IN PROGRESS." }
    ]
  },
  {
    id: "issue-14",
    type: "streetlight",
    description: "malfunctioning transformer causing several dark street lights on Velachery Main Road near the flyover.",
    severity: 7,
    latitude: 12.9800,
    longitude: 80.2100,
    address: "Velachery Main Road, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Tambaram",
    status: "Resolved",
    assignedDepartment: "TNEB (Electricity Board)",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 96, // 4 days ago
    updatedAt: Date.now() - 3600000 * 12, // Resolved 12 hours ago
    upvotesCount: 14,
    upvotedBy: ["user-2", "user-1", "user-3", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9", "user-10", "user-11", "user-12", "user-13", "user-14"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 7 * 14 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: 3600 * 84 * 1000, // 84 hours
    resolutionSummary: "Designated TNEB electrical engineers successfully replaced the blown transformer fuse and re-anchored dangling power lines near Velachery flyover, fully restoring active path safety.",
    resolutionImage: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
    imageUrl: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80",
    verificationStatus: {
      verified: true,
      explanation: "Visual inspection of Velachery transformer area confirms that the broken fixtures are fully repaired and light is functional."
    },
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 96, details: "Velachery power failure categorized. Severity 7." },
      { agent: "Routing", action: "Assigned TNEB", timestamp: Date.now() - 3600000 * 90, details: "Assigned to Southern Chennai Grid team." },
      { agent: "Tracker", action: "Resolution Verified", timestamp: Date.now() - 3600000 * 12, details: "Autonomous Resolution Tracker completed photographic audit. Verified that the transformer lights are fully operational. Dispatched feedback certificate!" }
    ]
  },
  {
    id: "issue-15",
    type: "pothole",
    description: "Large deep crater on Sathy Road near the petrol bunk, causing severe motorcycle accidents.",
    severity: 9,
    latitude: 11.0400,
    longitude: 76.9900,
    address: "Sathy Road, Coimbatore, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Coimbatore",
    taluk: "Coimbatore North",
    status: "Resolved",
    assignedDepartment: "State Highways Department",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 72,
    updatedAt: Date.now() - 3600000 * 16,
    upvotesCount: 12,
    upvotedBy: ["user-3", "user-1", "user-2", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9", "user-10", "user-11", "user-12"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 9 * 12 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: 3600 * 56 * 1000,
    resolutionSummary: "Highway patch workers layered bitumen and compressed the crater with a heavy industrial roller, sealing the defect flush with the surrounding Sathy Road tarmac.",
    resolutionImage: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
    imageUrl: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80",
    verificationStatus: {
      verified: true,
      explanation: "Bitumen layer and compaction work fully match local Sathy Road corridor standards. Pothole defect resolved successfully."
    },
    agentLogs: [
      { agent: "Intake", action: "Report Classified", timestamp: Date.now() - 3600000 * 72, details: "Extreme pothole risk classified on Sathy Rd. Severity 9." },
      { agent: "Tracker", action: "Closing Confirmed", timestamp: Date.now() - 3600000 * 16, details: "Bitumen laying verified. Ticket closed successfully." }
    ]
  },
  {
    id: "issue-16",
    type: "waste",
    description: "Solid waste heap rotting on Srirangam main bazaar road, blocking several store entrances.",
    severity: 6,
    latitude: 10.8620,
    longitude: 78.6880,
    address: "Bazaar Road, Srirangam, Trichy, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Trichy",
    taluk: "Srirangam",
    status: "Resolved",
    assignedDepartment: "Trichy Municipal Corporation",
    reporterId: "user-1",
    reporterName: "Rajesh Kumar",
    createdAt: Date.now() - 3600000 * 60,
    updatedAt: Date.now() - 3600000 * 18,
    upvotesCount: 8,
    upvotedBy: ["user-1", "user-2", "user-3", "user-4", "user-5", "user-6", "user-7", "user-8"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 6 * 8 * 1.0,
    footTrafficLevel: "Medium",
    resolutionTime: 3600 * 42 * 1000,
    resolutionSummary: "Srirangam Municipality sanitation vehicles completely cleared the piled organic garbage and applied antibacterial powder to disinfect the Bazaar Road curb.",
    resolutionImage: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
    imageUrl: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80",
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 60, details: "Bazaar Road sanitation failure processed. Severity 6." },
      { agent: "Tracker", action: "Disinfected & Resolved", timestamp: Date.now() - 3600000 * 18, details: "Sanitation clearance successfully completed. Points awarded to reporter Rajesh Kumar!" }
    ]
  },
  {
    id: "issue-17",
    type: "water_leak",
    description: "Ruptured drinking water pipeline spraying drinking water and flooding the pedestrian walkway.",
    severity: 7,
    latitude: 9.9220,
    longitude: 78.0980,
    address: "Bye Pass Road, Madurai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Madurai",
    taluk: "Madurai South",
    status: "Resolved",
    assignedDepartment: "TWAD Board (Tamil Nadu Water Supply)",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 80,
    updatedAt: Date.now() - 3600000 * 20,
    upvotesCount: 11,
    upvotedBy: ["user-2", "user-1", "user-3", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9", "user-10", "user-11"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 7 * 11 * 1.2,
    footTrafficLevel: "Medium",
    resolutionTime: 3600 * 60 * 1000,
    resolutionSummary: "Madurai Metro water engineers isolated the leak, installed a high-strength steel jacket repair collar over the pipeline fracture, and stabilized water pressure.",
    resolutionImage: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
    imageUrl: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80",
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 80, details: "Bye Pass Rd pipeline rupture categorized. Severity 7." },
      { agent: "Tracker", action: "Collar Seal Complete", timestamp: Date.now() - 3600000 * 20, details: "High-pressure metal collar verified by autonomous review. Closed as RESOLVED." }
    ]
  },
  {
    id: "issue-18",
    type: "infrastructure_damage",
    description: "Severe road-divider concrete crumbling block obstructing traffic lanes on Poonamallee Road.",
    severity: 8,
    latitude: 13.0750,
    longitude: 80.2150,
    address: "Poonamallee High Road, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Mylapore",
    status: "Resolved",
    assignedDepartment: "State Highways Department",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 120,
    updatedAt: Date.now() - 3600000 * 24,
    upvotesCount: 15,
    upvotedBy: ["user-3", "user-1", "user-2", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9", "user-10", "user-11", "user-12", "user-13", "user-14", "user-15"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 8 * 15 * 1.5,
    footTrafficLevel: "High",
    resolutionTime: 3600 * 96 * 1000,
    resolutionSummary: "State highways department dispatch teams completely cleared the fractured debris, cast new concrete divider blocks, and painted warning stripes to ensure driver safety.",
    resolutionImage: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
    imageUrl: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80",
    agentLogs: [
      { agent: "Intake", action: "Report Processed", timestamp: Date.now() - 3600000 * 120, details: "Divider structural damage detected. Severity 8." },
      { agent: "Tracker", action: "Concrete Re-Cast Done", timestamp: Date.now() - 3600000 * 24, details: "Autonomous review confirmed divider casting. Ticket closed." }
    ]
  },
  {
    id: "issue-dvac-1",
    type: "bribery",
    description: "Request for bribe of Rs 5,000 by local revenue assistant for issuing a legal heir certificate at the Mylapore Taluk office.",
    severity: 9,
    latitude: 13.0330,
    longitude: 80.2620,
    address: "Mylapore Taluk Office, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    taluk: "Mylapore",
    status: "In Progress",
    assignedDepartment: "Directorate of Vigilance & Anti-Corruption (DVAC)",
    reporterId: "user-2",
    reporterName: "Ananya Swamy",
    createdAt: Date.now() - 3600000 * 20,
    updatedAt: Date.now() - 3600000 * 18,
    upvotesCount: 1,
    upvotedBy: ["user-2"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 9 * 1 * 1.5,
    footTrafficLevel: "Medium",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Private Intake Ingested", timestamp: Date.now() - 3600000 * 20, details: "Anti-corruption intake categorized. Automatically classified as CONFIDENTIAL & encrypted. Dispatched to DVAC Superintendent Balaji IPS." },
      { agent: "Routing", action: "Confidential Routing", timestamp: Date.now() - 3600000 * 18, details: "Assigned securely to DVAC Public Service Integrity & Anti-Corruption Desk (SLA: 120 Hours)." }
    ]
  },
  {
    id: "issue-dvac-2",
    type: "fund_misappropriation",
    description: "Falsified invoices and diversion of state rural development funds allocated for Coimbatore East lake bund strengthening.",
    severity: 8,
    latitude: 11.0020,
    longitude: 76.9550,
    address: "Block Development Office, Coimbatore, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Coimbatore",
    taluk: "Coimbatore South",
    status: "Reported",
    assignedDepartment: "Directorate of Vigilance & Anti-Corruption (DVAC)",
    reporterId: "user-3",
    reporterName: "Senthil Nathan",
    createdAt: Date.now() - 3600000 * 5,
    updatedAt: Date.now() - 3600000 * 5,
    upvotesCount: 1,
    upvotedBy: ["user-3"],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: 8 * 1 * 1.0,
    footTrafficLevel: "Low",
    resolutionTime: null,
    agentLogs: [
      { agent: "Intake", action: "Confidential Ingestion", timestamp: Date.now() - 3600000 * 5, details: "Corruption complaint classified as PRIVATE. Under assessment by DVAC forensic accountants." }
    ]
  }
];

const SEED_USERS: UserProfile[] = [
  { id: "user-1", name: "Rajesh Kumar", points: 280, badges: ["First Responder", "Pothole Patrol", "Active Guardian"], reportsCount: 6, createdAt: Date.now() - 500000000 },
  { id: "user-2", name: "Ananya Swamy", points: 195, badges: ["Eco Watcher", "Water Warden"], reportsCount: 5, createdAt: Date.now() - 400000000 },
  { id: "user-3", name: "Senthil Nathan", points: 340, badges: ["Power Reporter", "Illuminator", "First Responder", "Municipal Legend"], reportsCount: 7, createdAt: Date.now() - 300000000 }
];

memoryDb.issues = [...SEED_ISSUES];
memoryDb.users = [...SEED_USERS];

let isFirebaseEnabled = false;
let db: any = null;

export function initializeDatabase() {
  if (db) return;
  
  if (firebaseConfig && firebaseConfig.apiKey) {
    try {
      const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
      if (firebaseConfig.firestoreDatabaseId) {
        db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
      } else {
        db = getFirestore(app);
      }
      isFirebaseEnabled = true;
      console.log('Firebase Firestore successfully initialized on server.');
    } catch (err) {
      console.error('Firebase failed to initialize, running in local-memory fallback mode:', err);
      isFirebaseEnabled = false;
    }
  } else {
    console.log('No firebase config found. Running in local-memory fallback mode.');
    isFirebaseEnabled = false;
  }
}

// Ensure init is run lazily
const ensureDb = () => {
  initializeDatabase();
};

export async function getAllIssues(): Promise<Issue[]> {
  ensureDb();
  if (isFirebaseEnabled) {
    try {
      const colRef = collection(db, 'issues');
      const snapshot = await getDocs(colRef);
      const items: Issue[] = [];
      snapshot.forEach(docSnap => {
        items.push({ id: docSnap.id, ...docSnap.data() } as Issue);
      });
      if (items.length === 0) {
        // Fallback or seed Firestore if empty
        for (const item of memoryDb.issues) {
          await setDoc(doc(db, 'issues', item.id), item);
          items.push(item);
        }
      }
      return items;
    } catch (err) {
      console.error('Firestore getAllIssues failed, using memory fallback:', err);
      return memoryDb.issues;
    }
  }
  return memoryDb.issues;
}

export async function getIssueById(id: string): Promise<Issue | null> {
  ensureDb();
  if (isFirebaseEnabled) {
    try {
      const docSnap = await getDoc(doc(db, 'issues', id));
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Issue;
      }
      return null;
    } catch (err) {
      console.error('Firestore getIssueById failed, using memory fallback:', err);
    }
  }
  return memoryDb.issues.find(i => i.id === id) || null;
}

export async function saveIssue(issue: Issue): Promise<void> {
  ensureDb();
  
  // Also save to local memory first so state is synchronized perfectly
  const idx = memoryDb.issues.findIndex(i => i.id === issue.id);
  if (idx > -1) {
    memoryDb.issues[idx] = issue;
  } else {
    memoryDb.issues.push(issue);
  }

  if (isFirebaseEnabled) {
    try {
      const sanitized = JSON.parse(JSON.stringify(issue));
      await setDoc(doc(db, 'issues', issue.id), sanitized);
    } catch (err) {
      console.error('Firestore saveIssue failed:', err);
    }
  }
}

export async function getAllUsers(): Promise<UserProfile[]> {
  ensureDb();
  if (isFirebaseEnabled) {
    try {
      const colRef = collection(db, 'users');
      const snapshot = await getDocs(colRef);
      const items: UserProfile[] = [];
      snapshot.forEach(docSnap => {
        items.push({ id: docSnap.id, ...docSnap.data() } as UserProfile);
      });
      if (items.length === 0) {
        for (const user of memoryDb.users) {
          await setDoc(doc(db, 'users', user.id), user);
          items.push(user);
        }
      }
      return items;
    } catch (err) {
      console.error('Firestore getAllUsers failed, using memory fallback:', err);
      return memoryDb.users;
    }
  }
  return memoryDb.users;
}

export async function getUserById(id: string): Promise<UserProfile | null> {
  ensureDb();
  if (isFirebaseEnabled) {
    try {
      const docSnap = await getDoc(doc(db, 'users', id));
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as UserProfile;
      }
    } catch (err) {
      console.error(`Firestore getUserById failed for ${id}:`, err);
    }
  }
  return memoryDb.users.find(u => u.id === id) || null;
}

export async function saveUser(user: UserProfile): Promise<void> {
  ensureDb();
  const idx = memoryDb.users.findIndex(u => u.id === user.id);
  if (idx > -1) {
    memoryDb.users[idx] = user;
  } else {
    memoryDb.users.push(user);
  }

  if (isFirebaseEnabled) {
    try {
      const sanitized = JSON.parse(JSON.stringify(user));
      await setDoc(doc(db, 'users', user.id), sanitized);
    } catch (err) {
      console.error(`Firestore saveUser failed for ${user.id}:`, err);
    }
  }
}

// Global autonomous agent actions logging
export async function addAgentLog(agent: AgentLog['agent'], action: string, details: string): Promise<void> {
  const logEntry: AgentLog = {
    agent,
    action,
    timestamp: Date.now(),
    details
  };
  
  memoryDb.agentLogs.unshift(logEntry);
  if (memoryDb.agentLogs.length > 100) {
    memoryDb.agentLogs.pop();
  }

  // Find associated issue and push to its local logs if relevant
  // (Standard practice is recording agent activity both globally and per-ticket)
  console.log(`[Agent: ${agent}] ${action} - ${details}`);
}

export async function getGlobalAgentLogs(): Promise<AgentLog[]> {
  // Combine all issue agent logs and general runtime logs sorted by timestamp
  const issueLogs: AgentLog[] = [];
  const issues = await getAllIssues();
  issues.forEach(issue => {
    if (issue.agentLogs) {
      issueLogs.push(...issue.agentLogs);
    }
  });

  const allLogs = [...memoryDb.agentLogs, ...issueLogs];
  return allLogs.sort((a,b) => b.timestamp - a.timestamp).slice(0, 50);
}

export async function resetDatabaseSeed(): Promise<void> {
  ensureDb();
  memoryDb.issues = [...SEED_ISSUES];
  memoryDb.users = [...SEED_USERS];
  memoryDb.agentLogs = [
    {
      agent: "Insights",
      action: "System Initialization",
      timestamp: Date.now() - 3600000 * 24,
      details: "Autonomous multi-agent system booted successfully. All 5 monitoring buses are active and connected."
    }
  ];

  if (isFirebaseEnabled) {
    try {
      // Re-seed Firestore by writing all seed issues and users
      for (const item of SEED_ISSUES) {
        await setDoc(doc(db, 'issues', item.id), item);
      }
      for (const user of SEED_USERS) {
        await setDoc(doc(db, 'users', user.id), user);
      }
      console.log('Firebase Firestore successfully re-seeded with latest high-quality records.');
    } catch (err) {
      console.error('Firestore resetDatabaseSeed failed:', err);
    }
  }
}

export async function addFirestoreNotification(notification: {
  userId: string;
  ticketId: string;
  ticketTitle: string;
  department: string;
  message: string;
  type: 'in_progress' | 'resolved' | 'sla_breach';
  read: boolean;
  resolutionSummary?: string;
}): Promise<void> {
  ensureDb();
  if (isFirebaseEnabled && db) {
    try {
      const colRef = collection(db, "notifications");
      const sanitized = JSON.parse(JSON.stringify(notification));
      await addDoc(colRef, {
        ...sanitized,
        timestamp: serverTimestamp()
      });
      console.log(`[Firestore Notification Added] For User: ${notification.userId}, Type: ${notification.type}`);
    } catch (err) {
      console.error('Failed to add Firestore notification:', err);
    }
  } else {
    // Falls back silently to memory or console log in offline sandbox
    console.log(`[Offline Notification Mock] For User: ${notification.userId}: ${notification.message}`);
  }
}
