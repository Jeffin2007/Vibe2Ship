/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ShieldAlert, Phone, HelpCircle, Sparkles, Send, Library, RefreshCw, AlertOctagon,
  Building, Shield, FileText, Users, Heart, Zap, Wrench, Info, ExternalLink
} from 'lucide-react';

export default function CitizenSupport() {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<string>('');
  const [isAsking, setIsAsking] = useState(false);

  // Ready questions for citizens
  const presetQuestions = [
    'How do I earn Citizen Badges & Reward Points?',
    'What types of infrastructure issues are handled by the Water Resources Council?',
    'Are there any unresolved water leaks or potholes currently reported?',
    'Who should I call if there is a massive active gas leak on my block?'
  ];

  const handleAskQuestion = async (text: string) => {
    if (!text.trim() || isAsking) return;
    setIsAsking(true);
    setResponse('');
    
    try {
      const res = await fetch('/api/support/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query: text })
      });
      
      if (!res.ok) {
        throw new Error('Support engine took too long to respond.');
      }
      
      const data = await res.json();
      setResponse(data.answer);
    } catch (err) {
      console.error(err);
      setResponse(`### ⚠️ Connection Optimizations Required
I apologize! The AI Support Bureau was unable to fetch a response. 

**Quick Guide**:
- **Point System**: Report Defects (+15 pts), Witness Corroborations (+20 pts).
- **Emergencies**: For live hazards or life-threatening dangers, please call **112** immediately.`);
    } finally {
      setIsAsking(false);
    }
  };

  const helplineDirectory = [
    { name: 'National Emergency Services', phone: '112', role: 'Active fires, physical accidents, or direct risk to human safety', icon: <AlertOctagon className="h-4.5 w-4.5 text-red-500 fill-red-100" /> },
    { name: 'Water Board & Civic Helpline', phone: '1916', role: 'Major leaks, sewer overflow, flood main breaks, and dry supply', icon: <Phone className="h-4.5 w-4.5 text-blue-500" /> },
    { name: 'Electricity Outage & Sparks line', phone: '1912', role: 'Dangling electric cables, live sparking wires, and transformer fire', icon: <Phone className="h-4.5 w-4.5 text-amber-500" /> },
    { name: 'BBMP Municipal Helpdesk', phone: '1800-425-3800', role: 'General non-urgent municipality info, waste and road concerns', icon: <HelpCircle className="h-4.5 w-4.5 text-indigo-500" /> }
  ];

  const departmentDirectories = [
    {
      name: "Municipal Administration / Water Supply",
      description: "For civic issues like waste, broken streetlights, water logging, and blocked drains.",
      portal: "Tiruchirappalli City Municipal Corporation",
      portalHint: "Local grievances can be raised directly with the Tiruchirappalli City Municipal Corporation.",
      icon: <Building className="h-5 w-5 text-indigo-600" />,
      bg: "from-indigo-50/50 to-indigo-100/10 border-indigo-100/70",
      highlights: ["Waste & Solid Waste Management", "Broken Streetlights & Hazards", "Water Logging on Roadways", "Blocked Drains & Sewer Backups"]
    },
    {
      name: "Police Department",
      description: "For law and order, traffic violations, missing persons, and stolen property.",
      portal: "Tamil Nadu Police - Citizen Portal",
      portalHint: "File reports online via the Tamil Nadu Police - Citizen Portal or contact local district stations.",
      icon: <Shield className="h-5 w-5 text-sky-600" />,
      bg: "from-sky-50/50 to-sky-100/10 border-sky-100/70",
      highlights: ["Law & Order / Security", "Traffic Violations Reporting", "Missing Persons Assistance", "Stolen Property & Vehicle Theft"]
    },
    {
      name: "Revenue and Disaster Management",
      description: "For issues regarding land, community certificates, and disaster/emergency relief.",
      portal: "E-Sevai & Revenue Portal",
      portalHint: "Apply for Community Certificates, Nativity Proofs, Patta Transfers, and register Disaster relief claims.",
      icon: <FileText className="h-5 w-5 text-amber-600" />,
      bg: "from-amber-50/50 to-amber-100/10 border-amber-100/70",
      highlights: ["Land Surveys & Boundary Disputes", "Community, Income & Nativity Certificates", "Disaster damage compensation", "Severe weather & Flood warning response"]
    },
    {
      name: "Social Welfare & Women Empowerment",
      description: "For matters concerning the protection, welfare, or rights of women, children, and senior citizens.",
      portal: "Directorate of Social Welfare",
      portalHint: "Register protection violations, report senior abandonment, or apply for state pension benefits.",
      icon: <Users className="h-5 w-5 text-rose-600" />,
      bg: "from-rose-50/50 to-rose-100/10 border-rose-100/70",
      highlights: ["Women Protection & Helpline Services", "Child Rights & Safety", "Senior Citizen Pension Schemes"]
    },
    {
      name: "Public Health and Family Welfare",
      description: "Handles complaints regarding public health services, sanitation, and medical facilities.",
      portal: "TN Health Department Desk",
      portalHint: "Register medical service grievances, report unhygienic local clinics, or alert on stagnant mosquito pools.",
      icon: <Heart className="h-5 w-5 text-emerald-600" />,
      bg: "from-emerald-50/50 to-emerald-100/10 border-emerald-100/70",
      highlights: ["Primary Health Centre Attendance", "Medicines & Medical Supplies", "Stagnant Water / Dengue Prevention", "Adulterated & Unhygienic Food"]
    },
    {
      name: "Electricity (TANGEDCO)",
      description: "Manages power outages, billing complaints, and electrical safety hazards.",
      portal: "TANGEDCO Minnal Helpdesk",
      portalHint: "Submit local blackouts, request meter replacements, or report sparking transformer hazards.",
      icon: <Zap className="h-5 w-5 text-yellow-600" />,
      bg: "from-yellow-50/50 to-yellow-100/10 border-yellow-100/70",
      highlights: ["Prolonged Grid Outages", "Billing Disputes & Faulty Meters", "Dangling Cable / Transformer Sparks"]
    },
    {
      name: "Road Issues & Highways Maintenance",
      description: "For potholes, damaged highways, broken pavements, missing lane markings, and road-related hazards.",
      portal: "Highways Department & PWD Desk",
      portalHint: "File complaints for state highway damages, broken public pavements, dangerous unmarked speed breakers, or structural defects.",
      icon: <Wrench className="h-5 w-5 text-orange-600" />,
      bg: "from-orange-50/50 to-orange-100/10 border-orange-100/70",
      highlights: ["Highway & Arterial Road Potholes", "Damaged Sidewalks & Broken Pavements", "Unmarked or Broken Speed Bumps", "Structural cracks in Bridges / Flyovers"]
    }
  ];

  return (
    <div id="citizen-support-hub-panel" className="space-y-6 text-left">
      
      {/* Top Banner Wording */}
      <div className="bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 rounded-3xl p-6 text-white shadow-md space-y-2">
        <h2 className="text-xl font-bold font-display tracking-tight flex items-center gap-2">
          <Library className="h-5.5 w-5.5 stroke-[2px]" />
          Citizen Safe Guidance & Help Desk
        </h2>
        <p className="text-xs text-indigo-100 max-w-2xl leading-relaxed">
          Welcome to the direct support portal. Our priority is to protect, guide, and empower local residents in maintaining clear local infrastructure, supporting transparency, and resolving problems.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* Left Side: Emergency Guidance & Resources Matrix (3 columns) */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* URGENT EMERGENCY CALL warning matrix box */}
          <div className="bg-red-50 border-2 border-red-200/80 rounded-2xl p-4.5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 text-red-700 font-bold font-display uppercase tracking-wide text-xs">
              <ShieldAlert className="h-5.5 w-5.5 text-red-600 animate-pulse shrink-0" />
              <span>Critical Emergency Action Required?</span>
            </div>
            
            <p className="text-xs text-red-800 leading-relaxed">
              If you witness an <strong className="font-extrabold text-red-900">immediate threat to health or physical safety</strong>—such as active sparks, structural failures near high-traffic lanes, or heavy gas odors, **DO NOT FILE A WEB TICKET**. Dial the respective emergency helpline right away.
            </p>

            <div className="bg-white/80 border border-red-100 rounded-xl p-2.5 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-[9px] uppercase tracking-wider font-mono font-bold text-red-400">Severe Danger Line</span>
                <p className="text-xs font-black text-red-950 font-display">Immediate Police/Fire Help</p>
              </div>
              <a 
                href="tel:112" 
                className="bg-red-600 hover:bg-red-700 text-white font-mono font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-sm cursor-pointer transition-colors"
              >
                CALL 112
              </a>
            </div>
          </div>

          {/* Directory card */}
          <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm space-y-4">
            <div className="border-b border-secondary pb-2">
              <h4 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 font-sans">
                Non-Emergency Toll Directories
              </h4>
            </div>

            <div className="space-y-3.5">
              {helplineDirectory.map((desk, idx) => (
                <div key={idx} className="bg-slate-50/50 hover:bg-slate-50 border border-slate-100 p-3 rounded-xl flex items-start gap-3 transition-colors">
                  <div className="p-2 bg-white rounded-lg border border-slate-250 shrink-0">
                    {desk.icon}
                  </div>
                  <div className="space-y-1 text-left flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-800 truncate">{desk.name}</span>
                      <a 
                        href={`tel:${desk.phone}`} 
                        className="text-[10px] font-mono font-extrabold text-indigo-600 hover:underline shrink-0"
                      >
                        {desk.phone}
                      </a>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-normal">{desk.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Side: Gemini Interactive Support Assistant (3 columns) */}
        <div className="lg:col-span-3 bg-white border border-slate-100 p-5 rounded-2xl shadow-sm flex flex-col justify-between min-h-[460px] space-y-4">
          
          <div className="space-y-3 flex-1 flex flex-col justify-between">
            {/* Header */}
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-[9px] font-mono text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded uppercase">AI Support Guide</span>
                <h4 className="text-sm font-bold font-display uppercase tracking-wider text-slate-900 flex items-center gap-1">
                  <Sparkles className="h-4.5 w-4.5 text-emerald-500" />
                  Interactive Citizen Bureau Guide
                </h4>
              </div>
            </div>

            {/* Response Section */}
            <div className="flex-1 overflow-y-auto max-h-[300px] border border-slate-50 rounded-xl p-4 bg-slate-50/50 space-y-3">
              {response ? (
                <div className="text-xs text-slate-700 leading-relaxed text-left space-y-2">
                  {response.split('\n').map((line, idx) => {
                    if (line.startsWith('###')) {
                      return <h5 key={idx} className="text-xs font-bold text-slate-900 mt-3 mb-1">{line.replace('###', '').trim()}</h5>;
                    }
                    if (line.startsWith('##')) {
                      return <h4 key={idx} className="text-sm font-bold text-slate-900 mt-4 mb-2">{line.replace('##', '').trim()}</h4>;
                    }
                    if (line.startsWith('-')) {
                      return <li key={idx} className="list-disc ml-4 my-1 text-slate-700">{line.replace('-', '').trim()}</li>;
                    }
                    return <p key={idx} className="my-1.5 leading-relaxed">{line}</p>;
                  })}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2.5 mt-6">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500">
                    <Sparkles className="h-5 w-5 text-indigo-600" />
                  </div>
                  <p className="text-xs font-medium text-slate-600 font-display">Ask any question or pick a quick prompt template below!</p>
                  <p className="text-[10px] text-slate-400 leading-normal max-w-xs">Tell our AI about what you reported, point rewards, which municipality agency answers to what, or active status.</p>
                </div>
              )}

              {isAsking && (
                <div className="flex items-center gap-2 p-2.5 bg-indigo-50/50 rounded-xl max-w-fit border border-indigo-100 animate-pulse text-[11px] font-medium text-indigo-600">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Searching databases and assembling helpful instructions...
                </div>
              )}
            </div>

            {/* Presets and template queries */}
            <div className="space-y-1.5">
              <span className="text-[9px] font-mono text-slate-400 font-bold uppercase tracking-wider block text-left">Quick Query Templates</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                {presetQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setQuery(q);
                      handleAskQuestion(q);
                    }}
                    className="p-2 border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/20 text-slate-600 hover:text-indigo-700 rounded-xl text-[10px] text-left transition-colors cursor-pointer block truncate font-medium bg-white"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Query prompt input */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleAskQuestion(query);
            }} 
            className="flex items-center gap-2 border-t border-slate-100 pt-3"
          >
            <input 
              required
              disabled={isAsking}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="text"
              placeholder="Ask, e.g. 'How is my pothole ticket status computed?' or 'emergency contact numbers'..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 focus:outline-indigo-500 focus:bg-white placeholder-slate-400 disabled:opacity-50"
            />
            <button
              disabled={isAsking || !query.trim()}
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold font-display py-2.5 px-4 rounded-xl shadow shadow-indigo-150 transition-colors cursor-pointer flex items-center gap-1 text-xs disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5 fill-white" />
              Ask
            </button>
          </form>

        </div>

      </div>

      {/* DEPARTMENT & JURISDICTION DIRECTORY LOOKUP */}
      <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left">
          <div className="space-y-0.5">
            <span className="text-[9px] font-mono text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-md uppercase border border-indigo-100/50">Jurisdiction Reference</span>
            <h3 className="text-base font-extrabold font-display text-slate-900 flex items-center gap-2 mt-1">
              <Library className="h-5 w-5 text-indigo-500" />
              Government Departments & Grievance Directory
            </h3>
          </div>
          <p className="text-[10px] text-slate-400 font-mono font-medium max-w-xs sm:text-right">
            Align reports with correct local jurisdictions for rapid service delivery and SLA response.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departmentDirectories.map((dept, idx) => (
            <div 
              key={idx} 
              className={`bg-gradient-to-br ${dept.bg} border rounded-2xl p-4 flex flex-col justify-between gap-4 transition-all hover:shadow-md hover:scale-[1.01] duration-150 text-left`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-white rounded-xl shadow-xs border border-slate-100">
                    {dept.icon}
                  </div>
                  <h4 className="text-xs font-black text-slate-900 leading-snug">{dept.name}</h4>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed font-medium">
                  {dept.description}
                </p>

                <div className="space-y-1">
                  <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 font-mono block">Key Services & Highlights</span>
                  <div className="flex flex-wrap gap-1">
                    {dept.highlights.map((h, hIdx) => (
                      <span 
                        key={hIdx} 
                        className="bg-white/80 border border-slate-200/50 text-[9px] text-slate-700 px-2 py-0.5 rounded-md font-sans font-medium"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200/55 space-y-1.5">
                <div className="flex items-center gap-1 text-[9px] font-mono font-bold text-indigo-600">
                  <ExternalLink className="h-3 w-3" />
                  <span>OFFICIAL PORTAL</span>
                </div>
                <div className="bg-white/90 border border-slate-150/60 p-2 rounded-xl">
                  <span className="block text-[10px] font-extrabold text-slate-800 font-display truncate">
                    {dept.portal}
                  </span>
                  <p className="text-[9px] text-slate-500 leading-normal font-sans mt-0.5">
                    {dept.portalHint}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
