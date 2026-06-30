/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Issue, DashboardStats, AgentLog, UserProfile } from './types';
import CivicMap from './components/CivicMap';
import ImpactDashboard from './components/ImpactDashboard';
import TriageHQ from './components/TriageHQ';
import Leaderboard from './components/Leaderboard';
import AgentActivity from './components/AgentActivity';
import CitizenSupport from './components/CitizenSupport';
import GoogleTechDocs from './components/GoogleTechDocs';

// New Modular Subpage Components
import IssueDetailPage from './components/IssueDetailPage';
import MyReportsDashboard from './components/MyReportsDashboard';
import AdminPortal from './components/AdminPortal';
import AgentTicker from './components/AgentTicker';
import DualLogin from './components/DualLogin';

import { CASCADING_LOCATIONS, DEPARTMENTS_TAXONOMY, isIssuePublic } from './lib/locations';
import { compressImage } from './lib/imageCompression';
import { auth, db, signOut, onAuthStateChanged } from './lib/firebaseClient';
import { doc, getDoc, collection, query, where, orderBy, limit, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore';

// Icons

import {
  MapPin,
  Trophy,
  Activity,
  Shield,
  HelpCircle,
  Camera,
  ThumbsUp,
  Share2,
  Calendar,
  AlertTriangle,
  X,
  FileText,
  UploadCloud,
  CheckCircle,
  Play,
  Briefcase,
  Users,
  Clock,
  ExternalLink,
  Copy,
  ChevronRight,
  ShieldCheck,
  Check,
  Building,
  Key,
  Bell,
  Trash2,
  LogOut,
  Sparkles
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'map' | 'dashboard' | 'leaderboard' | 'triage' | 'agents' | 'support' | 'docs'>('map');
  const [currentRoute, setCurrentRoute] = useState<{ path: string; params?: Record<string, string> }>({ path: '/' });
  const [issues, setIssues] = useState<Issue[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stats, setStats] = useState<DashboardStats>({
    totalReported: 0,
    totalResolved: 0,
    avgResolutionTime: 0,
    categoryBreakdown: {},
    departmentPerformance: {},
    hotspots: []
  });
  const [insights, setInsights] = useState<string>('');
  const [agentLogs, setAgentLogs] = useState<AgentLog[]>([]);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [geminiStatus, setGeminiStatus] = useState<'healthy' | 'stale'>('healthy');

  // Status Loaders
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null);
  const [isRefreshingInsights, setIsRefreshingInsights] = useState<boolean>(false);
  const [isTriggeringSLA, setIsTriggeringSLA] = useState<boolean>(false);

  // Modals & Panels
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [corroborateNote, setCorroborateNote] = useState<string>('');
  const [corroborateImage, setCorroborateImage] = useState<string>('');

  // Reporting Form State
  const [reportForm, setReportForm] = useState({
    description: '',
    latitude: 37.7749,
    longitude: -122.4194,
    address: '',
    image: '',
    footTrafficLevel: 'Medium' as 'High' | 'Medium' | 'Low'
  });

  const [mapClickedPin, setMapClickedPin] = useState<{ lat: number; lng: number } | null>(null);
  const [showHotspots, setShowHotspots] = useState<boolean>(false);

  // File drag state
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const corroborationInputRef = useRef<HTMLInputElement>(null);

  // Simulated constant User details
  const simulatedUserId = currentUser?.id || 'user-jeffin';
  const simulatedUserName = currentUser?.name || 'Jeffin Josva';

  // Cascading Location States (Tamil Nadu reference)
  const [formState, setFormState] = useState<string>('Tamil Nadu');
  const [formDistrict, setFormDistrict] = useState<string>('Chennai');
  const [formTaluk, setFormTaluk] = useState<string>('Mylapore');
  const [formTown, setFormTown] = useState<string>('');

  // Online Pincode API States
  const [formPincode, setFormPincode] = useState<string>('');
  const [pincodeStatus, setPincodeStatus] = useState<string>('');
  const [pincodeLoading, setPincodeLoading] = useState<boolean>(false);

  const handlePincodeLookup = async (pincode: string) => {
    if (!/^\d{6}$/.test(pincode)) {
      setPincodeStatus('Pincode must be exactly 6 digits.');
      return;
    }
    setPincodeLoading(true);
    setPincodeStatus('Searching Indian postal databases...');
    try {
      const response = await fetch(`/api/external/pincode/${pincode}`);
      if (!response.ok) throw new Error('API server error');
      const data = await response.json();
      
      if (data && data[0] && data[0].Status === 'Success' && data[0].PostOffice && data[0].PostOffice.length > 0) {
        const po = data[0].PostOffice[0];
        const stateName = po.State;
        const districtName = po.District;
        const talukName = po.Block || po.Name;
        const townName = po.Name;

        setFormState(stateName);
        setFormDistrict(districtName);
        setFormTaluk(talukName);
        setFormTown(townName);

        setPincodeStatus(`Matched ${townName}, ${districtName}, ${stateName} ✓`);
      } else {
        setPincodeStatus('No results found for this PIN code. Please select manually.');
      }
    } catch (err) {
      console.error('Failed to resolve pincode:', err);
      setPincodeStatus('Lookup offline. Please select manually.');
    } finally {
      setPincodeLoading(false);
    }
  };

  // Multi-Level Department & Classification States
  const [formPrimaryDept, setFormPrimaryDept] = useState<string>('Municipal Administration & Water Supply (MAWS)');
  const [formSubDept, setFormSubDept] = useState<string>('Water Supply & Sewerage');
  const [formCategory, setFormCategory] = useState<string>('water_leak');

  const filteredIssues = issues.filter(issue => {
    // 1. Privacy filter: only show private issues if the user is an official OR is the complainant of that issue
    const isPublic = isIssuePublic(issue.issueCategory || issue.type);
    const isAuthorized = isPublic || 
      currentUser?.role === 'official' || 
      issue.reporterId === simulatedUserId ||
      (currentUser?.id && issue.reporterId === currentUser.id);

    if (!isAuthorized) return false;

    // 2. Category & search filters
    const matchesCategory = categoryFilter === 'all' || issue.type === categoryFilter;
    const matchesSearch = searchQuery.trim() === '' || 
      issue.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (issue.address && issue.address.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname;
      if (path.startsWith('/issue/')) {
        const id = path.split('/issue/')[1];
        setCurrentRoute({ path: '/issue/:id', params: { id } });
      } else if (path === '/my-reports') {
        setCurrentRoute({ path: '/my-reports' });
      } else if (path === '/admin') {
        setCurrentRoute({ path: '/admin' });
      } else if (path === '/login') {
        setCurrentRoute({ path: '/login' });
      } else {
        setCurrentRoute({ path: '/' });
      }
    };

    handleLocationChange();
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  const navigate = (path: string) => {
    window.history.pushState(null, '', path);
    window.dispatchEvent(new Event('popstate'));
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.warn('Firebase Auth signOut failed:', e);
    }
    setCurrentUser(null);
    localStorage.removeItem('civic_user');
    localStorage.setItem('deliberate_logout', 'true');
    setToastMsg('Logged out successfully');
    setTimeout(() => setToastMsg(''), 4000);
    navigate('/');
  };

  useEffect(() => {
    const isLoggedOut = localStorage.getItem('deliberate_logout') === 'true';

    if (isLoggedOut) {
      setCurrentUser(null);
      localStorage.removeItem('civic_user');
    } else {
      const cachedUserStr = localStorage.getItem('civic_user');
      if (cachedUserStr) {
        try {
          const cached = JSON.parse(cachedUserStr);
          if (cached) {
            setCurrentUser(cached);
          }
        } catch (e) {
          localStorage.removeItem('civic_user');
        }
      }
    }

    // Set up Firebase Auth state change listener for officials
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      const isLoggedOutCheck = localStorage.getItem('deliberate_logout') === 'true';
      if (isLoggedOutCheck) {
        setCurrentUser(null);
        return;
      }

      if (firebaseUser) {
        const email = firebaseUser.email || '';
        if (email.endsWith('@tnega.org') || email.endsWith('@tn.gov.in') || email.endsWith('@gmail.com')) {
          try {
            const userDocSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
            if (userDocSnap.exists()) {
              const profile = userDocSnap.data() as UserProfile;
              profile.role = 'official';
              setCurrentUser(profile);
              localStorage.setItem('civic_user', JSON.stringify(profile));
            }
          } catch (err) {
            console.error('Error loading verified official profile:', err);
          }
        }
      } else {
        // Firebase Auth is signed out. If the cached user is an official, clear session state.
        const cachedUser = localStorage.getItem('civic_user');
        if (cachedUser) {
          try {
            const parsed = JSON.parse(cachedUser);
            if (parsed.role === 'official') {
              setCurrentUser(null);
              localStorage.removeItem('civic_user');
            }
          } catch (e) {
            console.warn('Error parsing cached user on auth state change:', e);
          }
        }
      }
    });

    // Fetch initial setup
    refreshData();
    
    // Auto sync logs and reports every 10 seconds to make the real-time agent system alive!
    const interval = setInterval(() => {
      syncBacklog();
    }, 10000);

    return () => {
      clearInterval(interval);
      unsubscribeAuth();
    };
  }, []);

  const formatTimeAgo = (timestamp: any): string => {
    if (!timestamp) return 'Just now';
    let ms = 0;
    if (typeof timestamp === 'number') {
      ms = timestamp;
    } else if (timestamp.toDate && typeof timestamp.toDate === 'function') {
      ms = timestamp.toDate().getTime();
    } else if (timestamp.seconds) {
      ms = timestamp.seconds * 1000;
    } else {
      ms = new Date(timestamp).getTime();
    }
    const diff = Date.now() - ms;
    const secs = Math.floor(diff / 1000);
    if (secs < 60) return 'Just now';
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  // Real-time Firestore Notification Listener for the logged-in citizen
  useEffect(() => {
    if (!currentUser?.id) {
      setNotifications([]);
      return;
    }

    try {
      const q = query(
        collection(db, 'notifications'),
        where('userId', '==', currentUser.id),
        orderBy('timestamp', 'desc'),
        limit(15)
      );

      const unsubscribeNotifications = onSnapshot(q, (snapshot) => {
        const fetched = snapshot.docs.map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        }));
        setNotifications(fetched);
      }, (err) => {
        console.warn('Notifications onSnapshot error:', err);
      });

      return () => {
        unsubscribeNotifications();
      };
    } catch (e) {
      console.error('Failed to initialize notifications onSnapshot listener:', e);
    }
  }, [currentUser?.id]);

  // Poll Gemini AI status
  useEffect(() => {
    const fetchGeminiHealth = async () => {
      try {
        const res = await fetch('/api/gemini/health');
        if (res.ok) {
          const data = await res.json();
          setGeminiStatus(data.status || 'healthy');
        }
      } catch (err) {
        console.warn('Failed to fetch Gemini status:', err);
      }
    };
    fetchGeminiHealth();
    const interval = setInterval(fetchGeminiHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  const refreshData = async () => {
    setIsLoading(true);
    await syncBacklog();
    setIsLoading(false);
  };

  const syncBacklog = async () => {
    try {
      const [issuesRes, statsRes, logsRes, usersRes] = await Promise.all([
        fetch('/api/issues'),
        fetch('/api/stats'),
        fetch('/api/agent-logs'),
        fetch('/api/users/leaderboard')
      ]);

      const [issuesData, statsData, logsData, usersData] = await Promise.all([
        issuesRes.json(),
        statsRes.json(),
        logsRes.json(),
        usersRes.json()
      ]);

      setIssues(issuesData);
      setStats(statsData);
      setAgentLogs(logsData);
      setUsers(usersData);

      // Keep active selected issue in sync
      if (selectedIssue) {
        const found = issuesData.find((i: Issue) => i.id === selectedIssue.id);
        if (found) setSelectedIssue(found);
      }

      // Sync active simulation user profile with the server to pull latest badges and citizen notifications
      if (currentUser) {
        try {
          const userProfileRes = await fetch('/api/users/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id, name: currentUser.name })
          });
          if (userProfileRes.ok) {
            const profileData = await userProfileRes.json();
            setCurrentUser(prev => {
              if (!prev) return null;
              if (prev.role === 'official') {
                return prev;
              }
              const merged = { ...prev, ...profileData, role: prev.role };
              localStorage.setItem('civic_user', JSON.stringify(merged));
              return merged;
            });
          }
        } catch (err) {
          console.warn('Failed to sync user profile:', err);
        }
      }

    } catch (err) {
      console.error('Data synchronization issue:', err);
    }
  };

  const handleMarkNotificationsAsRead = async () => {
    if (!currentUser?.id) return;
    try {
      // Offline/array fallback compatibility
      try {
        await fetch(`/api/users/${currentUser.id}/notifications/read`, { method: 'POST' });
      } catch (e) {}

      // Batch update unread notifications in Firestore
      const unreadNotifications = notifications.filter(n => !n.read);
      if (unreadNotifications.length > 0) {
        const batch = writeBatch(db);
        unreadNotifications.forEach(notification => {
          const docRef = doc(db, 'notifications', notification.id);
          batch.update(docRef, { read: true });
        });
        await batch.commit();
      }
    } catch (err) {
      console.error('Failed to mark notifications as read in Firestore:', err);
    }
  };

  // Convert File to Base64 String format with client-side image compression
  const handleFileConvert = async (file: File, target: 'report' | 'corroborate') => {
    try {
      const compressedBase64 = await compressImage(file);
      if (target === 'report') {
        setReportForm(prev => ({ ...prev, image: compressedBase64 }));
      } else {
        setCorroborateImage(compressedBase64);
      }
    } catch (err) {
      console.error('Error compressing image:', err);
      // Fallback to reading raw base64 if compression fails
      const reader = new FileReader();
      reader.onloadend = () => {
        if (target === 'report') {
          setReportForm(prev => ({ ...prev, image: reader.result as string }));
        } else {
          setCorroborateImage(reader.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = () => {
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent, target: 'report' | 'corroborate') => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileConvert(e.dataTransfer.files[0], target);
    }
  };

  const handleStateChange = (stateName: string) => {
    setFormState(stateName);
    const stateObj = CASCADING_LOCATIONS.find(s => s.name === stateName);
    const firstDistrict = stateObj?.districts[0]?.name || '';
    setFormDistrict(firstDistrict);
    
    const distObj = stateObj?.districts[0];
    const firstTaluk = distObj?.taluks[0]?.name || '';
    setFormTaluk(firstTaluk);

    const talukObj = distObj?.taluks[0];
    const firstTown = talukObj?.towns[0] || '';
    setFormTown(firstTown);
  };

  const handleDistrictChange = (distName: string) => {
    setFormDistrict(distName);
    const stateObj = CASCADING_LOCATIONS.find(s => s.name === formState);
    const distObj = stateObj?.districts.find(d => d.name === distName);
    const firstTaluk = distObj?.taluks[0]?.name || '';
    setFormTaluk(firstTaluk);

    const talukObj = distObj?.taluks[0];
    const firstTown = talukObj?.towns[0] || '';
    setFormTown(firstTown);
  };

  const handleTalukChange = (talukName: string) => {
    setFormTaluk(talukName);
    const stateObj = CASCADING_LOCATIONS.find(s => s.name === formState);
    const distObj = stateObj?.districts.find(d => d.name === formDistrict);
    const talukObj = distObj?.taluks.find(t => t.name === talukName);
    const firstTown = talukObj?.towns[0] || '';
    setFormTown(firstTown);
  };

  const handlePrimaryDeptChange = (deptName: string) => {
    setFormPrimaryDept(deptName);
    const deptObj = DEPARTMENTS_TAXONOMY.find(d => d.name === deptName);
    const firstSub = deptObj?.subDepartments[0]?.name || '';
    setFormSubDept(firstSub);

    const firstCat = deptObj?.subDepartments[0]?.categories[0]?.id || '';
    setFormCategory(firstCat);
  };

  const handleSubDeptChange = (subName: string) => {
    setFormSubDept(subName);
    const deptObj = DEPARTMENTS_TAXONOMY.find(d => d.name === formPrimaryDept);
    const subObj = deptObj?.subDepartments.find(s => s.name === subName);
    const firstCat = subObj?.categories[0]?.id || '';
    setFormCategory(firstCat);
  };

  // 3-Taps Report Submission controller
  const handleNewReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.description) return;

    setIsSubmitting(true);
    try {
      // Find matching category to determine typical SLA hours
      let finalSlaHours = 48;
      const primary = DEPARTMENTS_TAXONOMY.find(d => d.name === formPrimaryDept);
      if (primary) {
        const sub = primary.subDepartments.find(s => s.name === formSubDept);
        if (sub) {
          const cat = sub.categories.find(c => c.id === formCategory);
          if (cat) {
            finalSlaHours = cat.typicalSlaHours;
          }
        }
      }

      const res = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: reportForm.description,
          latitude: reportForm.latitude,
          longitude: reportForm.longitude,
          address: reportForm.address,
          image: reportForm.image,
          footTrafficLevel: reportForm.footTrafficLevel,
          reporterId: simulatedUserId,
          reporterName: simulatedUserName,
          state: formState,
          district: formDistrict,
          taluk: formTaluk,
          town: formTown || undefined,
          primaryDepartment: formPrimaryDept,
          subDepartment: formSubDept,
          issueCategory: formCategory,
          slaHours: finalSlaHours
        })
      });

      if (!res.ok) throw new Error('Failed to submit civic issue report');
      
      // Clean form fields
      setReportForm({
        description: '',
        latitude: 37.7749,
        longitude: -122.4194,
        address: '',
        image: '',
        footTrafficLevel: 'Medium'
      });
      setMapClickedPin(null);
      setShowReportModal(false);
      
      // Force immediate sync
      await syncBacklog();
    } catch (err) {
      console.error('Reporting encounter error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Triggering upvote
  const handleUpvote = async (issueId: string) => {
    try {
      const res = await fetch(`/api/issues/${issueId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: simulatedUserId })
      });

      if (!res.ok) {
        const payload = await res.json();
        alert(payload.error || 'Vote action failed');
        return;
      }

      await syncBacklog();
    } catch (err) {
      console.error(err);
    }
  };

  // Submitting witness evidence
  const handleWitnessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !corroborateImage) return;

    try {
      const res = await fetch(`/api/issues/${selectedIssue.id}/corroborate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterId: simulatedUserId,
          reporterName: simulatedUserName,
          image: corroborateImage,
          note: corroborateNote
        })
      });

      if (!res.ok) throw new Error('File load failed');

      setCorroborateNote('');
      setCorroborateImage('');
      await syncBacklog();
    } catch (err) {
      console.error(err);
    }
  };

  // Client side Trigger Worker complete repairs
  const handleWorkerOperation = async (issueId: string, status: 'In Progress' | 'Resolved') => {
    setIsUpdatingStatus(issueId);
    try {
      const res = await fetch(`/api/issues/${issueId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (!res.ok) throw new Error('Status alteration failed');
      await syncBacklog();
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdatingStatus(null);
    }
  };

  // Insights sweep compilation via Gemini
  const handleCompileInsights = async () => {
    setIsRefreshingInsights(true);
    try {
      const res = await fetch('/api/insights');
      const data = await res.json();
      setInsights(data.insights);
    } catch (err) {
      console.error('Compiling analytics insights failed:', err);
    } finally {
      setIsRefreshingInsights(false);
    }
  };

  // SLA simulator (autonomy loop test)
  const handleRunSLASimulator = async () => {
    setIsTriggeringSLA(true);
    try {
      // Simulate ticking municipal operations
      await new Promise(resolve => setTimeout(resolve, 1500));
      // Triggers Insights updates
      await handleCompileInsights();
      await syncBacklog();
    } catch (err) {
      console.error(err);
    } finally {
      setIsTriggeringSLA(false);
    }
  };

  // Auto trigger initial insights load if empty
  useEffect(() => {
    if (!insights && activeTab === 'dashboard') {
      handleCompileInsights();
    }
  }, [activeTab]);

  const onMapPinPoint = (lat: number, lng: number) => {
    setMapClickedPin({ lat, lng });
    setReportForm(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      address: `Simulated Site Coordinates: ${lat}, ${lng}`
    }));
    setShowReportModal(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-none antialiased relative">
      
      {/* Global Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white border border-slate-700 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-semibold animate-in fade-in slide-in-from-top-4 duration-200">
          <Check className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Banner Branding Header */}
      <header id="platform-master-branding" className="bg-white border-b border-slate-100 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 shadow-sm">
        <div className="flex items-center gap-3 text-left">
          <div className="w-10 h-10 bg-indigo-600 rounded-all flex items-center justify-center text-white shadow shadow-indigo-200">
            <Shield className="h-5.5 w-5.5 stroke-[2px]" />
          </div>
          <div>
            <h1 className="text-lg font-bold font-display tracking-tight text-indigo-900 flex items-center gap-1.5 flex-wrap">
              <span>IGRS - National Grievance Portal</span>
              <span className="text-[9px] bg-indigo-50 border border-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-mono font-bold tracking-normal uppercase">Govt of India</span>
              <span className="text-[9px] bg-purple-50 border border-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-mono font-bold tracking-normal uppercase flex items-center gap-1.5">
                <Sparkles className="h-2.5 w-2.5 fill-purple-200 animate-pulse" /> Powered by Google Gemini AI
                <span className={`w-1.5 h-1.5 rounded-full ${geminiStatus === 'healthy' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-ping'}`} title={geminiStatus === 'healthy' ? 'Gemini AI Healthy' : 'Gemini Congested - Fallback Mode'} />
              </span>
            </h1>
            <p className="text-[10px] text-slate-500 font-mono tracking-wider uppercase font-semibold">Integrated Grievance Redressal System • Digital India initiative • Multi-Agent Autonomous Governance Loop</p>
          </div>
        </div>

        {/* User simulated visual card with notification bell */}
        {currentUser && (
          <div className="flex items-center gap-3">
            {/* User simulated visual card */}
            <div id="citizen-mini-profile-card" className="flex items-center gap-3.5 bg-indigo-50/50 border border-indigo-100 rounded-2xl py-1.5 px-3.5 text-xs">
              <div className="text-right space-y-0.5">
                <p className="font-bold text-slate-800">{currentUser.name}</p>
                <p className="text-[10px] text-indigo-600 font-mono font-bold flex items-center gap-1 justify-end">
                  <Trophy className="h-3 w-3 text-amber-500 fill-amber-400" />
                  {currentUser.points} pts
                </p>
              </div>
              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-display font-black flex items-center justify-center border border-indigo-200 uppercase">
                {currentUser.name.substring(0,2)}
              </div>
            </div>

            {/* Citizen Notification Bell */}
            <div className="relative" id="citizen-notification-bell-container">
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                }}
                className={`w-9 h-9 rounded-2xl flex items-center justify-center border transition-colors relative cursor-pointer ${
                  showNotifications 
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-150' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                title="Citizen Notifications"
              >
                <Bell className="h-5 w-5" />
                {notifications.filter(n => !n.read).length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-bold font-mono h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center border border-white animate-pulse">
                    {notifications.filter(n => !n.read).length}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Panel */}
              {showNotifications && (
                <div className="absolute right-0 mt-2.5 w-80 bg-white border border-slate-200 rounded-3xl shadow-2xl z-50 p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Bell className="h-4 w-4 text-indigo-600" />
                      <span className="font-bold font-display text-slate-800 text-xs">Citizen Notifications</span>
                    </div>
                    {notifications.filter(n => !n.read).length > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMarkNotificationsAsRead();
                        }}
                        className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold transition-colors cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center space-y-2">
                        <p className="text-slate-400 text-xs font-semibold">All quiet on the citizen front!</p>
                        <p className="text-[10px] text-slate-400 leading-relaxed px-2">You will be notified here as soon as officials or autonomous agents update your filed issues.</p>
                      </div>
                    ) : (
                      notifications.map(notification => (
                        <div
                          key={notification.id}
                          onClick={async () => {
                            setShowNotifications(false);
                            try {
                              await updateDoc(doc(db, "notifications", notification.id), { read: true });
                            } catch (err) {
                              console.error("Failed to mark notification as read:", err);
                            }
                            navigate(`/issue/${notification.ticketId}`);
                          }}
                          className={`p-3 rounded-2xl text-left border flex items-start gap-3 transition-all cursor-pointer hover:bg-slate-50 ${
                            notification.read
                              ? 'bg-white border-slate-100 text-slate-600'
                              : 'bg-indigo-50/40 border-indigo-100/50 text-slate-800'
                          }`}
                          style={{ borderLeftWidth: notification.read ? '1px' : '3.5px', borderLeftColor: notification.read ? '' : '#3b82f6' }}
                        >
                          <div className="mt-0.5 shrink-0">
                            {notification.type === 'resolved' ? (
                              <Check className="h-4 w-4 text-emerald-500" />
                            ) : notification.type === 'sla_breach' ? (
                              <AlertTriangle className="h-4 w-4 text-rose-500" />
                            ) : (
                              <Clock className="h-4 w-4 text-amber-500" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-[11px] leading-snug line-clamp-2 ${notification.read ? 'text-slate-500' : 'font-semibold text-slate-800'}`}>
                              {notification.message}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-[9px] text-slate-400 font-mono">
                                {formatTimeAgo(notification.timestamp)}
                              </span>
                              {notification.department && (
                                <span className="text-[8px] bg-slate-100 text-slate-500 px-1 py-0.2 rounded font-medium max-w-[120px] truncate">
                                  {notification.department}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Header Log out button */}
            <button
              onClick={handleLogout}
              className="w-9 h-9 rounded-2xl flex items-center justify-center border border-rose-100 text-rose-655 hover:bg-rose-50 transition-colors cursor-pointer"
              title="Sign Out Session"
            >
              <LogOut className="h-4.5 w-4.5 text-rose-600" />
            </button>
          </div>
        )}

        {!currentUser && (
          <button
            onClick={() => navigate('/login')}
            className="bg-indigo-50 hover:bg-indigo-100/80 text-indigo-600 border border-indigo-100 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Key className="h-4 w-4" />
            <span>Sign In Gateway</span>
          </button>
        )}
      </header>

      {/* Main Full Scale Layout and Navigation workspace */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* Navigation Rail Left Sidebar */}
        <nav id="sidebar-navigations" className="bg-white border-r border-slate-100 md:w-64 p-4 shrink-0 flex flex-row md:flex-col justify-around md:justify-start gap-1">
          
          <button
            onClick={() => { setActiveTab('map'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'map' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <MapPin className="h-4.5 w-4.5" />
            <span className="hidden sm:inline">Citizen Map Portal</span>
          </button>

          <button
            onClick={() => { setActiveTab('support'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'support' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-4.5 w-4.5 text-purple-600 animate-pulse" />
            <span className="hidden sm:inline">Ask Gemini AI Guide ✨</span>
          </button>

          <button
            onClick={() => { setActiveTab('dashboard'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'dashboard' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Activity className="h-4.5 w-4.5 text-indigo-600" />
            <span className="hidden sm:inline">Public Dashboard</span>
          </button>

          <button
            onClick={() => { setActiveTab('triage'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'triage' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Shield className="h-4.5 w-4.5" />
            <span className="hidden sm:inline">Dispatcher Triage Crew</span>
          </button>

          <button
            onClick={() => { setActiveTab('leaderboard'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'leaderboard' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Trophy className="h-4.5 w-4.5 text-amber-500" />
            <span className="hidden sm:inline">Leaderboard & Badges</span>
          </button>

          <button
            onClick={() => { setActiveTab('agents'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'agents' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Activity className="h-4.5 w-4.5 text-pink-500" />
            <span className="hidden sm:inline">Gemini Autonomous Agents 🤖</span>
          </button>

          <button
            onClick={() => { setActiveTab('docs'); navigate('/'); }}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/' && activeTab === 'docs' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <FileText className="h-4.5 w-4.5 text-blue-500" />
            <span className="hidden sm:inline">Google Workspace & Tech Docs</span>
          </button>

          <div className="border-t border-slate-100 my-2 pt-2 hidden md:block" />

          <button
            onClick={() => navigate('/my-reports')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/my-reports' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Trophy className="h-4.5 w-4.5 text-amber-500" />
            <span className="hidden sm:inline">My Reports Dashboard</span>
          </button>

          <button
            onClick={() => navigate('/admin')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/admin' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Building className="h-4.5 w-4.5 text-slate-700" />
            <span className="hidden sm:inline">Department Portal</span>
          </button>

          <button
            onClick={() => navigate('/login')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-semibold tracking-wide font-display transition-colors cursor-pointer ${
              currentRoute.path === '/login' ? 'bg-indigo-50 text-indigo-600 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Key className="h-4.5 w-4.5 text-emerald-500" />
            <span className="hidden sm:inline">Gateway Logins</span>
          </button>

        </nav>

        {/* View Main Panels Stage */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center p-24 space-y-3">
              <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
              <p className="text-xs font-mono text-slate-400">Loading civic intelligence records...</p>
            </div>
          ) : (
            <div className="max-w-6xl mx-auto">
              
              {/* Route-Based Content Rendering */}
              {currentRoute.path === '/issue/:id' ? (
                <IssueDetailPage 
                  issueId={currentRoute.params?.id} 
                  currentUser={currentUser}
                  simulatedUserId={simulatedUserId}
                  onBack={() => navigate('/')} 
                />
              ) : currentRoute.path === '/login' ? (
                <DualLogin 
                  currentUser={currentUser}
                  onLogout={handleLogout}
                  onLoginSuccess={(user) => {
                    setCurrentUser(user);
                    localStorage.setItem('civic_user', JSON.stringify(user));
                    localStorage.removeItem('deliberate_logout');
                    setToastMsg(`Welcome back, ${user.name}!`);
                    setTimeout(() => setToastMsg(''), 4000);
                    navigate(user.role === 'official' ? '/admin' : '/my-reports');
                  }} 
                />
              ) : currentRoute.path === '/my-reports' ? (
                !currentUser || currentUser.role !== 'citizen' ? (
                  <div className="bg-white border border-slate-100 rounded-3xl p-10 max-w-md mx-auto text-center space-y-6 shadow-sm">
                    <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 mx-auto">
                      <Key className="h-8 w-8 stroke-[1.5px]" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold font-display text-slate-950">Citizen Auth Required</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        To view your submitted issues, track point metrics, and unlock badges, please sign in through the Citizen gateway.
                      </p>
                    </div>
                    {currentUser && (
                      <div className="text-[11px] font-mono text-slate-400 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        Currently logged in as: <span className="font-bold text-slate-600">{currentUser.name}</span> ({currentUser.role})
                      </div>
                    )}
                    <button
                      onClick={() => navigate('/login')}
                      className="w-full bg-indigo-600 text-white rounded-xl py-3 text-xs font-bold font-display hover:bg-indigo-700 shadow-md shadow-indigo-150 transition-all cursor-pointer"
                    >
                      Go to Gateway Login
                    </button>
                  </div>
                ) : (
                  <MyReportsDashboard 
                    currentUser={currentUser} 
                    issues={issues} 
                    onBack={() => navigate('/')} 
                    onRefresh={syncBacklog} 
                  />
                )
              ) : currentRoute.path === '/admin' ? (
                !currentUser || currentUser.role !== 'official' ? (
                  <div className="bg-white border border-slate-100 rounded-3xl p-10 max-w-md mx-auto text-center space-y-6 shadow-sm">
                    <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center text-rose-500 mx-auto">
                      <ShieldCheck className="h-8 w-8 stroke-[1.5px]" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold font-display text-slate-950">Official Credentials Required</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        The Department Portal and SLA escalation dashboards are restricted strictly to authorized government officers and resolution staff.
                      </p>
                    </div>
                    {currentUser && (
                      <div className="text-[11px] font-mono text-slate-400 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        Currently logged in as: <span className="font-bold text-slate-600">{currentUser.name}</span> ({currentUser.role})
                      </div>
                    )}
                    <button
                      onClick={() => navigate('/login')}
                      className="w-full bg-slate-900 text-white rounded-xl py-3 text-xs font-bold font-display hover:bg-slate-950 shadow-md transition-all cursor-pointer"
                    >
                      Go to Official Verification Gateway
                    </button>
                  </div>
                ) : (
                  <AdminPortal 
                    currentUser={currentUser}
                    issues={issues} 
                    onBack={() => navigate('/')} 
                    onRefresh={syncBacklog} 
                    onLogout={handleLogout}
                  />
                )
              ) : (
                <>
                  {/* TAB 1: GIS Map & Citizen reporting flow */}
                  {activeTab === 'map' && (
                <div className="space-y-6">
                  
                  {/* Visual Promo banner */}
                  <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100/50 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-left shadow-sm">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold font-display text-slate-900">How would you like to contribute?</h2>
                      <p className="text-xs text-slate-500 max-w-xl">
                        Click anywhere directly on the interactive vector map to place a pinpoint and file a report, or click "Report Infrastructure Hazard" below.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setMapClickedPin(null);
                          setShowReportModal(true);
                        }}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium font-display text-xs py-2 px-3.5 rounded-xl shadow transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Camera className="h-4 w-4" />
                        Report Infrastructure Hazard
                      </button>
                      
                      <button
                        onClick={() => setShowHotspots(!showHotspots)}
                        className={`text-xs font-medium font-display px-3.5 py-2 border rounded-xl transition-colors cursor-pointer ${
                          showHotspots ? 'bg-red-50 text-red-600 border-red-200' : 'bg-white text-slate-600 hover:bg-slate-50 border-slate-200'
                        }`}
                      >
                        {showHotspots ? 'Hide Hotspots Layer' : 'Show Hotspots Layer'}
                      </button>
                    </div>
                  </div>

                  {/* Real-time AI Autonomous Status Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-purple-50/40 border border-purple-100/50 p-3.5 rounded-2xl flex items-center gap-3 text-left">
                      <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
                        <Sparkles className="h-4 w-4 fill-purple-200 text-purple-600 animate-pulse" />
                      </div>
                      <div>
                        <p className="text-[10px] text-purple-850 font-bold uppercase tracking-wider font-display">AI Intake Agent</p>
                        <p className="text-[9px] text-slate-500 font-mono">Vision Parsing: <span className="text-emerald-600 font-bold">ACTIVE</span></p>
                      </div>
                    </div>
                    <div className="bg-indigo-50/40 border border-indigo-100/50 p-3.5 rounded-2xl flex items-center gap-3 text-left">
                      <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                        <Shield className="h-4 w-4 text-indigo-600" />
                      </div>
                      <div>
                        <p className="text-[10px] text-indigo-850 font-bold uppercase tracking-wider font-display">Routing Dispatcher</p>
                        <p className="text-[9px] text-slate-500 font-mono">SLA Clustering: <span className="text-emerald-600 font-bold">ACTIVE</span></p>
                      </div>
                    </div>
                    <div className="bg-pink-50/40 border border-pink-100/50 p-3.5 rounded-2xl flex items-center gap-3 text-left">
                      <div className="w-8 h-8 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center shrink-0">
                        <Activity className="h-4 w-4 text-pink-600" />
                      </div>
                      <div>
                        <p className="text-[10px] text-pink-850 font-bold uppercase tracking-wider font-display">Resolution Auditor</p>
                        <p className="text-[9px] text-slate-500 font-mono">Pixel Verification: <span className="text-emerald-600 font-bold">ACTIVE</span></p>
                      </div>
                    </div>
                    <div className="bg-emerald-50/40 border border-emerald-100/50 p-3.5 rounded-2xl flex items-center gap-3 text-left">
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                        <Sparkles className="h-4 w-4 text-emerald-600 fill-emerald-200" />
                      </div>
                      <div>
                        <p className="text-[10px] text-emerald-850 font-bold uppercase tracking-wider font-display">Citizen AI Guide</p>
                        <p className="text-[9px] text-slate-500 font-mono">Empathetic Chat: <span className="text-emerald-600 font-bold">ACTIVE</span></p>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Filters and Search Bar */}
                  <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between text-left">
                    <div className="w-full md:w-1/3 relative">
                      <input 
                        type="text"
                        placeholder="Search street, lane details, or keywords..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 focus:outline-indigo-500 focus:bg-white placeholder-slate-400"
                      />
                    </div>

                    <div className="w-full md:w-auto flex flex-wrap items-center gap-1.5 overflow-x-auto">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-sans mr-1">Filter Pins:</span>
                      {[
                        { id: 'all', label: 'All Open' },
                        { id: 'pothole', label: 'Potholes' },
                        { id: 'water_leak', label: 'Water Leaks' },
                        { id: 'streetlight', label: 'Streetlights' },
                        { id: 'waste', label: 'Illegal Waste' },
                        { id: 'infrastructure_damage', label: 'Structures' }
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => setCategoryFilter(item.id)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                            categoryFilter === item.id 
                              ? 'bg-indigo-600 text-white border-indigo-600 font-bold' 
                              : 'bg-white text-slate-600 hover:bg-slate-50 border-slate-200 shadow-sm'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Core Map Component Stage */}
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    
                    {/* Left Map View */}
                    <div className="lg:col-span-3 space-y-4">
                      <CivicMap
                        issues={filteredIssues}
                        hotspots={stats.hotspots || []}
                        onSelectIssue={(issue) => setSelectedIssue(issue)}
                        onMapClick={onMapPinPoint}
                        selectedIssueId={selectedIssue?.id}
                        showHotspots={showHotspots}
                        selectedCoordinates={mapClickedPin}
                      />

                      {/* Live Autonomous Agent Stream Ticker */}
                      <AgentTicker logs={agentLogs} />
                    </div>

                    {/* Right Issue details and live corroboration station */}
                    <div className="lg:col-span-2">
                      {!selectedIssue ? (
                        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4 text-left">
                          <div className="border-b border-slate-100 pb-2.5 flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-display">
                              Live Search Results ({filteredIssues.length})
                            </h4>
                            <span className="text-[9px] font-mono text-slate-450">Select a card to zoom in</span>
                          </div>

                          {filteredIssues.length === 0 ? (
                            <div className="py-12 text-center text-slate-450 space-y-2 select-none">
                              <AlertTriangle className="h-6 w-6 text-slate-300 stroke-[1.5px] mx-auto animate-pulse" />
                              <p className="text-xs font-mono font-medium text-slate-500">No matching reported hazards found.</p>
                              <p className="text-[10px] text-slate-400">Try broadening your category filter or search keywords.</p>
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                              {filteredIssues.map((issue) => {
                                let badgeColor = 'bg-red-50 text-red-650 border-red-100';
                                if (issue.type === 'water_leak') badgeColor = 'bg-blue-50 text-blue-600 border-blue-100';
                                if (issue.type === 'streetlight') badgeColor = 'bg-amber-50 text-amber-600 border-amber-100';
                                if (issue.type === 'waste') badgeColor = 'bg-emerald-50 text-emerald-600 border-emerald-100';
                                if (issue.type === 'infrastructure_damage') badgeColor = 'bg-purple-50 text-purple-600 border-purple-100';

                                return (
                                  <div
                                    key={issue.id}
                                    onClick={() => setSelectedIssue(issue)}
                                    className="p-3 border border-slate-100 bg-slate-50/40 hover:bg-indigo-50/20 hover:border-indigo-250 rounded-xl cursor-pointer transition-all flex flex-col gap-1.5"
                                  >
                                    <div className="flex items-center justify-between flex-wrap gap-1">
                                      <div className="flex items-center gap-1 flex-wrap">
                                        <span className={`text-[8px] font-bold border px-1.5 py-0.5 rounded font-mono uppercase tracking-wide ${badgeColor}`}>
                                          {issue.type.replace('_', ' ')}
                                        </span>
                                        {isIssuePublic(issue.issueCategory || issue.type) ? (
                                          <span className="text-[8px] font-bold bg-slate-100 text-slate-650 border border-slate-200 px-1 py-0.5 rounded font-mono flex items-center gap-0.5">
                                            🌐 Public
                                          </span>
                                        ) : (
                                          <span className="text-[8px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-1 py-0.5 rounded font-mono flex items-center gap-0.5 animate-pulse">
                                            🔒 Private
                                          </span>
                                        )}
                                      </div>
                                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                        issue.status === 'Resolved' ? 'bg-green-100 text-green-700' :
                                        issue.status === 'Assigned' ? 'bg-blue-100 text-blue-700' :
                                        'bg-amber-100 text-amber-700'
                                      }`}>
                                        {issue.status}
                                      </span>
                                    </div>
                                    <p className="text-xs font-bold text-slate-800 truncate">{issue.address || 'San Francisco Area'}</p>
                                    <p className="text-[10px] text-slate-500 line-clamp-1">{issue.description}</p>
                                    <div className="flex items-center justify-between text-[9px] text-slate-450 font-mono pt-1.5 border-t border-slate-100/65">
                                      <span className="text-[9px] text-indigo-600 font-bold">Priority Score: {issue.triageScore}</span>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const url = `${window.location.origin}/issue/${issue.id}`;
                                            navigator.clipboard.writeText(url);
                                            setToastMsg('Shareable ticket link copied!');
                                            setTimeout(() => setToastMsg(''), 3000);
                                          }}
                                          className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                                          title="Copy share link"
                                        >
                                          <Share2 className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="flex items-center gap-0.5"><ThumbsUp className="h-3 w-3" />{issue.upvotesCount}</span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          <div className="bg-slate-50 border border-slate-200/60 p-3 rounded-xl text-[10px] text-slate-500 font-mono leading-relaxed">
                            💡 **Resident Power Tip**: Did you spot a hazard that hasn't been listed? Click anywhere on the map or press the **Report** button to dispatch autonomous agents!
                          </div>
                        </div>
                      ) : (
                        <div className="bg-white border border-slate-100 rounded-2xl p-5 text-left space-y-4 shadow-sm flex flex-col h-full justify-between">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                              <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider">Citizen Ticket File</span>
                              
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    const url = `${window.location.origin}/issue/${selectedIssue.id}`;
                                    navigator.clipboard.writeText(url);
                                    setToastMsg('Shareable ticket link copied!');
                                    setTimeout(() => setToastMsg(''), 3000);
                                  }}
                                  className="px-2 py-1 bg-slate-50 hover:bg-indigo-50 border rounded-lg text-slate-500 hover:text-indigo-600 transition-colors flex items-center gap-1 text-[9px] font-sans font-bold cursor-pointer"
                                  title="Copy shareable link"
                                >
                                  <Share2 className="h-3 w-3" />
                                  <span>Share Link</span>
                                </button>

                                <button
                                  onClick={() => navigate(`/issue/${selectedIssue.id}`)}
                                  className="px-2 py-1 bg-slate-50 hover:bg-indigo-50 border rounded-lg text-slate-500 hover:text-indigo-600 transition-colors flex items-center gap-1 text-[9px] font-sans font-bold cursor-pointer"
                                  title="Inspect full details page"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  <span>Inspect</span>
                                </button>

                                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                  selectedIssue.status === 'Resolved' ? 'bg-green-100 text-green-700' :
                                  selectedIssue.status === 'Assigned' ? 'bg-blue-100 text-blue-700' :
                                  'bg-amber-100 text-amber-700'
                                }`}>
                                  {selectedIssue.status}
                                </span>
                              </div>
                            </div>

                            {/* Details context */}
                            <div className="space-y-3">
                              <div className="flex items-center justify-between flex-wrap gap-2">
                                <h3 className="text-sm font-bold font-display uppercase tracking-wide text-slate-900 leading-snug">
                                  {selectedIssue.type.replace('_', ' ')}
                                </h3>
                                {isIssuePublic(selectedIssue.issueCategory || selectedIssue.type) ? (
                                  <span className="text-[10px] font-bold bg-slate-100 text-slate-650 border border-slate-200 px-2 py-0.5 rounded-full font-mono flex items-center gap-1 shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    🌐 Public Grievance
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-mono flex items-center gap-1 shrink-0 animate-pulse">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    🔒 Private (Confidential)
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50/80 p-3 rounded-xl border border-slate-100/50">
                                "{selectedIssue.description}"
                              </p>

                              {selectedIssue.imageUrl && (
                                <div className="rounded-xl border border-slate-100 overflow-hidden h-36 bg-slate-50">
                                  <img 
                                    src={selectedIssue.imageUrl} 
                                    alt="Civic issue proof" 
                                    className="w-full h-full object-cover" 
                                    referrerPolicy="no-referrer"
                                  />
                                </div>
                              )}

                              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <div>
                                  <span className="font-bold text-[9px] text-slate-400 block uppercase">Coordinates</span>
                                  <span>{selectedIssue.latitude.toFixed(4)}, {selectedIssue.longitude.toFixed(4)}</span>
                                </div>
                                <div className="truncate">
                                  <span className="font-bold text-[9px] text-slate-400 block uppercase">Assigned Agency</span>
                                  <span>{selectedIssue.assignedDepartment}</span>
                                </div>
                              </div>

                              {/* Visual Step-by-Step Resolution Progress Bar */}
                              {(() => {
                                const currentStatus = selectedIssue.status;
                                const statusSteps = [
                                  { label: 'Reported', sub: 'Intel Filed' },
                                  { label: 'Validated', sub: 'De-duplicated' },
                                  { label: 'Assigned', sub: 'Dispatched' },
                                  { label: 'Resolved', sub: 'Fully Fixed' }
                                ];
                                
                                let activeIndex = 0;
                                if (currentStatus === 'Validated') activeIndex = 1;
                                else if (currentStatus === 'Assigned' || currentStatus === 'In Progress') activeIndex = 2;
                                else if (currentStatus === 'Resolved') activeIndex = 3;

                                return (
                                  <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-3 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">Resolution Status</span>
                                      {currentStatus === 'In Progress' ? (
                                        <span className="text-[9px] font-bold text-amber-600 flex items-center gap-1 font-mono uppercase bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/50">
                                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                                          In Progress
                                        </span>
                                      ) : currentStatus === 'Resolved' ? (
                                        <span className="text-[9px] font-bold text-emerald-600 flex items-center gap-1 font-mono uppercase bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/50">
                                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                          Resolved
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-bold text-indigo-600 font-mono uppercase bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200/50">
                                          {currentStatus}
                                        </span>
                                      )}
                                    </div>

                                    <div className="relative flex items-center justify-between pt-1 px-3">
                                      {/* Background track line and active track line wrapper */}
                                      <div className="absolute left-6 right-6 top-4 -translate-y-1/2 h-0.5">
                                        <div className="absolute inset-0 bg-slate-200/60 rounded-full" />
                                        <div 
                                          className="absolute left-0 top-0 bottom-0 bg-indigo-500 rounded-full transition-all duration-500 ease-out" 
                                          style={{ width: `${(activeIndex / 3) * 100}%` }} 
                                        />
                                      </div>

                                      {/* Steps */}
                                      {statusSteps.map((step, idx) => {
                                        const isCompleted = idx < activeIndex;
                                        const isCurrent = idx === activeIndex;
                                        
                                        return (
                                          <div key={idx} className="flex flex-col items-center relative z-10">
                                            {/* Step bubble */}
                                            <div 
                                              className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all duration-350 text-[10px] font-bold ${
                                                isCompleted 
                                                  ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm' 
                                                  : isCurrent 
                                                    ? 'bg-indigo-600 border-indigo-600 text-white ring-4 ring-indigo-50 shadow-sm' 
                                                    : 'bg-white border-slate-200 text-slate-400'
                                              }`}
                                            >
                                              {isCompleted ? (
                                                <span className="text-[9px] leading-none">✓</span>
                                              ) : (
                                                <span className="font-mono text-[9px]">{idx + 1}</span>
                                              )}
                                            </div>
                                            
                                            {/* Label below bubble */}
                                            <span 
                                              className={`text-[8px] font-bold mt-1 tracking-tight ${
                                                isCurrent 
                                                  ? 'text-indigo-600 font-extrabold' 
                                                  : isCompleted 
                                                    ? 'text-emerald-600 font-semibold' 
                                                    : 'text-slate-400 font-medium'
                                              }`}
                                            >
                                              {idx === 2 && currentStatus === 'In Progress' ? 'In Progress' : step.label}
                                            </span>
                                            
                                            {/* Minimal sub text */}
                                            <span className="text-[7px] text-slate-400 scale-95 font-mono leading-none mt-0.5">
                                              {idx === 2 && currentStatus === 'In Progress' ? 'Active Work' : step.sub}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Citizen verification upvotes & quick corroboration tools */}
                          <div className="border-t border-slate-100 pt-3.5 space-y-4">
                            
                            <div className="flex items-center justify-between gap-2.5">
                              <button
                                onClick={() => handleUpvote(selectedIssue.id)}
                                className={`flex-1 text-xs font-semibold py-2 px-3 rounded-xl border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                  selectedIssue.upvotedBy.includes(simulatedUserId)
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-sm'
                                }`}
                              >
                                <ThumbsUp className="h-4 w-4" />
                                {selectedIssue.upvotesCount} {selectedIssue.upvotesCount === 1 ? 'Upvote' : 'Upvotes'}
                              </button>

                              <span className="text-[10px] text-indigo-600 font-mono font-bold">
                                Priority Score: {selectedIssue.triageScore}
                              </span>
                            </div>

                            {/* Section: Witness corroboration panel */}
                            {selectedIssue.status !== 'Resolved' && (
                              <form onSubmit={handleWitnessSubmit} className="space-y-3 border-t border-slate-100/55 pt-3.5">
                                <span className="text-[9px] font-mono text-slate-400 font-bold uppercase tracking-wider block">Add Corroborating Evidence</span>
                                
                                <div className="flex items-center gap-2">
                                  <input 
                                    type="text"
                                    placeholder="Add optional note or corroborating status..."
                                    value={corroborateNote}
                                    onChange={(e) => setCorroborateNote(e.target.value)}
                                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-700 focus:outline-indigo-500 focus:bg-white"
                                  />
                                  
                                  <input 
                                    type="file" 
                                    ref={corroborationInputRef}
                                    accept="image/*"
                                    onChange={(e) => {
                                      if (e.target.files && e.target.files.length > 0) {
                                        handleFileConvert(e.target.files[0], 'corroborate');
                                      }
                                    }}
                                    className="hidden" 
                                  />

                                  <button
                                    type="button"
                                    onClick={() => corroborationInputRef.current?.click()}
                                    className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                                      corroborateImage ? 'bg-emerald-50 text-emerald-500 border-emerald-200' : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border-slate-200'
                                    }`}
                                  >
                                    <Camera className="h-4 w-4" />
                                  </button>
                                </div>

                                {corroborateImage && (
                                  <div className="relative w-16 h-12 rounded-lg border border-slate-100 overflow-hidden">
                                    <img src={corroborateImage} alt="preview" className="w-full h-full object-cover" />
                                    <button 
                                      type="button" 
                                      onClick={() => setCorroborateImage('')}
                                      className="absolute inset-[1px] bg-red-500/80 hover:bg-red-500 text-white rounded p-0.5 max-w-[12px] max-h-[12px] flex items-center justify-center text-[8px]"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                )}

                                {corroborateImage && (
                                  <button
                                    type="submit"
                                    className="w-full bg-slate-900 text-white hover:bg-black font-semibold font-display text-xs py-1.5 rounded-xl shadow transition-colors cursor-pointer"
                                  >
                                    Upload Witness Proof & Upvote (+20 pts)
                                  </button>
                                )}
                              </form>
                            )}

                          </div>
                        </div>
                      )}
                    </div>

                  </div>

                </div>
              )}

              {/* TAB 2: Dashboard Analytics panel */}
              {activeTab === 'dashboard' && (
                <ImpactDashboard
                  stats={stats}
                  insightsMarkdown={insights}
                  onRefreshInsights={handleCompileInsights}
                  isRefreshingInsights={isRefreshingInsights}
                  agentLogs={agentLogs}
                  issues={issues}
                />
              )}

              {/* TAB 3: Municipal Priority Work queue (Option 2) */}
              {activeTab === 'triage' && (
                <TriageHQ
                  issues={issues}
                  onUpdateStatus={handleWorkerOperation}
                  isUpdating={isUpdatingStatus}
                />
              )}

              {/* TAB 4: Gamification Leaders panel */}
              {activeTab === 'leaderboard' && (
                <Leaderboard
                  users={users}
                  currentUser={currentUser}
                />
              )}

              {/* TAB 5: Traceable Agents telemetry loop logs */}
              {activeTab === 'agents' && (
                <AgentActivity
                  logs={agentLogs}
                  onTriggerMockSLA={handleRunSLASimulator}
                  isTriggeringSLA={isTriggeringSLA}
                />
              )}

              {/* TAB 6: Citizen Help & AI Support Bureau */}
              {activeTab === 'support' && (
                <CitizenSupport />
              )}

              {/* TAB 7: Google Workspace & Tech Docs */}
              {activeTab === 'docs' && (
                <GoogleTechDocs />
              )}

                </>
              )}

            </div>
          )}

        </main>
      </div>

      {/* CORE MODAL DIALOG: Under-3-Taps Report Submission (Adheres to usability guidance) */}
      {showReportModal && (
        <div id="reporting-submission-modal" className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-2xl max-w-md w-full text-left space-y-4 my-8 animate-in fade-in zoom-in-95 duration-150">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="space-y-0.5">
                <span className="text-[9px] font-mono text-indigo-600 font-bold uppercase tracking-wider">Fast-Track Filing Desk</span>
                <h3 className="text-sm font-bold font-display text-slate-900">Report Infrastructure Hazard</h3>
              </div>
              <button 
                onClick={() => {
                  setShowReportModal(false);
                  setMapClickedPin(null);
                }}
                className="hover:bg-slate-50 text-slate-400 hover:text-slate-900 p-1 rounded-lg border border-transparent hover:border-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleNewReportSubmit} className="space-y-4 text-xs font-sans">
              
              {/* Photo Input (Drag and Drop compatible as per core specification) */}
              <div className="space-y-1.5 text-left">
                <label className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">Context Photo Upload</label>
                
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, 'report')}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 ${
                    reportForm.image ? 'bg-emerald-50/50 border-emerald-300' :
                    isDraggingFile ? 'bg-indigo-50 border-indigo-500' : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFileConvert(e.target.files[0], 'report');
                      }
                    }}
                    className="hidden"
                  />
                  
                  {reportForm.image ? (
                    <div className="space-y-2">
                      <div className="mx-auto w-16 h-12 rounded border border-slate-150 overflow-hidden shadow-sm">
                        <img src={reportForm.image} alt="Report Preview" className="w-full h-full object-cover" />
                      </div>
                      <span className="text-[9px] font-mono text-emerald-600 font-bold">✓ Picture Loaded Successfully</span>
                    </div>
                  ) : (
                    <>
                      <UploadCloud className="h-8 w-8 text-slate-400 stroke-[1.5px]" />
                      <p className="text-[11px] font-medium text-slate-600">Drag & Drop photo here, or <span className="text-indigo-600">click to browse</span></p>
                      <p className="text-[9px] text-slate-400">Gemini Vision will auto-classify damage metrics & coordinates.</p>
                    </>
                  )}
                </div>
              </div>

              {/* Description textual context */}
              <div className="space-y-1.5 text-left">
                <label className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">What is the issue? (Narrative)</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe what is broken, e.g., 'Large water leakage spraying on pavement near 24th street crossing...'"
                  value={reportForm.description}
                  onChange={(e) => setReportForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-700 placeholder-slate-400 focus:outline-indigo-500 focus:bg-white resize-none"
                />
              </div>

              {/* CASCADING GEOGRAPHIC HIERARCHY */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 space-y-3">
                <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Location Selection (Cascading)</span>
                
                {/* Dynamic Online India Pincode Lookup API */}
                <div className="space-y-1.5 text-left border-b border-slate-200/50 pb-3">
                  <label className="text-[10px] font-black text-indigo-600 uppercase tracking-wide">Dynamic PIN Code Autocomplete (India API)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={formPincode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setFormPincode(val);
                        if (val.length === 6) {
                          handlePincodeLookup(val);
                        }
                      }}
                      placeholder="Enter 6-digit India Pincode..."
                      className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-700 font-mono font-bold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => handlePincodeLookup(formPincode)}
                      disabled={pincodeLoading || formPincode.length !== 6}
                      className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 text-white disabled:text-slate-400 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
                    >
                      {pincodeLoading ? 'Searching...' : 'Lookup Online'}
                    </button>
                  </div>
                  {pincodeStatus && (
                    <p className={`text-[9px] font-mono font-bold ${
                      pincodeStatus.includes('Matched') ? 'text-emerald-600' : 'text-slate-400'
                    }`}>
                      {pincodeStatus}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">State</label>
                    <select
                      value={formState}
                      onChange={(e) => handleStateChange(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                    >
                      {CASCADING_LOCATIONS.map(s => (
                        <option key={s.name} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">District</label>
                    <select
                      value={formDistrict}
                      onChange={(e) => handleDistrictChange(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                    >
                      {CASCADING_LOCATIONS.find(s => s.name === formState)?.districts.map(d => (
                        <option key={d.name} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Taluk / Block</label>
                    <select
                      value={formTaluk}
                      onChange={(e) => handleTalukChange(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                    >
                      {CASCADING_LOCATIONS.find(s => s.name === formState)
                        ?.districts.find(d => d.name === formDistrict)?.taluks.map(t => (
                          <option key={t.name} value={t.name}>{t.name}</option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">City / Town (Optional)</label>
                    <select
                      value={formTown}
                      onChange={(e) => setFormTown(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                    >
                      <option value="">-- Select Town --</option>
                      {CASCADING_LOCATIONS.find(s => s.name === formState)
                        ?.districts.find(d => d.name === formDistrict)
                        ?.taluks.find(t => t.name === formTaluk)?.towns.map(tn => (
                          <option key={tn} value={tn}>{tn}</option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* MULTI-LEVEL DEPARTMENT CLASSIFICATION */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 space-y-3">
                <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 font-display">Department Classification (Cascading)</span>
                
                <div className="space-y-1 text-left">
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Primary Government Department</label>
                  <select
                    value={formPrimaryDept}
                    onChange={(e) => handlePrimaryDeptChange(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                  >
                    {DEPARTMENTS_TAXONOMY.map(d => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Sub-Department / Office</label>
                    <select
                      value={formSubDept}
                      onChange={(e) => handleSubDeptChange(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer truncate"
                    >
                      {DEPARTMENTS_TAXONOMY.find(d => d.name === formPrimaryDept)?.subDepartments.map(s => (
                        <option key={s.name} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1 text-left">
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wide">Specific Category</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-indigo-500 focus:ring-1 focus:ring-indigo-500 cursor-pointer truncate"
                    >
                      {DEPARTMENTS_TAXONOMY.find(d => d.name === formPrimaryDept)
                        ?.subDepartments.find(s => s.name === formSubDept)?.categories.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* SHOW ESTIMATED TIMELINE OR ACCOUNTABILITY/SLA INFO */}
                {formPrimaryDept && formSubDept && formCategory && (
                  <div className="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center text-[11px]">
                    <span className="text-slate-500 font-medium">Estimated SLA Timeline:</span>
                    <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                      {DEPARTMENTS_TAXONOMY.find(d => d.name === formPrimaryDept)
                        ?.subDepartments.find(s => s.name === formSubDept)
                        ?.categories.find(c => c.id === formCategory)?.typicalSlaHours || 48} Hours
                    </span>
                  </div>
                )}
              </div>

              {/* Address / Location inputs */}
              <div className="space-y-1.5 text-left">
                <label className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">Mapping Coordinates Address</label>
                <input
                  type="text"
                  placeholder="Street Address or nearby landmarks (Optional, or click Map to define)"
                  value={reportForm.address}
                  onChange={(e) => setReportForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full bg-slate-50/70 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-700 placeholder-slate-400 focus:outline-indigo-500 focus:bg-white"
                />
                
                {mapClickedPin ? (
                  <span className="text-[9px] font-mono text-slate-400 block mt-1">
                    ✓ Custom map tag dropped at GPS: {reportForm.latitude.toFixed(5)}, {reportForm.longitude.toFixed(5)}
                  </span>
                ) : (
                  <span className="text-[9px] font-mono text-indigo-600 block mt-1">
                    Tip: You can drop a pin on the map to prefill GPS coordinates!
                  </span>
                )}
              </div>

              {/* Foot traffic urgency coefficient */}
              <div className="space-y-1.5 text-left">
                <label className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">Estimated Foot Traffic / Pedestrian flow</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Low', 'Medium', 'High'].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setReportForm(prev => ({ ...prev, footTrafficLevel: level as any }))}
                      className={`py-1.5 rounded-xl border text-center transition-colors font-semibold cursor-pointer ${
                        reportForm.footTrafficLevel === level
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gemini AI Intake processing highlights */}
              <div className="bg-purple-50/50 border border-purple-100 rounded-2xl p-3 space-y-1.5 text-left">
                <div className="flex items-center gap-1.5 text-purple-800 font-bold font-display text-[11px]">
                  <Sparkles className="h-3.5 w-3.5 text-purple-600 animate-pulse fill-purple-200" />
                  <span>Google Gemini AI Intake Co-Pilot</span>
                </div>
                <p className="text-[10px] text-purple-700 leading-relaxed font-sans">
                  Upon posting, our <strong>Autonomous Vision Intake Agent (powered by Gemini-3.5-flash)</strong> will automatically analyze your description & photo to compute severity grade, suggest agency routings, and calibrate spatial coordinates instantly!
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium font-display text-xs py-3 rounded-xl shadow-lg shadow-indigo-100 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Ingesting with AI Agents...
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-white" />
                    Validate and Post (+15 pts)
                  </>
                )}
              </button>

            </form>

          </div>
          </div>
        </div>
      )}

    </div>
  );
}
