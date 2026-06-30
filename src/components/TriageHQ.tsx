/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Issue } from '../types';
import { ShieldAlert, Trash2, ArrowUpDown, Hammer, CheckSquare, Clock, MapPin, AlertCircle } from 'lucide-react';

interface TriageHQProps {
  issues: Issue[];
  onUpdateStatus: (issueId: string, status: 'In Progress' | 'Resolved') => Promise<void>;
  isUpdating: string | null;
}

export default function TriageHQ({
  issues,
  onUpdateStatus,
  isUpdating
}: TriageHQProps) {
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);

  // Filter out duplicate and already resolved issues to focus on active priority backlog!
  const activeBacklog = issues
    .filter(i => !i.isDuplicate && i.status !== 'Resolved')
    // Sorted strictly by Multi-Factor Triage Score in descending order (Urgency)
    .sort((a,b) => b.triageScore - a.triageScore);

  const getSeverityBadgeClass = (severity: number) => {
    if (severity >= 8) return 'bg-red-100 text-red-700 border-red-200';
    if (severity >= 5) return 'bg-amber-100 text-amber-700 border-amber-200';
    return 'bg-blue-100 text-blue-700 border-blue-200';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      
      {/* Left Backlog: Priority Queue */}
      <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm lg:col-span-3 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="space-y-0.5">
            <span className="text-[9px] font-mono text-indigo-600 font-bold uppercase bg-indigo-50 px-2 py-0.5 rounded-full">Option 2 Urgency Engine</span>
            <h4 className="text-sm font-bold font-display uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <ShieldAlert className="h-4.5 w-4.5 text-indigo-600" />
              Prioritized Resolution Queue
            </h4>
          </div>
          <span className="text-xs font-mono font-bold text-slate-500 bg-slate-50 border border-slate-100 px-2.5 py-1 rounded-lg">
            {activeBacklog.length} Active Tickets
          </span>
        </div>

        {/* Info box explaining triage prioritization algorithm */}
        <div className="bg-slate-50/70 border border-slate-200/50 rounded-xl p-3 flex gap-2.5 text-[11px] text-slate-500 leading-relaxed">
          <AlertCircle className="h-4 w-4 text-indigo-500 shrink-0" />
          <p>
            <strong className="text-slate-700 font-semibold">Smart Priorities Formula:</strong> Open tickets are dynamically prioritized based on a three-factor scoring matrix checking <strong className="text-slate-700 font-semibold">severity code (AI Vision Assessment)</strong> × <strong className="text-slate-700 font-semibold">citizen verify upvotes</strong> × <strong className="text-slate-700 font-semibold">pedestrian density</strong> × <strong className="text-indigo-600">triage age decay</strong> to prevent ticket starvation.
          </p>
        </div>

        <div className="space-y-2.5 overflow-y-auto max-h-[480px] pr-1">
          {activeBacklog.length === 0 ? (
            <div className="py-16 text-center text-slate-400 font-mono text-xs flex flex-col items-center justify-center gap-2">
              <CheckSquare className="h-8 w-8 text-slate-300" />
              Outstanding backlog cleared! Great job civic maintenance team.
            </div>
          ) : (
            activeBacklog.map((issue) => {
              const matchesSelected = selectedIssue?.id === issue.id;
              
              return (
                <div 
                  key={issue.id}
                  onClick={() => setSelectedIssue(issue)}
                  className={`border rounded-xl p-4 transition-all duration-150 cursor-pointer text-left flex flex-col justify-between gap-3 ${
                    matchesSelected ? 'bg-indigo-50/40 border-indigo-200 shadow-sm ring-1 ring-indigo-100' : 'bg-slate-50/30 border-slate-100 hover:bg-slate-50/70 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs uppercase tracking-wide font-display text-slate-900">
                          {issue.type.replace('_', ' ')}
                        </span>
                        <span className={`text-[9px] border px-1.5 py-0.5 rounded font-bold ${getSeverityBadgeClass(issue.severity)}`}>
                          Severity {issue.severity}/10
                        </span>
                        <span className="text-[10px] font-mono text-indigo-600 font-bold">
                          ★ Triage score {issue.triageScore}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-1">{issue.description}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        issue.status === 'Assigned' ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                        'bg-blue-50 text-blue-600 border border-blue-100'
                      }`}>
                        {issue.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100/60 pt-2.5 font-mono">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 max-w-[120px] truncate"><MapPin className="h-3 w-3 shrink-0" /> {issue.address}</span>
                      <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider text-[8px]">
                        Traffic: {issue.footTrafficLevel}
                      </span>
                    </div>
                    <span>{new Date(issue.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Details: Repair Action Suite */}
      <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm lg:col-span-2 flex flex-col justify-between space-y-4 min-h-[400px]">
        {!selectedIssue ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2 mt-20">
            <Hammer className="h-8 w-8 text-slate-300 stroke-[1.5px] animate-bounce" />
            <p className="text-xs font-mono">Select an active ticket from the backlog queue to open repair tools & SLA logs.</p>
          </div>
        ) : (
          <div className="space-y-4 flex flex-col height-full justify-between h-full">
            <div className="space-y-3.5">
              
              {/* Header */}
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-bold tracking-wider">Site Repairs Desk</span>
                  <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                    Score: {selectedIssue.triageScore}
                  </span>
                </div>
                <h4 className="text-base font-bold font-display text-slate-900 mt-1 flex items-center gap-1.5">
                  Task #{selectedIssue.id.split('-').pop()} — {selectedIssue.type.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}
                </h4>
              </div>

              {/* Specs */}
              <div className="space-y-2.5">
                {selectedIssue.imageUrl && (
                  <div className="w-full h-32 rounded-xl border border-slate-100 overflow-hidden bg-slate-50">
                    <img 
                      src={selectedIssue.imageUrl} 
                      alt="Damaged site context" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
                
                <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-100 p-3 rounded-xl">
                  <strong className="text-slate-800 font-semibold block mb-1">Citizen Narrative:</strong>
                  "{selectedIssue.description}"
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="bg-slate-50 border border-slate-100 p-2 rounded-lg">
                    <span className="text-slate-400 font-bold block bg-transparent mb-0.5">Assigned Agency</span>
                    <span className="font-semibold text-slate-800 break-words">{selectedIssue.assignedDepartment}</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 p-2 rounded-lg">
                    <span className="text-slate-400 font-bold block bg-transparent mb-0.5">Reported By</span>
                    <span className="font-semibold text-slate-800">{selectedIssue.reporterName}</span>
                  </div>
                </div>

                {/* Agent Activity Traces pertaining to this specific issue */}
                <div className="border border-slate-100 rounded-xl overflow-hidden mt-4">
                  <div className="bg-indigo-950 text-white p-2 text-[10px] font-mono font-bold tracking-widest uppercase">
                    Core Agent Footprints
                  </div>
                  <div className="p-3 bg-slate-900 text-slate-300 font-mono text-[9px] space-y-2 max-h-[140px] overflow-y-auto">
                    {selectedIssue.agentLogs && selectedIssue.agentLogs.map((log, idx) => (
                      <div key={idx} className="border-b border-slate-800/60 pb-1.5 last:border-0 last:pb-0">
                        <div className="flex items-center justify-between text-slate-400 mb-0.5 font-bold">
                          <span>🤖 {log.agent} Agent</span>
                          <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-slate-200 text-[10px]">{log.details}</p>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>

            {/* Action buttons footer */}
            <div className="border-t border-slate-100 pt-4 mt-6">
              {selectedIssue.status === 'Assigned' ? (
                <div className="space-y-2">
                  <button
                    disabled={isUpdating === selectedIssue.id}
                    onClick={async () => {
                      await onUpdateStatus(selectedIssue.id, 'In Progress');
                      // Update active state in-place for fast response
                      setSelectedIssue({ ...selectedIssue, status: 'In Progress' });
                    }}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium font-display text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Hammer className="h-4 w-4" />
                    Dispatch Repair trucks (Set In Progress)
                  </button>
                  <p className="text-[10px] text-center text-slate-400 font-mono">Move ticket to In Progress status and dispatch municipal teams.</p>
                </div>
              ) : selectedIssue.status === 'In Progress' ? (
                <div className="space-y-2">
                  <button
                    disabled={isUpdating === selectedIssue.id}
                    onClick={async () => {
                      await onUpdateStatus(selectedIssue.id, 'Resolved');
                      setSelectedIssue(null); // Clear panel on success
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium font-display text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <CheckSquare className="h-4 w-4" />
                    Resolve & Close Ticket (Set Resolved)
                  </button>
                  <p className="text-[10px] text-center text-slate-400 font-mono">Verify repair completion. Will trigger citizen score rewards & badge updates.</p>
                </div>
              ) : (
                <div className="py-2 text-center text-slate-400 font-mono text-[11px]">
                  ✓ This task is fully resolved.
                </div>
              )}
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
