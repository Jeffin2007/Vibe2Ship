/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { 
  getAllIssues, 
  getIssueById, 
  saveIssue, 
  getAllUsers, 
  getUserById, 
  saveUser, 
  getGlobalAgentLogs,
  addAgentLog,
  initializeDatabase,
  resetDatabaseSeed
} from './src/lib/db.ts';
import { 
  runIntakeAgent, 
  runValidationAgent, 
  runResolutionTrackerAgent, 
  runInsightsAgent, 
  recalculateTriageScore,
  runDistrictReportAgent
} from './src/lib/agents.ts';
import { answerCitizenQuery, generatePetitionLetter, lastGeminiStatus } from './src/lib/gemini.ts';
import { getOfficerForLocation } from './src/lib/officers.ts';


const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Lazy initialize database at application boot
initializeDatabase();

// Setup body parsers with generous limits to accept base64 photo uploads from mobile
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ limit: '15mb', extended: true }));

// ==========================================
// CIVIC HERO SYSTEM REST API ENDPOINTS
// ==========================================

// 1. Healthcheck / Core API Probe
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', framework: 'Express Full-Stack', uptime: process.uptime() });
});

// Gemini AI Status / Healthy or Stale Ping Probe
app.get('/api/gemini/health', (req, res) => {
  res.json({ status: lastGeminiStatus });
});

// Admin endpoint to re-seed / reset all data with x-seed-key protection
app.post('/api/admin/reset-seed', async (req, res) => {
  try {
    if (req.headers['x-seed-key'] !== 'igrs-demo-2026') {
      return res.status(403).json({ error: 'Forbidden. Invalid or missing x-seed-key header.' });
    }
    await resetDatabaseSeed();
    res.json({ success: true, message: 'All systems re-seeded and logs recalibrated successfully.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Query All Issues
app.get('/api/issues', async (req, res) => {
  try {
    const issues = await getAllIssues();
    res.json(issues);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Get Single Issue Details
app.get('/api/issues/:id', async (req, res) => {
  try {
    const issue = await getIssueById(req.params.id);
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }
    res.json(issue);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Report New Issue (Involves Intake Agent Pipeline)
app.post('/api/issues', async (req, res) => {
  try {
    const { 
      description, 
      latitude, 
      longitude, 
      address, 
      reporterId, 
      reporterName, 
      image, 
      footTrafficLevel,
      state,
      district,
      taluk,
      town,
      primaryDepartment,
      subDepartment,
      issueCategory,
      slaHours
    } = req.body;
    
    if (!description || !reporterId) {
      return res.status(400).json({ error: 'Description and Reporter identity are required' });
    }

    const partialIssue = {
      description,
      latitude: latitude ? parseFloat(latitude) : 37.7749,
      longitude: longitude ? parseFloat(longitude) : -122.4194,
      address: address || '',
      reporterId,
      reporterName: reporterName || "Anonymous Resident",
      footTrafficLevel: footTrafficLevel || 'Medium',
      // Store cascading location fields
      state: state || undefined,
      district: district || undefined,
      taluk: taluk || undefined,
      town: town || undefined,
      // Store department hierarchy
      primaryDepartment: primaryDepartment || undefined,
      subDepartment: subDepartment || undefined,
      issueCategory: issueCategory || undefined,
      type: issueCategory || 'infrastructure_damage', // Map category id to issue type
      slaHours: slaHours ? parseInt(slaHours) : undefined
    };

    // Runs AI intake agent + auto-escalates to validation
    const processedIssue = await runIntakeAgent(partialIssue as any, image);
    res.status(201).json(processedIssue);
  } catch (err: any) {
    console.error('Core Report Submission failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// 5. Upvote Issue (With voter deduplication & multi-factor triage recalculation)
app.post('/api/issues/:id/vote', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'User unique registration identifier required to deduplicate votes' });
    }

    const issue = await getIssueById(req.params.id);
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    if (issue.upvotedBy && issue.upvotedBy.includes(userId)) {
      return res.status(400).json({ error: 'You have already verified this incident report' });
    }

    // Record vote
    issue.upvotedBy = issue.upvotedBy || [];
    issue.upvotedBy.push(userId);
    issue.upvotesCount = issue.upvotedBy.length;
    issue.updatedAt = Date.now();

    // Trigger validation agent processing
    const updatedIssue = await runValidationAgent(issue);
    res.json(updatedIssue);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5.5. Retrieve single issue details (no-login required public view)
app.get('/api/issues/:id', async (req, res) => {
  try {
    const issue = await getIssueById(req.params.id);
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }
    res.json(issue);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5.8. Draft formal petition letter with Google AI
app.post('/api/issues/:id/draft-letter', async (req, res) => {
  try {
    const issue = await getIssueById(req.params.id);
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const letter = await generatePetitionLetter(
      issue.type,
      issue.description,
      issue.assignedDepartment || 'Municipal Maintenance Dept',
      issue.address || 'Reported Location',
      issue.reporterName || 'Concerned Citizen'
    );

    res.json({ letter });
  } catch (err: any) {
    console.error('Draft letter endpoint failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// 6. Submit Photo Corroboration / Witness Evidence
app.post('/api/issues/:id/corroborate', async (req, res) => {
  try {
    const { id } = req.params;
    const { reporterId, reporterName, image, note } = req.body;

    if (!reporterId || !image) {
      return res.status(400).json({ error: 'Reporter ID and image raw data are required for verification corroboration' });
    }

    const issue = await getIssueById(id);
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const newCorroboration = {
      id: `corr-${Date.now()}`,
      reporterId,
      reporterName: reporterName || 'Anonymous Witness',
      imageUrl: image,
      timestamp: Date.now(),
      note: note || ''
    };

    issue.corroborations = issue.corroborations || [];
    issue.corroborations.push(newCorroboration);
    issue.updatedAt = Date.now();

    // Trigger Validation Agent (adds corroborating triggers)
    issue.agentLogs = issue.agentLogs || [];
    issue.agentLogs.push({
      agent: 'Validation',
      action: 'Corroboration Received',
      timestamp: Date.now(),
      details: `${reporterName} added witness photo evidence: "${note || 'No description provided'}"`
    });

    const updatedIssue = await runValidationAgent(issue);
    res.json(updatedIssue);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Municipal Update Endpoint (Changes issue status to In Progress / Resolved)
app.post('/api/issues/:id/action', async (req, res) => {
  try {
    const { status, resolutionImage, resolutionNotes } = req.body;
    if (status !== 'In Progress' && status !== 'Resolved') {
      return res.status(400).json({ error: 'Invalid operation. Direct worker status updates bounded to In Progress or Resolved' });
    }

    const updated = await runResolutionTrackerAgent(req.params.id, status, resolutionImage, resolutionNotes);
    if (!updated) {
      return res.status(404).json({ error: 'Issue not found' });
    }
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Retrieve User Profile or Register Lazy Profile
app.post('/api/users/profile', async (req, res) => {
  try {
    const { userId, name } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    let profile = await getUserById(userId);
    if (!profile) {
      profile = {
        id: userId,
        name: name || `Resident ${userId.substring(5, 9)}`,
        points: 0,
        badges: ['Active Citizen'],
        reportsCount: 0,
        createdAt: Date.now()
      };
      await saveUser(profile);
    }
    res.json(profile);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Clear / Mark all notifications as read for a user
app.post('/api/users/:userId/notifications/read', async (req, res) => {
  try {
    const { userId } = req.params;
    const profile = await getUserById(userId);
    if (!profile) {
      return res.status(404).json({ error: 'User profile not found' });
    }
    if (profile.notifications) {
      profile.notifications = profile.notifications.map(n => ({ ...n, read: true }));
    }
    await saveUser(profile);
    res.json(profile);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 9. Fetch Consolidated App leaderboard for gamification UI
app.get('/api/users/leaderboard', async (req, res) => {
  try {
    const users = await getAllUsers();
    const sorted = users.sort((a,b) => b.points - a.points).slice(0, 10);
    res.json(sorted);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Fetch Live Agent Activity Log Streams
app.get('/api/agent-logs', async (req, res) => {
  try {
    const logs = await getGlobalAgentLogs();
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// DYNAMIC GEOGRAPHIC & OFFICER DIRECTORY ENDPOINTS
// ==========================================

// 11. Particular Officer Lookup Endpoint
app.get('/api/locations/officer', (req, res) => {
  try {
    const { state, district, department } = req.query;
    const officer = getOfficerForLocation(
      (state as string) || 'Tamil Nadu',
      (district as string) || 'Chennai',
      (department as string) || 'Municipal Administration & Water Supply (MAWS)'
    );
    res.json(officer);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 12. India Pincode Dynamic Autocomplete API (Proxied for CORS safety)
app.get('/api/external/pincode/:pincode', async (req, res) => {
  try {
    const { pincode } = req.params;
    if (!/^\d{6}$/.test(pincode)) {
      return res.status(400).json({ error: 'Pincode must be exactly 6 numerical digits' });
    }

    const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
    if (!response.ok) {
      throw new Error(`Postal API responded with status: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    console.error(`Pincode lookup failed, returning standard structured fallback:`, err);
    // Hardcoded highly functional fallback based on common Indian pincodes if external network is down
    const code = req.params.pincode;
    let fallbackData = [{
      "Message": "Service offline. Internal fallback active.",
      "Status": "Success",
      "PostOffice": [{
        "Name": "Mylapore",
        "Block": "Mylapore",
        "District": "Chennai",
        "State": "Tamil Nadu",
        "Pincode": code
      }]
    }];

    if (code.startsWith('560')) {
      fallbackData[0].PostOffice[0] = {
        "Name": "Jayanagar",
        "Block": "Bengaluru South",
        "District": "Bengaluru Urban",
        "State": "Karnataka",
        "Pincode": code
      };
    } else if (code.startsWith('695')) {
      fallbackData[0].PostOffice[0] = {
        "Name": "Pattom",
        "Block": "Thiruvananthapuram",
        "District": "Thiruvananthapuram",
        "State": "Kerala",
        "Pincode": code
      };
    } else if (code.startsWith('641')) {
      fallbackData[0].PostOffice[0] = {
        "Name": "Ganapathy",
        "Block": "Coimbatore North",
        "District": "Coimbatore",
        "State": "Tamil Nadu",
        "Pincode": code
      };
    }

    res.json(fallbackData);
  }
});

// 13. Dynamic Indian States API (Co-WIN Proxy with resilient local fallbacks)
app.get('/api/external/states', async (req, res) => {
  try {
    const response = await fetch('https://cdn-api.co-vin.in/api/v2/admin/location/states', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });
    if (!response.ok) {
      throw new Error(`Co-WIN States API failed: ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    console.warn(`States API fetching failed, serving elegant geographical fallback:`, err);
    res.json({
      states: [
        { state_id: 31, state_name: "Tamil Nadu" },
        { state_id: 16, state_name: "Karnataka" },
        { state_id: 17, state_name: "Kerala" },
        { state_id: 21, state_name: "Maharashtra" },
        { state_id: 2, state_name: "Andhra Pradesh" },
        { state_id: 32, state_name: "Telangana" },
        { state_id: 9, state_name: "Delhi" }
      ],
      ttl: 3600
    });
  }
});

// 14. Dynamic Indian Districts API (Co-WIN Proxy with robust taxonomical backups)
app.get('/api/external/districts/:stateId', async (req, res) => {
  try {
    const { stateId } = req.params;
    const response = await fetch(`https://cdn-api.co-vin.in/api/v2/admin/location/districts/${stateId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });
    if (!response.ok) {
      throw new Error(`Co-WIN Districts API failed: ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err: any) {
    console.warn(`Districts API failed for stateId ${req.params.stateId}, serving curated backup:`, err);
    const sid = parseInt(req.params.stateId);
    let districts: any[] = [];

    // Map common Indian state IDs to realistic district entities
    if (sid === 31 || sid === 0) { // Tamil Nadu fallback
      districts = [
        { district_id: 571, district_name: "Chennai" },
        { district_id: 572, district_name: "Coimbatore" },
        { district_id: 573, district_name: "Madurai" },
        { district_id: 574, district_name: "Tiruchirappalli" },
        { district_id: 575, district_name: "Salem" },
        { district_id: 576, district_name: "Erode" },
        { district_id: 577, district_name: "Vellore" }
      ];
    } else if (sid === 16) { // Karnataka fallback
      districts = [
        { district_id: 294, district_name: "BBMP (Bengaluru)" },
        { district_id: 265, district_name: "Bengaluru Urban" },
        { district_id: 266, district_name: "Mysore" },
        { district_id: 267, district_name: "Mangalore" },
        { district_id: 268, district_name: "Belgaum" }
      ];
    } else if (sid === 17) { // Kerala fallback
      districts = [
        { district_id: 296, district_name: "Thiruvananthapuram" },
        { district_id: 297, district_name: "Kochi (Ernakulam)" },
        { district_id: 298, district_name: "Kozhikode" },
        { district_id: 299, district_name: "Thrissur" }
      ];
    } else {
      districts = [
        { district_id: 101, district_name: "Central Zone" },
        { district_id: 102, district_name: "North Division" },
        { district_id: 103, district_name: "South Circle" }
      ];
    }

    res.json({ districts });
  }
});

// 11. Custom Real-Time Geo Clustering Hotspot Computation & Analytics Engine
app.get('/api/stats', async (req, res) => {
  try {
    const issues = await getAllIssues();
    
    const totalReported = issues.length;
    const resolvedIssues = issues.filter(i => i.status === 'Resolved');
    const totalResolved = resolvedIssues.length;

    // Avg resolution duration
    let avgResolutionTime = 0;
    if (totalResolved > 0) {
      const sumSeconds = resolvedIssues.reduce((acc, curr) => acc + (curr.resolutionTime || 0), 0);
      avgResolutionTime = parseFloat(((sumSeconds / totalResolved) / 3600).toFixed(1)); // in hours
    }

    // Category distribution
    const categoryBreakdown: Record<string, number> = {
      pothole: 0,
      water_leak: 0,
      streetlight: 0,
      waste: 0,
      infrastructure_damage: 0
    };
    issues.forEach(i => {
      if (categoryBreakdown[i.type] !== undefined) {
        categoryBreakdown[i.type]++;
      }
    });

    // Department operations performance
    const deptPerf: Record<string, { assigned: number; resolved: number; avgTime: number }> = {};
    issues.forEach(i => {
      const dept = i.assignedDepartment;
      if (dept && dept !== 'Pending Allocation') {
        if (!deptPerf[dept]) {
          deptPerf[dept] = { assigned: 0, resolved: 0, avgTime: 0 };
        }
        deptPerf[dept].assigned++;
        if (i.status === 'Resolved') {
          deptPerf[dept].resolved++;
        }
      }
    });

    // Fast geo-cluster search to discover genuine community Hotspots
    const hotspots: any[] = [];
    const thresholdMeters = 200; // cluster range

    issues.forEach(issue => {
      if (issue.status === 'Resolved' || issue.isDuplicate) return;

      // Check if coordinate matches an existing hotspot group
      const existing = hotspots.find(h => {
        // Distance check between issue and cluster anchor
        const dx = issue.latitude - h.latitude;
        const dy = issue.longitude - h.longitude;
        const dist = Math.sqrt(dx*dx + dy*dy) * 111000; // rough meters metric
        return dist <= thresholdMeters;
      });

      if (existing) {
        existing.count++;
        if (!existing.types.includes(issue.type)) {
          existing.types.push(issue.type);
        }
      } else {
        hotspots.push({
          latitude: issue.latitude,
          longitude: issue.longitude,
          count: 1,
          types: [issue.type],
          address: issue.address
        });
      }
    });

    // Format hotspots for display
    const formattedHotshots = hotspots
      .filter(h => h.count >= 2) // must have cluster of at least 2 reports nearby!
      .map(h => ({
        latitude: h.latitude,
        longitude: h.longitude,
        count: h.count,
        type: h.types.join(' & '),
        address: h.address,
        radius: Math.min(25 + h.count * 15, 100)
      }));

    res.json({
      totalReported,
      totalResolved,
      avgResolutionTime,
      categoryBreakdown,
      departmentPerformance: deptPerf,
      hotspots: formattedHotshots
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 12. Trigger Periodic Insights Agent Sweep (using Gemini)
app.get('/api/insights', async (req, res) => {
  try {
    const feedback = await runInsightsAgent();
    res.json({ insights: markdownFilter(feedback) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 12b. Generate District Briefing & Performance Audit (using Gemini)
app.post('/api/reports/district', async (req, res) => {
  let district = '';
  try {
    district = req.body.district;
    if (!district) {
      return res.status(400).json({ error: 'District name is required' });
    }
    const report = await runDistrictReportAgent(district);
    res.json({ report });
  } catch (err: any) {
    console.error(`District report endpoint failed for ${district}:`, err);
    res.status(500).json({ error: err.message });
  }
});

// 13. AI Citizen Support Q&A Desk
app.post('/api/support/ask', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query parameter is required' });
    }

    const issues = await getAllIssues();
    const openIssues = issues.filter(i => i.status !== 'Resolved' && !i.isDuplicate);
    const resolvedCount = issues.filter(i => i.status === 'Resolved').length;

    // Compile active tickets into a light context string
    const activeTicketsContext = `Total unresolved tickets currently: ${openIssues.length}. Total resolved historically: ${resolvedCount}.
Unresolved Tickets Details:
${openIssues.map(i => `- Category: ${i.type}, Severity: ${i.severity}, Status: ${i.status}, Assigned: ${i.assignedDepartment}, Address: "${i.address}"`).slice(0, 15).join('\n')}`;

    const answer = await answerCitizenQuery(query, activeTicketsContext);
    res.json({ answer });
  } catch (err: any) {
    console.error('Citizens support endpoint failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// Helper clean-up for JSON-friendly payload markdown filters
function markdownFilter(text: string): string {
  return text;
}

// ==========================================
// STATIC FILES & VITE MIDDLEWARE INTERCEPT
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Civic Server] Live and listening at http://localhost:${PORT}`);
  });
}

startServer();
