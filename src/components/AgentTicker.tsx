import React, { useEffect, useRef } from 'react';
import { AgentLog } from '../types';
import { Terminal, Shield } from 'lucide-react';

interface AgentTickerProps {
  logs: AgentLog[];
}

export default function AgentTicker({ logs }: AgentTickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to newest entry
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  // Max 20 logs visible
  const visibleLogs = [...logs].slice(-20);

  const formatLogEntry = (log: AgentLog) => {
    const agentName = `${log.agent} Agent`;
    const action = log.action;
    
    // Extract issue ID
    let issueId = '';
    const issueMatch = log.details.match(/(issue-\d+|#[A-Z]+-\d+|#\d+)/i);
    if (issueMatch) {
      issueId = issueMatch[1];
    } else if (log.details.includes('Ticket #')) {
      const part = log.details.split('Ticket #')[1];
      issueId = part ? part.split(' ')[0] : '';
    }

    // Abbreviate and sanitize issue ID for clean look
    if (issueId) {
      issueId = issueId.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").trim();
      if (issueId.toLowerCase().startsWith('issue')) {
        issueId = `#ISS-${issueId.substring(issueId.length - 4)}`;
      } else {
        issueId = `#${issueId}`;
      }
    } else {
      issueId = '#GLOBAL';
    }

    const timeStr = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `[${agentName}] → [${action}] → ${issueId} at ${timeStr}`;
  };

  const getAgentColor = (agent: AgentLog['agent']) => {
    switch (agent) {
      case 'Intake': return 'text-pink-400';
      case 'Validation': return 'text-emerald-400';
      case 'Routing': return 'text-blue-400';
      case 'Tracker': return 'text-amber-400';
      case 'Insights': return 'text-purple-400';
      default: return 'text-slate-400';
    }
  };

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 shadow-xl text-left space-y-3 font-mono text-xs">
      <div className="flex items-center justify-between border-b border-slate-900 pb-2.5">
        <div className="flex items-center gap-1.5 text-slate-300 font-bold uppercase tracking-widest text-[10px]">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <span>Autonomous Agent Activity Ticker</span>
        </div>
        <div className="flex items-center gap-1 text-[9px] text-slate-500 font-semibold uppercase">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
          <span>DISPATCH BUS</span>
        </div>
      </div>

      <div 
        ref={containerRef}
        className="space-y-2 max-h-[160px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 pr-1 select-text leading-relaxed text-[11px] text-slate-300"
      >
        {visibleLogs.length === 0 ? (
          <div className="py-8 text-center text-slate-650 italic text-[10px]">
            &gt;_ Awaiting multi-agent telemetry stream...
          </div>
        ) : (
          visibleLogs.map((log, idx) => (
            <div key={idx} className="flex items-start gap-1.5 hover:bg-slate-900/50 py-0.5 rounded px-1 transition-colors">
              <span className="text-slate-600 shrink-0 select-none">&gt;_</span>
              <p className="break-all">
                <span className={`font-bold ${getAgentColor(log.agent)}`}>
                  [{log.agent} Agent]
                </span>
                {' → '}
                <span className="text-slate-200">{log.action}</span>
                {' → '}
                <span className="text-indigo-400 font-bold">{formatLogEntry(log).split(' → ')[2].split(' at ')[0]}</span>
                {' at '}
                <span className="text-slate-500">{formatLogEntry(log).split(' at ')[1]}</span>
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
