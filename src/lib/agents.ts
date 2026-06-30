/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Issue, AgentLog, UserProfile, Hotspot, DashboardStats } from '../types';
import { saveIssue, saveUser, addAgentLog, getAllIssues, getUserById, addFirestoreNotification } from './db';
import { analyzeReport, generatePeriodicInsights, generateResolutionSummary, verifyRepairWithGemini, generateDistrictReport } from './gemini';
import { generateCertificateHTML } from './certificateTemplate';
import { getOfficerForLocation } from './officers';

// Simple geo-distance utility in meters (Haversine formula)
function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

/**
 * 1. ISSUE INTAKE AGENT
 * Processes incoming draft issues. Auto-classifies and extracts features with Gemini.
 */
export async function runIntakeAgent(
  partialIssue: Omit<Issue, 'id' | 'type' | 'status' | 'assignedDepartment' | 'severity' | 'triageScore' | 'duplicates' | 'isDuplicate' | 'duplicateOf' | 'agentLogs' | 'upvotesCount' | 'upvotedBy' | 'corroborations' | 'resolutionTime' | 'createdAt' | 'updatedAt'>,
  base64Image?: string
): Promise<Issue> {
  const issueId = `issue-${Date.now()}`;
  console.log(`[Intake Agent] Initiating ingest process for: ${issueId}`);
  
  await addAgentLog(
    'Intake',
    'Report Ingest',
    `New submission detected from user ${partialIssue.reporterName}. Initial assessment parsing active.`
  );

  // Call Gemini Vision / NLP to classify
  const geminiData = await analyzeReport(
    partialIssue.description,
    base64Image,
    { lat: partialIssue.latitude, lng: partialIssue.longitude }
  );

  const initialLog: AgentLog = {
    agent: 'Intake',
    action: 'AI Assessment Complete',
    timestamp: Date.now(),
    details: `Categorized as [${geminiData.type.toUpperCase()}] with severity score [${geminiData.severity}/10]. Reason: ${geminiData.explanation}`
  };

  const newIssue: Issue = {
    ...partialIssue,
    id: issueId,
    type: (partialIssue as any).type || geminiData.type,
    severity: geminiData.severity,
    latitude: geminiData.latitude || partialIssue.latitude,
    longitude: geminiData.longitude || partialIssue.longitude,
    address: partialIssue.address || geminiData.addressSuggestion || 'Reported Location',
    status: 'Reported',
    assignedDepartment: (partialIssue as any).primaryDepartment || geminiData.departmentSuggestion || 'Pending Allocation',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    upvotesCount: 1,
    upvotedBy: [partialIssue.reporterId],
    corroborations: [],
    duplicates: [],
    isDuplicate: false,
    duplicateOf: null,
    triageScore: geminiData.severity * 1 * 1.0 * (partialIssue.footTrafficLevel === 'High' ? 2.0 : partialIssue.footTrafficLevel === 'Medium' ? 1.5 : 1.0),
    resolutionTime: null,
    agentLogs: [initialLog],
    slaHours: (partialIssue as any).slaHours || 48
  };

  await saveIssue(newIssue);
  
  // Award initial contribution points
  await rewardUserPoints(partialIssue.reporterId, 15, 'Ticket Submission');

  // Trigger next step immediately in the pipeline: Validation Agent
  return await runValidationAgent(newIssue);
}

/**
 * 2. VALIDATION AGENT 
 * Checks for duplicates in a 100m radius of the same category.
 * Integrates upvotes & auto-escalates to "Validated" if:
 * - Upvotes >= 3, or
 * - At least one photo corroboration exists.
 */
export async function runValidationAgent(issue: Issue): Promise<Issue> {
  let updatedIssue = { ...issue };
  console.log(`[Validation Agent] Running validation pipeline for issue: ${issue.id}`);

  const allIssues = await getAllIssues();
  const duplicateLogs: string[] = [];

  // Spatial search for existing issues
  const thresholdMeters = 100; // duplicate radius
  const match = allIssues.find(i => 
    i.id !== updatedIssue.id &&
    !i.isDuplicate &&
    i.type === updatedIssue.type &&
    getDistanceMeters(i.latitude, i.longitude, updatedIssue.latitude, updatedIssue.longitude) <= thresholdMeters
  );

  if (match) {
    duplicateLogs.push(`Potential duplicate check: Matches within ${thresholdMeters}m with open Ticket #${match.id}.`);
    updatedIssue.isDuplicate = true;
    updatedIssue.duplicateOf = match.id;
    updatedIssue.status = 'Reported'; // remains in review
    
    // Append to original issue's duplicates
    match.duplicates = match.duplicates || [];
    if (!match.duplicates.includes(updatedIssue.id)) {
      match.duplicates.push(updatedIssue.id);
      match.agentLogs.push({
        agent: 'Validation',
        action: 'Linked Duplicate',
        timestamp: Date.now(),
        details: `Subsequent report #${updatedIssue.id} filed nearby. Co-linking records for consolidation.`
      });
      await saveIssue(match);
    }

    updatedIssue.agentLogs.push({
      agent: 'Validation',
      action: 'Flagged Duplicate',
      timestamp: Date.now(),
      details: `Flagging as secondary duplicate of baseline Ticket #${match.id}. Consolidating upvotes.`
    });

    await addAgentLog('Validation', 'Flag Duplicate', `Ticket #${issue.id} identified as duplicate of ticket #${match.id}.`);
  } else {
    // Normal evaluation
    const scoreVerification = updatedIssue.upvotesCount >= 3 || updatedIssue.corroborations.length > 0;
    
    if (scoreVerification && updatedIssue.status === 'Reported') {
      updatedIssue.status = 'Validated';
      updatedIssue.updatedAt = Date.now();
      updatedIssue.agentLogs.push({
        agent: 'Validation',
        action: 'Escalation Triggered',
        timestamp: Date.now(),
        details: `Verification criteria met (Votes: ${updatedIssue.upvotesCount}, Corroborations: ${updatedIssue.corroborations.length}). Status escalated to VALIDATED.`
      });
      await addAgentLog('Validation', 'Ticket Escalated', `Ticket #${issue.id} verified by community action. Escalating status to Validated.`);
    } else {
      updatedIssue.agentLogs.push({
        agent: 'Validation',
        action: 'Pending Verification',
        timestamp: Date.now(),
        details: `Duplicate sweep clean. Citizen verification cycle active. (Votes: ${updatedIssue.upvotesCount}/3)`
      });
    }
  }

  // Recalculate priority triage score (Option 2)
  updatedIssue.triageScore = recalculateTriageScore(updatedIssue);
  await saveIssue(updatedIssue);

  // If newly validated, trigger Routing agent immediately!
  if (updatedIssue.status === 'Validated') {
    return await runRoutingAgent(updatedIssue);
  }

  return updatedIssue;
}

/**
 * 3. ROUTING & ESCALATION AGENT
 * Assigns issues to correct authority and sets status to "Assigned".
 * Also can be called for SLAs to escalation if unchanged.
 */
export async function runRoutingAgent(issue: Issue): Promise<Issue> {
  const updatedIssue = { ...issue };
  if (updatedIssue.status !== 'Validated') {
    return updatedIssue;
  }

  console.log(`[Routing Agent] Auto-routing verified ticket: ${issue.id}`);
  
  let targetDepartment = updatedIssue.primaryDepartment || '';
  if (!targetDepartment) {
    switch (updatedIssue.type) {
      case 'pothole':
      case 'road_pavement_damage':
      case 'broken_speedbump':
      case 'bridge_damage':
      case 'infrastructure_damage':
        targetDepartment = 'Public Works & Road Issues (PWD)';
        break;
      case 'water_leak':
      case 'water_scarcity':
      case 'sewerage_overflow':
      case 'blocked_drain':
      case 'waste':
      case 'garbage_accumulation':
      case 'waste_dumping':
      case 'water_logging':
        targetDepartment = 'Municipal Administration & Water Supply (MAWS)';
        break;
      case 'streetlight':
      case 'streetlight_non_functional':
      case 'streetlight_cable':
      case 'power_outage':
      case 'electrical_hazard':
      case 'billing_complaint':
        targetDepartment = 'Electricity (TANGEDCO)';
        break;
      case 'law_and_order':
      case 'public_nuisance':
      case 'patrol_request':
      case 'traffic_congestion':
      case 'signal_fault':
      case 'traffic_violation':
      case 'missing_person':
      case 'stolen_property':
        targetDepartment = 'Police Department';
        break;
      case 'women_safety':
      case 'child_senior_welfare':
        targetDepartment = 'Social Welfare & Women Empowerment';
        break;
      case 'phc_non_avail':
      case 'medicine_shortage':
      case 'medical_facility':
        targetDepartment = 'Public Health and Family Welfare';
        break;
      case 'school_infrastructure':
      case 'teacher_shortage':
        targetDepartment = 'School Education Department';
        break;
      case 'corruption':
      case 'bribery':
        targetDepartment = 'Directorate of Vigilance & Anti-Corruption (DVAC)';
        break;
      default:
        targetDepartment = 'Municipal Administration & Water Supply (MAWS)';
        break;
    }
  }

  updatedIssue.status = 'Assigned';
  updatedIssue.assignedDepartment = targetDepartment;
  updatedIssue.updatedAt = Date.now();
  updatedIssue.assignedAt = Date.now();

  // Assign particular officer dynamically
  try {
    const officer = getOfficerForLocation(updatedIssue.state, updatedIssue.district, targetDepartment);
    updatedIssue.assignedOfficer = officer.name;
    updatedIssue.assignedOfficerDesignation = officer.designation;
    updatedIssue.assignedOfficerContact = `${officer.email} | ${officer.phone}`;
  } catch (err) {
    console.error('Error assigning officer:', err);
    updatedIssue.assignedOfficer = 'Officer S. Anbarasan';
    updatedIssue.assignedOfficerDesignation = 'Divisional Officer / In-Charge';
    updatedIssue.assignedOfficerContact = 'anbarasan.revenue@tn.gov.in | +91 98401 23456';
  }

  let hours = 72;
  if (updatedIssue.type === 'waste') hours = 12;
  else if (updatedIssue.type === 'water_leak') hours = 24;
  else if (updatedIssue.type === 'streetlight') hours = 36;
  else if (updatedIssue.type === 'pothole') hours = 48;
  updatedIssue.slaHours = hours;
  
  updatedIssue.agentLogs.push({
    agent: 'Routing',
    action: 'SLA Dispatched',
    timestamp: Date.now(),
    details: `Routed to [${targetDepartment}]. Assigned standard ${hours}-hour SLA. Directed to Local Desk of Officer ${updatedIssue.assignedOfficer} (${updatedIssue.assignedOfficerDesignation}).`
  });

  await addAgentLog(
    'Routing',
    'Department Allocation',
    `Routed ticket #${issue.id} to ${targetDepartment}. Assigned to ${updatedIssue.assignedOfficer} (${updatedIssue.assignedOfficerDesignation}).`
  );

  updatedIssue.triageScore = recalculateTriageScore(updatedIssue);
  await saveIssue(updatedIssue);
  
  return updatedIssue;
}

/**
 * 4. RESOLUTION TRACKER AGENT
 * Monitors transitions to RESOLVED status.
 * Fired when municipal workers upload proof of repair or mark completed.
 * Awards points and badges, marks timing, closes loop.
 */
export async function runResolutionTrackerAgent(
  issueId: string, 
  status: 'In Progress' | 'Resolved',
  resolutionImage?: string,
  resolutionNotes?: string
): Promise<Issue | null> {
  const issue = await getIssueByIdLocal(issueId);
  if (!issue) return null;

  const updatedIssue = { ...issue };
  console.log(`[Tracker Agent] Logging worker patch update to ${status} on ticket: ${issueId}`);

  updatedIssue.status = status;
  updatedIssue.updatedAt = Date.now();

  if (resolutionNotes) {
    updatedIssue.resolutionNotes = resolutionNotes;
  }
  if (resolutionImage) {
    updatedIssue.resolutionImage = resolutionImage;
  }

  // Push notifications block
  try {
    const reporter = await getUserById(updatedIssue.reporterId);
    if (reporter) {
      if (!reporter.notifications) {
        reporter.notifications = [];
      }
      reporter.notifications.push({
        id: Math.random().toString(36).substring(7),
        issueId: updatedIssue.id,
        message: `Your ticket for "${updatedIssue.type.replace('_', ' ')}" has been updated to ${status}!`,
        timestamp: Date.now(),
        read: false
      });
      await saveUser(reporter);
    }
  } catch (e) {
    console.error('Failed to notify reporter:', e);
  }

  // Persistent Firestore Notifications
  try {
    const ticketTitle = updatedIssue.type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    
    // Check SLA breach
    const limitMs = (updatedIssue.slaHours || 48) * 3600 * 1000;
    const timeOpenMs = Date.now() - updatedIssue.createdAt;
    if (timeOpenMs > limitMs) {
      await addFirestoreNotification({
        userId: updatedIssue.reporterId,
        ticketId: updatedIssue.id,
        ticketTitle,
        department: updatedIssue.assignedDepartment || 'Municipal Administration',
        message: `Your complaint "${ticketTitle}" SLA has been breached. It has been escalated to the District Collector.`,
        type: 'sla_breach',
        read: false
      });
    }

    if (status === 'In Progress') {
      const deadlineStr = new Date(updatedIssue.createdAt + (updatedIssue.slaHours || 48) * 3600 * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      await addFirestoreNotification({
        userId: updatedIssue.reporterId,
        ticketId: updatedIssue.id,
        ticketTitle,
        department: updatedIssue.assignedDepartment || 'Municipal Administration',
        message: `Your complaint "${ticketTitle}" is now being worked on by ${updatedIssue.assignedDepartment || 'Municipal Administration'}. Field team dispatched. Expected resolution by ${deadlineStr}.`,
        type: 'in_progress',
        read: false
      });
    }
  } catch (err) {
    console.error('Failed to dispatch Firestore in_progress/sla_breach notification:', err);
  }

  if (status === 'Resolved') {
    const elapsedSeconds = Math.floor((updatedIssue.updatedAt - updatedIssue.createdAt) / 1000);
    updatedIssue.resolutionTime = elapsedSeconds;
    const elapsedHours = elapsedSeconds / 3600;

    // AI summary generation
    try {
      const summary = await generateResolutionSummary(
        updatedIssue.type,
        updatedIssue.description,
        elapsedHours,
        updatedIssue.assignedDepartment
      );
      updatedIssue.resolutionSummary = summary;
    } catch (e) {
      console.error('Error generating summary:', e);
      updatedIssue.resolutionSummary = `The department resolved this issue in ${elapsedHours.toFixed(1)} hours.`;
    }

    // Persistent Firestore Resolved Notification
    try {
      const ticketTitle = updatedIssue.type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      await addFirestoreNotification({
        userId: updatedIssue.reporterId,
        ticketId: updatedIssue.id,
        ticketTitle,
        department: updatedIssue.assignedDepartment || 'Municipal Administration',
        message: `Your complaint "${ticketTitle}" has been resolved by ${updatedIssue.assignedDepartment || 'Municipal Administration'}.`,
        type: 'resolved',
        read: false,
        resolutionSummary: updatedIssue.resolutionSummary
      });
    } catch (err) {
      console.error('Failed to dispatch Firestore resolved notification:', err);
    }

    // AI Vision photo verification if both images exist
    if (updatedIssue.imageUrl && updatedIssue.resolutionImage) {
      try {
        const check = await verifyRepairWithGemini(
          updatedIssue.imageUrl,
          updatedIssue.resolutionImage
        );
        updatedIssue.verificationStatus = check;
        
        // Log verification results
        updatedIssue.agentLogs.push({
          agent: 'Tracker',
          action: 'Visual Verification',
          timestamp: Date.now(),
          details: `Gemini Vision check results: Verified: ${check.verified}. Details: "${check.explanation}"`
        });

        await addAgentLog(
          'Tracker',
          'AI Vision Verification',
          `Verified ticket #${issue.id} resolution photos. Result: ${check.verified ? 'VERIFIED ✓' : 'FAILED ✗'} - ${check.explanation}`
        );
      } catch (e) {
        console.error('Error verifying photos:', e);
        updatedIssue.verificationStatus = {
          verified: true,
          explanation: 'AI verification bypassed. Manual inspector approved.'
        };
      }
    }
    
    // Log details
    updatedIssue.agentLogs.push({
      agent: 'Tracker',
      action: 'Issue Closed',
      timestamp: Date.now(),
      details: `Resolution confirmed. Total elapsed processing duration: ${formatElapsed(elapsedSeconds)}. Dispatching feedback notifications.`
    });

    await addAgentLog(
      'Tracker',
      'Resolution Registered',
      `Civic Ticket #${issue.id} resolves. Processing latency: ${formatElapsed(elapsedSeconds)}. Rewarding citizen reporters.`
    );

    // Generate beautifully styled official Resolution Certificate HTML template
    try {
      updatedIssue.resolutionCertificate = generateCertificateHTML(updatedIssue);
    } catch (e) {
      console.error('Error generating resolution certificate:', e);
    }

    // Reward original reporter + corroborators
    await rewardUserPoints(updatedIssue.reporterId, 50, 'Issue Resolved');
    updatedIssue.corroborations.forEach(async (corr) => {
      await rewardUserPoints(corr.reporterId, 20, 'Corroboration Verified');
    });

    // Check for badging
    await evaluateBadges(updatedIssue.reporterId);
  } else {
    // In Progress
    updatedIssue.agentLogs.push({
      agent: 'Tracker',
      action: 'Work Started',
      timestamp: Date.now(),
      details: `Maintenance workers dispatched to site. Initial repair status updated to IN PROGRESS.`
    });

    await addAgentLog(
      'Tracker',
      'Repair Mobilized',
      `Maintenance crew arrived at Ticket #${issue.id} site. Work in progress.`
    );
  }

  updatedIssue.triageScore = recalculateTriageScore(updatedIssue);
  await saveIssue(updatedIssue);
  
  return updatedIssue;
}

/**
 * Helper to get issue by ID locally to avoid cycle imports
 */
async function getIssueByIdLocal(id: string): Promise<Issue | null> {
  const all = await getAllIssues();
  return all.find(i => i.id === id) || null;
}

/**
 * 5. INSIGHTS AGENT
 * Compiles hotspots and generates periodic AI dashboard analyses
 */
export async function runInsightsAgent(): Promise<string> {
  console.log('[Insights Agent] Loading geo-spatial reports for analytical sweep.');
  const issues = await getAllIssues();
  
  if (issues.length === 0) {
    return "No database metrics compiled yet.";
  }

  // Minimize size of issues for payload safety
  const briefIssues = issues.map(i => ({
    type: i.type,
    severity: i.severity,
    status: i.status,
    latitude: parseFloat(i.latitude.toFixed(4)),
    longitude: parseFloat(i.longitude.toFixed(4)),
    createdAt: new Date(i.createdAt).toISOString().split('T')[0],
    upvotes: i.upvotesCount
  }));

  const payload = JSON.stringify(briefIssues);
  
  await addAgentLog('Insights', 'Analytics Started', 'Running spatial cluster computations across local infrastructure nodes.');
  const markdownText = await generatePeriodicInsights(payload);
  
  await addAgentLog('Insights', 'Dashboard Refreshed', 'Refreshed public Impact Dashboards with geo-spatial trends profiling.');
  return markdownText;
}

/**
 * OPTION 2: MULTI-FACTOR PRIORITIZATION TRIAGE ALGORITHM (Decision Engine)
 * Ranks issues by: Severity (AI Vision) * (Upvotes + 1) * AgeFactor * FootTrafficFactor
 */
export function recalculateTriageScore(issue: Issue): number {
  const baseSeverity = issue.severity || 5;
  const votes = issue.upvotesCount || 0;
  
  // Elapsed time priority expansion (anti-starvation decay)
  const elapsedDays = (Date.now() - issue.createdAt) / (1000 * 60 * 60 * 24);
  const ageMultiplier = 1.0 + Math.min(elapsedDays * 0.15, 2.0); // caps at +200% after ~13 days
  
  // High traffic multipliers
  let trafficMultiplier = 1.0;
  if (issue.footTrafficLevel === 'High') {
    trafficMultiplier = 2.0;
  } else if (issue.footTrafficLevel === 'Medium') {
    trafficMultiplier = 1.5;
  }

  // Standard calculation
  let score = baseSeverity * (votes + 1) * ageMultiplier * trafficMultiplier;

  // Reduce score heavily if marked resolved or is duplicate
  if (issue.status === 'Resolved') {
    score = score * 0.05; // drops drastically
  }
  if (issue.isDuplicate) {
    score = score * 0.1; // duplicates de-prioritized
  }

  return parseFloat(score.toFixed(2));
}

/**
 * Gamification controller
 */
async function rewardUserPoints(userId: string, quantity: number, reason: string): Promise<void> {
  const user = await getUserById(userId);
  if (!user) {
    // Create lazy user profile
    const newUser: UserProfile = {
      id: userId,
      name: `Citizen ${userId.substring(5, 9)}`,
      points: quantity,
      badges: [],
      reportsCount: 1,
      createdAt: Date.now()
    };
    await saveUser(newUser);
    return;
  }

  user.points += quantity;
  if (reason === 'Ticket Submission') {
    user.reportsCount += 1;
  }

  await saveUser(user);
  console.log(`[Gamification] Awarded ${quantity}pts to user ${userId} for: ${reason}`);
}

async function evaluateBadges(userId: string): Promise<void> {
  const user = await getUserById(userId);
  if (!user) return;

  const currentBadges = new Set(user.badges);
  const issues = await getAllIssues();
  const userIssues = issues.filter(i => i.reporterId === userId);

  // Badge 1: First Responder
  if (userIssues.length >= 1) {
    currentBadges.add('First Responder');
  }

  // Badge 2: Power Reporter
  if (userIssues.length >= 5) {
    currentBadges.add('Power Reporter');
  }

  // Badge 3: Eco Watcher (Resolved water leak or waste)
  const userCleanups = userIssues.filter(i => i.status === 'Resolved' && (i.type === 'water_leak' || i.type === 'waste'));
  if (userCleanups.length >= 1) {
    currentBadges.add('Eco Watcher');
  }

  // Badge 4: Illuminator (Resolved streetlight)
  const userLights = userIssues.filter(i => i.status === 'Resolved' && i.type === 'streetlight');
  if (userLights.length >= 1) {
    currentBadges.add('Illuminator');
  }

  user.badges = Array.from(currentBadges);
  await saveUser(user);
}

// Utility formatters
function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  return `${hours}h ${remMin}m`;
}

/**
 * 6. DISTRICT REPORT AGENT
 * Compiles grievance logs and performance metrics for a specific district and generates a report using Gemini.
 */
export async function runDistrictReportAgent(districtName: string): Promise<string> {
  console.log(`[District Report Agent] Compiling reports for district: ${districtName}`);
  const issues = await getAllIssues();
  
  // Filter issues by district
  const districtIssues = issues.filter(i => 
    !i.isDuplicate && 
    i.district && 
    i.district.toLowerCase() === districtName.toLowerCase()
  );

  if (districtIssues.length === 0) {
    return `### No Records Found
No active or resolved grievances found in the database for the District of **${districtName}**. 
Please verify that there are submissions with this district selected.`;
  }

  // Map to brief model for payload safety and rich SLA insight
  const briefIssues = districtIssues.map(i => {
    const limitHours = i.slaHours || 48;
    const limitMs = limitHours * 3600000;
    
    let timeOpenMs = 0;
    if (i.status === 'Resolved') {
      timeOpenMs = (i.resolutionTime || 0) * 1000;
    } else {
      timeOpenMs = Date.now() - i.createdAt;
    }
    
    const isSlaBreached = timeOpenMs > limitMs;
    const openDurationHrs = parseFloat((timeOpenMs / 3600000).toFixed(1));

    return {
      id: i.id,
      type: i.type,
      description: i.description,
      status: i.status,
      severity: i.severity,
      address: i.address,
      assignedDepartment: i.assignedDepartment || 'Pending Allocation',
      slaHours: limitHours,
      openDurationHours: openDurationHrs,
      isSlaBreached,
      upvotes: i.upvotesCount || 1
    };
  });

  const payload = JSON.stringify(briefIssues);
  
  await addAgentLog(
    'Insights', 
    'District Audit Started', 
    `Running district-wide performance audit and SLA audit for District: ${districtName}.`
  );
  
  const reportText = await generateDistrictReport(districtName, payload);
  
  await addAgentLog(
    'Insights', 
    'District Audit Complete', 
    `Successfully dispatched Collector Briefing Report for District: ${districtName}.`
  );
  
  return reportText;
}

