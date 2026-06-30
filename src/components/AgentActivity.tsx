/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AgentLog } from '../types';
import { Terminal, Shield, ChevronRight, Activity, Cpu } from 'lucide-react';

interface AgentActivityProps {
  logs: AgentLog[];
  onTriggerMockSLA: () => Promise<void>;
  isTriggeringSLA: boolean;
}

export default function AgentActivity({
  logs,
  onTriggerMockSLA,
  isTriggeringSLA
}: AgentActivityProps) {

  const getAgentBadgeColor = (agent: AgentLog['agent']) => {
    switch (agent) {
      case 'Intake':
        return 'bg-pink-100 text-pink-700 border-pink-200';
      case 'Validation':
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Routing':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'Tracker':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'Insights':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-5">
      
      {/* Simulation Operations Deck and Intro */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-left">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-mono font-bold tracking-widest uppercase">
            <Activity className="h-4 w-4 animate-pulse" />
            Autonomous Multi-Agent Loop
          </div>
          <h3 className="text-lg font-display font-semibold">Live System Footprint traces</h3>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xl">
            Our civic system operates through five independent micro-agents. They interact asynchronously using pub/sub styled database triggers to classify, deduplicate, route, verify, and document issues.
          </p>
        </div>

        <div className="shrink-0 space-y-2">
          <button
            disabled={isTriggeringSLA}
            onClick={onTriggerMockSLA}
            className="w-full md:w-auto bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-medium font-display text-xs py-2 px-3 rounded-xl shadow border border-emerald-400/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Cpu className={`h-4 w-4 ${isTriggeringSLA ? 'animate-spin' : ''}`} />
            Trigger SLA Autonomy Run
          </button>
          <p className="text-[10px] text-slate-500 font-mono text-center md:text-right">Simulate periodic cron tasks.</p>
        </div>
      </div>

      {/* Grid containing logs terminal and agents definitions */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* Left: Terminal Console Log Stream */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-2xl lg:col-span-3 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Terminal className="h-4 w-4 text-emerald-400" />
              Agent Console Logs
            </h4>
            <div className="flex items-center gap-1.5 font-mono text-[9px] text-slate-500 font-semibold uppercase">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
              Monitoring Bus
            </div>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[440px] pr-1 font-mono text-xs text-left scrollbar-thin scrollbar-thumb-slate-800">
            {logs.length === 0 ? (
              <div className="py-24 text-center text-slate-600 text-xs">
                &gt;_ Awaiting system logs telemetry...
              </div>
            ) : (
              logs.map((log, idx) => (
                <div key={idx} className="border-b border-slate-900 pb-2.5 last:border-0 last:pb-0 flex items-start gap-2">
                  <span className="text-slate-600 shrink-0 text-[10px] select-none mt-0.5">&gt;_</span>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[9px] font-bold border px-1.5 py-0.5 rounded uppercase ${getAgentBadgeColor(log.agent)}`}>
                        {log.agent}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">{log.action}</span>
                      <span className="text-[10px] text-slate-600">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-slate-300 text-[11px] leading-relaxed break-all font-sans">{log.details}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Agent Definition Sheets */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm lg:col-span-2 space-y-4 flex flex-col justify-between">
          <div className="space-y-4 text-left">
            <div className="border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold font-display uppercase tracking-wider text-slate-900">
                Agent Directory & Duties
              </h4>
            </div>

            <div className="space-y-3.5 text-xs">
              
              {/* Agent 1 */}
              <div className="space-y-0.5 border-l-2 border-pink-500 pl-3">
                <h5 className="font-bold text-slate-800">1. Intake Agent (AI Vision)</h5>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Triggers on submission. Uses Gemini Vision to parse photos, auto-categorize problems, grade severity (1-10) and verify mapping targets.
                </p>
              </div>

              {/* Agent 2 */}
              <div className="space-y-0.5 border-l-2 border-emerald-500 pl-3">
                <h5 className="font-bold text-slate-800">2. Validation Agent (Clustering)</h5>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Performs geometric duplicate scans in a 100m radius. Gathers voter testimony, automatically validating tickets when thresholds (3+ votes) match.
                </p>
              </div>

              {/* Agent 3 */}
              <div className="space-y-0.5 border-l-2 border-blue-500 pl-3">
                <h5 className="font-bold text-slate-800">3. Routing Agent (SLA Dispatch)</h5>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Assigns validated tickets to appropriate civil departments, setting up 72-hour notifications and triggering escalation warnings if SLA deadlines decay.
                </p>
              </div>

              {/* Agent 4 */}
              <div className="space-y-0.5 border-l-2 border-amber-500 pl-3">
                <h5 className="font-bold text-slate-800">4. Tracker Agent (Resolution)</h5>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Verifies field repairs, logs completion delay, feeds the dashboard records, and distributes gamification points & badges to active reporting contributors.
                </p>
              </div>

              {/* Agent 5 */}
              <div className="space-y-0.5 border-l-2 border-purple-500 pl-3">
                <h5 className="font-bold text-slate-800">5. Insights Agent (Trends Generator)</h5>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Sweeps database statistics, projects hotspot groupings, and auto-generates smart, public-facing Markdown trends using Gemini-Pro models.
                </p>
              </div>

            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>Community Hero Engine v1.0</span>
            <span className="flex items-center gap-1.5"><Shield className="h-3.5 w-3.5 text-emerald-500" /> Secure Tracing</span>
          </div>
        </div>

      </div>

    </div>
  );
}
