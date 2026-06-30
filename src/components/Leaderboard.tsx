/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserProfile } from '../types';
import { Trophy, Award, Shield, Compass, Zap, HelpCircle } from 'lucide-react';

interface LeaderboardProps {
  users: UserProfile[];
  currentUser: UserProfile | null;
}

export default function Leaderboard({
  users,
  currentUser
}: LeaderboardProps) {

  const getBadgeIcon = (badge: string) => {
    switch (badge) {
      case 'First Responder':
        return <Zap className="h-4.5 w-4.5 text-yellow-500 fill-yellow-100" />;
      case 'Power Reporter':
        return <Trophy className="h-4.5 w-4.5 text-indigo-500 fill-indigo-100" />;
      case 'Eco Watcher':
        return <Compass className="h-4.5 w-4.5 text-emerald-500 fill-emerald-100" />;
      case 'Illuminator':
        return <Award className="h-4.5 w-4.5 text-amber-500 fill-amber-100" />;
      default:
        return <Shield className="h-4.5 w-4.5 text-slate-500 fill-slate-100" />;
    }
  };

  const getBadgeDescription = (badge: string) => {
    switch (badge) {
      case 'First Responder':
        return 'Logged at least 1 infrastructure issue.';
      case 'Power Reporter':
        return 'Contributed 5+ verified community reports.';
      case 'Eco Watcher':
        return 'Assisted in resolving environmental waste or leaks.';
      case 'Illuminator':
        return 'Helped fix local streetlamp / light issues.';
      default:
        return 'Active verified community resident.';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-6">

      {/* Left: Top Citizen Leaderboard list */}
      <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm md:col-span-3 space-y-4">
        <div className="border-b border-slate-100 pb-3 flex items-center gap-1.5">
          <Trophy className="h-5 w-5 text-amber-500" />
          <h4 className="text-sm font-bold font-display uppercase tracking-wider text-slate-900">
            Top Community Contributors
          </h4>
        </div>

        <div className="space-y-2">
          {users.map((user, idx) => {
            const isMe = currentUser?.id === user.id;
            const rank = idx + 1;

            return (
              <div 
                key={user.id}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-150 ${
                  isMe ? 'bg-amber-50/40 border-amber-200 ring-1 ring-amber-100' : 'bg-slate-50/40 border-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded-lg font-mono font-bold flex items-center justify-center text-xs ${
                    rank === 1 ? 'bg-amber-100 text-amber-700' :
                    rank === 2 ? 'bg-slate-200 text-slate-700' :
                    rank === 3 ? 'bg-blue-100 text-blue-700' :
                    'text-slate-400'
                  }`}>
                    #{rank}
                  </div>
                  <div className="space-y-0.5 text-left">
                    <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      {user.name} {isMe && <span className="text-[9px] font-mono bg-amber-500 text-white font-black px-1 rounded">You</span>}
                    </p>
                    <div className="flex gap-1">
                      {user.badges.slice(0, 3).map((badge, bidx) => (
                        <span key={bidx} className="text-[8px] bg-slate-100 border border-slate-200 text-slate-500 rounded px-1.5 py-0.5 font-sans">
                          {badge}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="text-right flex flex-col items-end">
                  <span className="font-mono font-bold text-xs text-slate-900">{user.points} pts</span>
                  <span className="text-[9px] text-slate-400">{user.reportsCount} reports</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Gamification Badge Guide */}
      <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm md:col-span-2 space-y-4">
        <div className="border-b border-slate-100 pb-3 flex items-center gap-1.5">
          <Award className="h-5 w-5 text-indigo-500" />
          <h4 className="text-sm font-bold font-display uppercase tracking-wider text-slate-900">
            Civic Badge Handbook
          </h4>
        </div>

        <div className="space-y-4">
          {['First Responder', 'Power Reporter', 'Eco Watcher', 'Illuminator'].map((badge) => (
            <div key={badge} className="flex gap-3.5 items-start">
              <div className="p-2.5 bg-slate-50 border border-slate-150 rounded-xl shrink-0">
                {getBadgeIcon(badge)}
              </div>
              <div className="space-y-0.5 text-left">
                <h5 className="text-xs font-bold text-slate-800">{badge}</h5>
                <p className="text-[10px] text-slate-500 leading-relaxed">{getBadgeDescription(badge)}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tip section */}
        <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl text-[10px] text-slate-400 font-mono text-left leading-relaxed mt-4">
          <HelpCircle className="h-3.5 w-3.5 text-indigo-400 float-left mr-1.5 mt-0.5" />
          Earn points by reporting civic defects (+15 pts), adding proof corroborations (+20 pts) or when your tickets are successfully repaired by departments (+50 pts!).
        </div>
      </div>

    </div>
  );
}
