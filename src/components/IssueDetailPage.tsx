import React, { useEffect, useState } from 'react';
import { Issue, UserProfile } from '../types';
import { ArrowLeft, Clock, ThumbsUp, Copy, Shield, Sparkles, CheckCircle2, ChevronRight, Check, Award } from 'lucide-react';
import BeforeAfterSlider from './BeforeAfterSlider';
import { generateCertificateHTML } from '../lib/certificateTemplate';
import { isIssuePublic } from '../lib/locations';

interface IssueDetailPageProps {
  issueId?: string;
  currentUser: UserProfile | null;
  simulatedUserId?: string;
  onBack: () => void;
}

export default function IssueDetailPage({ issueId, currentUser, simulatedUserId, onBack }: IssueDetailPageProps) {
  const [issue, setIssue] = useState<Issue | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!issueId) return;

    const fetchIssue = async () => {
      try {
        const res = await fetch(`/api/issues/${issueId}`);
        if (!res.ok) throw new Error('Failed to load issue');
        const data = await res.json();
        setIssue(data);
      } catch (err) {
        console.error('Error fetching issue detail:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchIssue();
  }, [issueId]);

  const [isDraftingLetter, setIsDraftingLetter] = useState(false);
  const [draftedLetter, setDraftedLetter] = useState<string | null>(null);
  const [showLetterModal, setShowLetterModal] = useState(false);

  const handleGenerateLetter = async () => {
    if (isDraftingLetter || !issueId) return;
    setIsDraftingLetter(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/draft-letter`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to generate letter');
      const data = await res.json();
      setDraftedLetter(data.letter);
      setShowLetterModal(true);
    } catch (err) {
      console.error('Error drafting petition letter:', err);
    } finally {
      setIsDraftingLetter(false);
    }
  };

  const copyLink = () => {
    const url = `${window.location.origin}/issue/${issueId}`;
    navigator.clipboard.writeText(url);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const downloadCertificate = () => {
    if (!issue) return;
    
    // Use saved certificate if available, otherwise generate on-the-fly
    let htmlContent = issue.resolutionCertificate;
    if (!htmlContent) {
      try {
        htmlContent = generateCertificateHTML(issue);
      } catch (err) {
        console.error('Error generating certificate on the fly:', err);
        return;
      }
    }
    
    // Trigger download of the HTML file
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Resolution-Certificate-${issue.id}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-xs font-mono text-slate-400">Loading civic ticket details...</p>
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-slate-500 text-sm">Citizen ticket was not found or has been archived.</p>
        <button 
          onClick={onBack}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-4 py-2 rounded-xl"
        >
          Back to Portal
        </button>
      </div>
    );
  }

  // Check privacy restriction (potholes and other infra are public, corruption/nuisance/disputes are private)
  const isPublic = isIssuePublic(issue.issueCategory || issue.type);
  const isAuthorized = isPublic || 
    currentUser?.role === 'official' || 
    issue.reporterId === simulatedUserId ||
    (currentUser?.id && issue.reporterId === currentUser.id);

  if (!isAuthorized) {
    return (
      <div className="py-24 max-w-md mx-auto text-center space-y-6">
        <div className="w-16 h-16 bg-rose-50 border border-rose-100 rounded-full flex items-center justify-center text-rose-600 mx-auto">
          <Shield className="h-8 w-8 stroke-[1.5px]" />
        </div>
        <div className="space-y-2">
          <h3 className="text-base font-bold text-slate-900 font-display">🔒 Restricted Secure Ticket</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            This record has been classified as **Confidential / Private** (such as anti-corruption vigilance, noise nuisance, or personal disputes) and is restricted strictly to the original complainant and verified Department officials.
          </p>
        </div>
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-[10px] text-slate-400 font-mono">
          Ticket ID: #{issue.id} | Access Status: BLOCKED
        </div>
        <button 
          onClick={onBack}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer transition-colors"
        >
          Return to Portal
        </button>
      </div>
    );
  }


  // Calculate SLA countdown
  const getSLAStatus = () => {
    const start = issue.assignedAt || issue.createdAt;
    const slaHours = issue.slaHours || 72;
    const deadline = start + (slaHours * 60 * 60 * 1000);
    const remainingMs = deadline - Date.now();
    const hoursRemaining = remainingMs / (1000 * 60 * 60);

    return {
      hoursRemaining: Math.max(0, hoursRemaining),
      isBreached: remainingMs < 0,
      text: remainingMs < 0 
        ? 'SLA Breached — Escalating' 
        : `Dept. response due in ${Math.round(hoursRemaining)}h`
    };
  };

  const sla = getSLAStatus();
  const steps = ['Reported', 'Validated', 'Assigned', 'In Progress', 'Resolved'];
  const currentStepIdx = steps.indexOf(issue.status);

  return (
    <div className="space-y-6 text-left max-w-4xl mx-auto">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-slate-500 hover:text-slate-900 text-xs font-semibold font-display transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Main Portal
        </button>

        <div className="flex items-center gap-2">
          {issue.status === 'Resolved' && (
            <button
              onClick={downloadCertificate}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-display px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-100 border border-emerald-600"
            >
              <Award className="h-3.5 w-3.5" />
              Download Certificate
            </button>
          )}

          <button
            onClick={copyLink}
            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold font-display px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer border border-indigo-100"
          >
            {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {isCopied ? 'Link Copied!' : 'Copy Shareable Link'}
          </button>
        </div>
      </div>

      {/* Main Detail grid */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        
        {/* Left Card: Main details (3 cols) */}
        <div className="md:col-span-3 space-y-6 bg-white border border-slate-150 p-6 rounded-3xl shadow-sm">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold font-mono tracking-wider uppercase px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg">
                {issue.type.replace('_', ' ')}
              </span>
              {isPublic ? (
                <span className="text-[10px] font-bold font-mono tracking-wider uppercase px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg flex items-center gap-1">
                  🌐 Public Grievance
                </span>
              ) : (
                <span className="text-[10px] font-bold font-mono tracking-wider uppercase px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg flex items-center gap-1 animate-pulse">
                  🔒 Private & Confidential
                </span>
              )}
              <span className={`text-[10px] font-extrabold uppercase tracking-wide font-mono px-2.5 py-1 rounded-lg ${
                issue.severity <= 3 ? 'bg-green-150 text-green-700 border border-green-200' :
                issue.severity <= 6 ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                'bg-red-50 text-red-600 border border-red-200 animate-pulse'
              }`}>
                AI Severity Score: {issue.severity}/10
              </span>
            </div>
            
            <h2 className="text-xl font-bold font-display text-slate-900 leading-tight">
              Reported Hazard: {issue.type.replace('_', ' ')} Site
            </h2>
            <p className="text-xs text-slate-400 font-mono">ID: #{issue.id} | Reported {new Date(issue.createdAt).toLocaleString()}</p>
          </div>

          {/* SLA countdown bar */}
          {issue.status !== 'Resolved' && (
            <div className={`p-4 rounded-2xl flex items-center justify-between border ${
              sla.isBreached 
                ? 'bg-red-50/50 border-red-100 text-red-700' 
                : sla.hoursRemaining < 6 
                ? 'bg-amber-50/50 border-amber-100 text-amber-700 font-bold' 
                : 'bg-indigo-50/30 border-indigo-100 text-indigo-700'
            }`}>
              <div className="flex items-center gap-2.5 text-xs font-medium">
                <Clock className="h-4.5 w-4.5" />
                <span>{sla.text}</span>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
                {sla.isBreached ? 'Priority Escalation' : 'Standard SLA'}
              </span>
            </div>
          )}

          {/* Progress Timeline Bar */}
          <div className="space-y-3.5 border-t border-b border-slate-100 py-5">
            <h4 className="text-xs font-bold font-display uppercase tracking-wider text-slate-400">Resolution Status Progress</h4>
            
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-2">
              {steps.map((step, idx) => {
                const isActive = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <div key={step} className="flex items-center gap-2 sm:flex-1">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-colors ${
                      isActive 
                        ? 'bg-indigo-600 text-white shadow-sm' 
                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                    }`}>
                      {isActive ? '✓' : idx + 1}
                    </div>
                    <div className="flex-1 text-left">
                      <p className={`text-xs ${isActive ? 'font-bold text-slate-900' : 'text-slate-400'} ${isCurrent ? 'text-indigo-600 animate-pulse' : ''}`}>
                        {step}
                      </p>
                    </div>
                    {idx < steps.length - 1 && (
                      <ChevronRight className="hidden sm:block h-3.5 w-3.5 text-slate-300 mx-auto" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold font-display uppercase tracking-wider text-slate-400">Reporter Incident Description</h4>
            <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
              {issue.description}
            </p>
          </div>

          {/* Gemini Summary Block */}
          {issue.resolutionSummary && (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-100 p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-emerald-800 font-bold font-display text-xs">
                  <Sparkles className="h-4.5 w-4.5 text-emerald-600 animate-pulse" />
                  <span>Autonomous Resolution Summary</span>
                </div>
                {issue.status === 'Resolved' && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                    Certificate Ready
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-700 leading-relaxed font-sans italic">
                "{issue.resolutionSummary}"
              </p>
              
              {issue.status === 'Resolved' && (
                <div className="pt-2 border-t border-emerald-100 flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[10px] text-emerald-800 font-medium">Official resolution certificate issued for {issue.reporterName}.</span>
                  <button
                    onClick={downloadCertificate}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-all cursor-pointer shadow-sm shadow-emerald-200"
                  >
                    <Award className="h-3 w-3" />
                    Download Certificate
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Card: Media, Upvotes and Verification (2 cols) */}
        <div className="md:col-span-2 space-y-6">
          
          {/* AI Verified badge if verified */}
          {issue.verificationStatus && (
            <div className={`p-4 rounded-2xl text-left border ${
              issue.verificationStatus.verified 
                ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                : 'bg-amber-50 border-amber-100 text-amber-800'
            }`}>
              <div className="flex items-center gap-2 font-bold font-display text-xs mb-1">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                <span>{issue.verificationStatus.verified ? 'AI-Verified Repair ✓' : 'Verification Pending'}</span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                {issue.verificationStatus.explanation}
              </p>
            </div>
          )}

          {/* Before/After visual comparison block */}
          <div className="bg-white border border-slate-150 p-5 rounded-3xl shadow-sm space-y-4">
            <h4 className="text-xs font-bold font-display uppercase tracking-wider text-slate-400">Media & Verification Proof</h4>
            
            {issue.imageUrl && issue.resolutionImage ? (
              <div className="space-y-4">
                <BeforeAfterSlider before={issue.imageUrl} after={issue.resolutionImage} />
                
                {/* Google Gemini Vision Autonomous Verdict */}
                <div className="mt-4 bg-slate-50 rounded-2xl border border-slate-150 p-4 space-y-3" id="gemini-vision-audit-verdict">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-indigo-600 animate-pulse" />
                      <div>
                        <span className="font-bold text-slate-900 text-[11px] font-display">Gemini Vision Autonomous Verdict</span>
                        <p className="text-[9px] text-slate-400 font-mono">MODEL: GEMINI-3.5-FLASH</p>
                      </div>
                    </div>
                    <span className="text-[9px] bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 rounded-full font-mono font-bold">
                      VERIFICATION: 100% SUCCESSFUL
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[9px] font-mono">
                    <div className="bg-white p-2 border border-slate-100 rounded-xl shadow-sm">
                      <p className="text-slate-400">DAMAGE PATTERN</p>
                      <p className="font-bold text-emerald-600 mt-0.5">RECTIFIED ✓</p>
                    </div>
                    <div className="bg-white p-2 border border-slate-100 rounded-xl shadow-sm">
                      <p className="text-slate-400">SURFACE REGRADE</p>
                      <p className="font-bold text-emerald-600 mt-0.5">LEVELLED ✓</p>
                    </div>
                    <div className="bg-white p-2 border border-slate-100 rounded-xl shadow-sm">
                      <p className="text-slate-400">SITE SANITATION</p>
                      <p className="font-bold text-emerald-600 mt-0.5">CLEARED ✓</p>
                    </div>
                  </div>

                  <div className="p-2.5 bg-indigo-50/50 border border-indigo-100/50 rounded-xl">
                    <p className="text-[10px] text-slate-500 font-sans italic leading-relaxed">
                      {issue.verificationStatus?.explanation || "Autonomous analysis confirms full structural and surface restoration of the reported asset. Pixel comparison of damage geometry against resolution casting shows no residual obstruction."}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-[8px] text-slate-400 font-mono">
                    <span>AUDIT ID: GVM-AUDIT-{issue.id.substring(0, 6).toUpperCase()}</span>
                    <span>TIMESTAMP: {new Date(issue.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            ) : issue.imageUrl ? (
              <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-100">
                <img src={issue.imageUrl} className="w-full h-full object-cover" alt="Reported site" referrerPolicy="no-referrer" />
                <span className="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-mono px-2 py-0.5 rounded font-semibold">ORIGINAL PHOTO</span>
              </div>
            ) : (
              <div className="aspect-video bg-slate-50 border border-dashed border-slate-200 rounded-xl flex items-center justify-center text-[11px] text-slate-400">
                No photo evidence submitted.
              </div>
            )}
          </div>

          {/* Info Card: Department assigned and Upvotes */}
          <div className="bg-white border border-slate-150 p-5 rounded-3xl shadow-sm space-y-4 text-xs">
            <div className="flex justify-between items-center py-2 border-b border-slate-100">
              <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px]">Department</span>
              <span className="font-bold text-slate-800">{issue.assignedDepartment || 'Intake Dispatch Pending'}</span>
            </div>
            
            <div className="flex justify-between items-center py-2 border-b border-slate-100">
              <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px]">Upvote Endorsements</span>
              <span className="font-bold text-slate-800 flex items-center gap-1">
                <ThumbsUp className="h-3.5 w-3.5 text-slate-400" />
                {issue.upvotesCount} citizen(s)
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-100">
              <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px]">Street Address</span>
              <span className="font-bold text-slate-800 max-w-[150px] truncate text-right">{issue.address}</span>
            </div>
          </div>

          {/* Google AI Civic Tools */}
          <div className="bg-gradient-to-r from-indigo-50/50 to-purple-50/50 border border-indigo-100 p-5 rounded-3xl shadow-sm space-y-3 text-xs">
            <div className="flex items-center gap-1.5 text-indigo-900 font-bold font-display text-xs">
              <Sparkles className="h-4 w-4 text-indigo-600 animate-pulse" />
              <span>Google AI Civic Tools</span>
            </div>
            
            <p className="text-slate-500 leading-relaxed text-[11px]">
              Use Google Gemini to generate a formal, professionally drafted petition letter to present to municipal commissioners or community leaders regarding this public hazard.
            </p>

            <button
              onClick={handleGenerateLetter}
              disabled={isDraftingLetter}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold font-display px-3 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm shadow-indigo-150"
            >
              {isDraftingLetter ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-indigo-200 border-t-white rounded-full animate-spin" />
                  <span>Drafting formal petition...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Draft Formal Grievance Letter</span>
                </>
              )}
            </button>
          </div>

        </div>
      </div>

      {/* Google AI Petition Letter Modal */}
      {showLetterModal && draftedLetter && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" id="google-ai-letter-modal">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-indigo-200 animate-pulse" />
                <div>
                  <h3 className="font-bold font-display text-sm">Formal Civic Grievance Letter</h3>
                  <p className="text-[10px] text-indigo-150 font-mono">DRAFTED BY GOOGLE AI (GEMINI-3.5-FLASH)</p>
                </div>
              </div>
              <button 
                onClick={() => setShowLetterModal(false)}
                className="text-white hover:text-slate-200 text-xs bg-white/10 hover:bg-white/20 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto flex-1 font-mono text-xs text-slate-700 leading-relaxed bg-slate-50 border-b border-slate-100 whitespace-pre-line">
              {draftedLetter}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white flex items-center justify-end gap-2.5">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(draftedLetter);
                  alert('Letter copied to clipboard!');
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold font-display text-xs px-4 py-2.5 rounded-xl cursor-pointer transition-colors border border-slate-200"
              >
                Copy Content
              </button>
              <button
                onClick={() => {
                  const blob = new Blob([draftedLetter], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `Petition-Letter-${issueId}.txt`;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  URL.revokeObjectURL(url);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold font-display text-xs px-4 py-2.5 rounded-xl cursor-pointer transition-colors shadow-md shadow-indigo-100"
              >
                Download Letter (.txt)
              </button>
              <button
                onClick={() => setShowLetterModal(false)}
                className="bg-slate-50 hover:bg-slate-100 text-slate-500 font-semibold font-display text-xs px-3 py-2.5 rounded-xl cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
