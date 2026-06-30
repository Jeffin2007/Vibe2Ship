import React, { useState } from 'react';
import { Issue, UserProfile } from '../types';
import { Trophy, Camera, Plus, CheckCircle, Clock, ArrowLeft, Image, Check, AlertCircle } from 'lucide-react';
import { isIssuePublic } from '../lib/locations';
import { compressImage } from '../lib/imageCompression';

interface MyReportsDashboardProps {
  currentUser: UserProfile | null;
  issues: Issue[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
}

export default function MyReportsDashboard({ currentUser, issues, onBack, onRefresh }: MyReportsDashboardProps) {
  const [activeEvidenceIssueId, setActiveEvidenceIssueId] = useState<string | null>(null);
  const [evidenceImage, setEvidenceImage] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  if (!currentUser) {
    return (
      <div className="py-24 text-center space-y-4">
        <p className="text-slate-500 text-sm">Please log in to view your reports dashboard.</p>
        <button onClick={onBack} className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-4 py-2 rounded-xl">
          Back to Map
        </button>
      </div>
    );
  }

  // Filter issues submitted by current user
  const myIssues = issues.filter(issue => issue.reporterId === currentUser.id);

  // File to base64 conversion with image compression
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedBase64 = await compressImage(file);
      setEvidenceImage(compressedBase64);
    } catch (err) {
      console.error('Error compressing evidence image:', err);
      // Fallback to original base64
      const reader = new FileReader();
      reader.onloadend = () => {
        setEvidenceImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEvidenceSubmit = async (e: React.FormEvent, issueId: string) => {
    e.preventDefault();
    if (!evidenceImage || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/corroborate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterId: currentUser.id,
          reporterName: currentUser.name,
          image: evidenceImage,
          note: evidenceNote
        })
      });

      if (!res.ok) throw new Error('Evidence sync failed');

      setEvidenceImage('');
      setEvidenceNote('');
      setActiveEvidenceIssueId(null);
      setSuccessMessage('Additional evidence successfully synchronized!');
      setTimeout(() => setSuccessMessage(''), 3000);
      await onRefresh();
    } catch (err) {
      console.error('Evidence submit failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Calculate points breakdown for an issue
  const calculateIssuePoints = (issue: Issue) => {
    let pts = 15; // standard report submission points
    let breakDown = ['Reported (+15 pts)'];
    
    // Add points for any corroborations uploaded
    const myCorrs = (issue.corroborations || []).filter(c => c.reporterId === currentUser.id);
    if (myCorrs.length > 0) {
      pts += myCorrs.length * 20;
      breakDown.push(`Evidence x${myCorrs.length} (+${myCorrs.length * 20} pts)`);
    }

    if (issue.status === 'Resolved') {
      pts += 50;
      breakDown.push('Resolved (+50 pts)');
    }

    return { total: pts, label: breakDown.join(' | ') };
  };

  return (
    <div className="space-y-6 text-left max-w-4xl mx-auto">
      
      {/* Back button header */}
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-900 text-xs font-semibold font-display transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Main Portal
      </button>

      {/* Profile Overview Card */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-3xl p-6 text-white border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5.5 w-5.5 text-amber-400 fill-amber-400" />
            <h2 className="text-xl font-bold font-display tracking-tight">Citizen Reputations Center</h2>
          </div>
          <p className="text-xs text-slate-400 max-w-xl leading-relaxed">
            Every submission, upvote, and photographic verification aids city services and rewards you with citizen reputation points. Keep reporting to unlock municipal hero badges!
          </p>
        </div>

        <div className="shrink-0 flex items-center gap-6 divide-x divide-slate-800 bg-black/30 p-4 rounded-2xl border border-slate-800">
          <div className="text-center px-2">
            <span className="block text-[10px] uppercase font-mono font-bold tracking-wider text-slate-400">Total Points</span>
            <span className="text-2xl font-black text-amber-400">{currentUser.points}</span>
          </div>
          <div className="text-center pl-6 pr-2">
            <span className="block text-[10px] uppercase font-mono font-bold tracking-wider text-slate-400">Unresolved Tickets</span>
            <span className="text-2xl font-black text-indigo-400">
              {myIssues.filter(i => i.status !== 'Resolved').length}
            </span>
          </div>
        </div>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center gap-2 text-xs font-semibold">
          <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Grid: Badges (left) and Reports List (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Unlocked Badges side column */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white border border-slate-150 p-5 rounded-3xl shadow-sm space-y-4">
            <h3 className="text-xs font-bold font-display uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              Citizen Badges Unlocked ({currentUser.badges.length})
            </h3>
            
            <div className="grid grid-cols-2 gap-3">
              {currentUser.badges.map((badge) => (
                <div key={badge} className="bg-indigo-50/50 hover:bg-indigo-50/85 border border-indigo-100 rounded-2xl p-3 text-center flex flex-col items-center justify-center gap-1.5 transition-colors">
                  <div className="w-9 h-9 rounded-full bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase shadow-sm">
                    🏅
                  </div>
                  <span className="text-[10px] font-bold text-slate-700 line-clamp-1">{badge}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reports List Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-150 p-6 rounded-3xl shadow-sm space-y-5">
            <h3 className="text-xs font-bold font-display uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              Your Filed Service Reports ({myIssues.length})
            </h3>

            {myIssues.length === 0 ? (
              <div className="py-16 text-center space-y-2 text-slate-400">
                <AlertCircle className="h-8 w-8 mx-auto text-slate-300 animate-pulse" />
                <p className="text-xs">You haven't submitted any reports yet.</p>
                <p className="text-[10px] text-slate-400">Click on the main map to report your first local defect.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {myIssues.map((issue) => {
                  const pointsInfo = calculateIssuePoints(issue);
                  return (
                    <div key={issue.id} className="border border-slate-100 rounded-2xl p-4.5 bg-slate-50/50 hover:bg-slate-50 transition-colors text-xs flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-slate-800">
                              {issue.type.replace('_', ' ').toUpperCase()} Site
                            </p>
                            {isIssuePublic(issue.issueCategory || issue.type) ? (
                              <span className="text-[8px] font-bold bg-slate-100 text-slate-650 border border-slate-200 px-1.5 py-0.5 rounded font-mono">
                                🌐 Public
                              </span>
                            ) : (
                              <span className="text-[8px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded font-mono animate-pulse">
                                🔒 Private
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono">Ticket #{issue.id} | Reported {new Date(issue.createdAt).toLocaleDateString()}</p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-extrabold uppercase tracking-wide font-mono px-2 py-0.5 rounded-lg ${
                            issue.status === 'Resolved' ? 'bg-green-100 text-green-700' :
                            issue.status === 'In Progress' ? 'bg-blue-50 text-blue-700 animate-pulse' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            {issue.status}
                          </span>
                          
                          <span className="bg-amber-100/70 text-amber-700 border border-amber-200/50 font-bold px-2 py-0.5 rounded-lg text-[10px]">
                            {pointsInfo.total} pts earned
                          </span>
                        </div>
                      </div>

                      <p className="text-slate-600 leading-relaxed text-xs bg-white p-3 rounded-xl border border-slate-100">
                        {issue.description}
                      </p>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-2.5">
                        <span>Breakdown: {pointsInfo.label}</span>
                        
                        {issue.status !== 'Resolved' && (
                          <button
                            onClick={() => setActiveEvidenceIssueId(
                              activeEvidenceIssueId === issue.id ? null : issue.id
                            )}
                            className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            Add More Evidence
                          </button>
                        )}
                      </div>

                      {/* Evidence Upload Form inside issue expansion */}
                      {activeEvidenceIssueId === issue.id && (
                        <form 
                          onSubmit={(e) => handleEvidenceSubmit(e, issue.id)}
                          className="mt-3 p-4 bg-white border border-slate-150 rounded-xl space-y-3"
                        >
                          <div className="space-y-1">
                            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Upload Additional Photo Evidence</span>
                            
                            <div className="flex items-center gap-3">
                              <label className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-indigo-500 rounded-lg p-4 cursor-pointer hover:bg-slate-50 transition-colors">
                                {evidenceImage ? (
                                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                                    <Check className="h-4 w-4" />
                                    Photo Selected
                                  </div>
                                ) : (
                                  <div className="flex flex-col items-center gap-1 text-slate-500">
                                    <Camera className="h-5 w-5 stroke-[1.5px]" />
                                    <span className="text-[10px] font-medium">Click to select photo</span>
                                  </div>
                                )}
                                <input 
                                  type="file" 
                                  accept="image/*" 
                                  onChange={handleImageUpload}
                                  className="hidden" 
                                />
                              </label>

                              {evidenceImage && (
                                <img 
                                  src={evidenceImage} 
                                  className="w-16 h-16 object-cover rounded-lg border" 
                                  alt="Preview" 
                                />
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Observation Notes</span>
                            <input 
                              type="text"
                              value={evidenceNote}
                              onChange={(e) => setEvidenceNote(e.target.value)}
                              placeholder="Describe your additional observations..."
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs placeholder-slate-400 focus:bg-white focus:outline-indigo-500"
                            />
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveEvidenceIssueId(null);
                                setEvidenceImage('');
                                setEvidenceNote('');
                              }}
                              className="px-2.5 py-1 text-[10px] font-bold text-slate-500 hover:text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={!evidenceImage || isSubmitting}
                              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded-lg cursor-pointer disabled:opacity-50 flex items-center gap-1"
                            >
                              {isSubmitting ? 'Syncing...' : 'Upload Evidence'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
