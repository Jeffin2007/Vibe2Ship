/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Issue, Hotspot } from '../types';
import { 
  AlertCircle, Eye, HandIcon, ThumbsUp, MapPin, CheckCircle, 
  ShieldAlert, Lock, Shield, Sparkles, X, Settings, HelpCircle, 
  ArrowRight, Layers, Map as MapIcon, KeyRound, CheckCircle2,
  Maximize2, Minimize2, Locate
} from 'lucide-react';
import { isIssuePublic } from '../lib/locations';
import { APIProvider, Map, AdvancedMarker, InfoWindow, useMap } from '@vis.gl/react-google-maps';

// Helper component to control map camera centering and panning dynamically
function MapCameraHandler({ center, zoom }: { center: { lat: number; lng: number } | null; zoom: number }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !center) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center, zoom]);

  return null;
}

interface CivicMapProps {
  issues: Issue[];
  hotspots: Hotspot[];
  onSelectIssue: (issue: Issue) => void;
  onMapClick?: (lat: number, lng: number) => void;
  selectedIssueId?: string;
  showHotspots: boolean;
  selectedCoordinates?: { lat: number; lng: number } | null;
}

// Read Google Maps API Key safely
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';

const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

// Map coordinate bounding box for San Francisco core simulation (fallback sandbox)
const LAT_MIN = 37.7600;
const LAT_MAX = 37.7900;
const LNG_MIN = -122.4500;
const LNG_MAX = -122.4100;

export default function CivicMap({
  issues,
  hotspots,
  onSelectIssue,
  onMapClick,
  selectedIssueId,
  showHotspots,
  selectedCoordinates
}: CivicMapProps) {
  const [hoveredItem, setHoveredItem] = useState<Issue | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [infoWindowIssue, setInfoWindowIssue] = useState<Issue | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Sync state with native fullscreen API
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = document.fullscreenElement === mapContainerRef.current ||
        (document as any).webkitFullscreenElement === mapContainerRef.current ||
        (document as any).mozFullScreenElement === mapContainerRef.current ||
        (document as any).msFullscreenElement === mapContainerRef.current;
      setIsFullscreen(!!isCurrentlyFullscreen);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  // Lock body scroll in fullscreen mode
  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (!mapContainerRef.current) return;
    
    try {
      const element = mapContainerRef.current;
      const isCurrentlyFullscreen = document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement;

      if (!isCurrentlyFullscreen) {
        if (element.requestFullscreen) {
          await element.requestFullscreen();
        } else if ((element as any).webkitRequestFullscreen) {
          await (element as any).webkitRequestFullscreen();
        } else if ((element as any).mozRequestFullScreen) {
          await (element as any).mozRequestFullScreen();
        } else if ((element as any).msRequestFullscreen) {
          await (element as any).msRequestFullscreen();
        } else {
          setIsFullscreen(true);
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        } else if ((document as any).mozCancelFullScreen) {
          await (document as any).mozCancelFullScreen();
        } else if ((document as any).msExitFullscreen) {
          await (document as any).msExitFullscreen();
        } else {
          setIsFullscreen(false);
        }
      }
    } catch (err) {
      console.warn("Native Fullscreen API error, falling back to CSS toggle:", err);
      setIsFullscreen(!isFullscreen);
    }
  };

  // Dynamic Google Map view state
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [mapZoom, setMapZoom] = useState<number>(12);

  // User current geolocation states
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const newLoc = { lat, lng };
        setUserLocation(newLoc);
        setMapCenter(newLoc);
        setMapZoom(16);
        setIsLocating(false);
      },
      (error) => {
        console.error("Error retrieving geolocation:", error);
        let msg = "Could not retrieve location. Make sure GPS/location services are active.";
        if (error.code === error.PERMISSION_DENIED) {
          msg = "Location access denied. Please allow location access in browser settings.";
        }
        setLocationError(msg);
        setIsLocating(false);
        // Fade error after 4 seconds
        setTimeout(() => setLocationError(null), 4000);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const hasTamilNaduIssues = issues.some(issue => issue.latitude > 8 && issue.latitude < 15);

  // Auto calculate and center the Google Map on selected issue or coordinate changes
  useEffect(() => {
    if (selectedCoordinates) {
      setMapCenter(selectedCoordinates);
      setMapZoom(15);
    }
  }, [selectedCoordinates]);

  useEffect(() => {
    if (selectedIssueId) {
      const selected = issues.find(i => i.id === selectedIssueId);
      if (selected) {
        setMapCenter({ lat: selected.latitude, lng: selected.longitude });
        setMapZoom(15);
        setInfoWindowIssue(selected);
      }
    }
  }, [selectedIssueId, issues]);

  // Fallback map percentage conversion
  const getCoordsPercentage = (lat: number, lng: number) => {
    if (lat > 8 && lat < 15 && lng > 75 && lng < 82) {
      const y = ((13.5 - lat) / (13.5 - 10.5)) * 70 + 15;
      const x = ((lng - 76.5) / (80.5 - 76.5)) * 70 + 15;
      return {
        top: `${Math.max(5, Math.min(92, y))}%`,
        left: `${Math.max(5, Math.min(92, x))}%`
      };
    }

    const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * 100;
    const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 100;
    return {
      top: `${Math.max(2, Math.min(95, y))}%`,
      left: `${Math.max(2, Math.min(95, x))}%`
    };
  };

  const handleContainerClickFallback = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onMapClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const pctX = x / rect.width;
    const pctY = y / rect.height;
    
    const clickedLng = LNG_MIN + pctX * (LNG_MAX - LNG_MIN);
    const clickedLat = LAT_MAX - pctY * (LAT_MAX - LAT_MIN);
    
    onMapClick(
      parseFloat(clickedLat.toFixed(5)),
      parseFloat(clickedLng.toFixed(5))
    );
  };

  const handleMapClickLive = (e: any) => {
    if (!onMapClick) return;
    const latLng = e.detail?.latLng;
    if (latLng) {
      const lat = typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat;
      const lng = typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng;
      onMapClick(lat, lng);
    }
  };

  const currentSelectionStyle = selectedCoordinates
    ? getCoordsPercentage(selectedCoordinates.lat, selectedCoordinates.lng)
    : null;

  // Compute a smart center for Google Maps if not manually set
  const initialCenter = mapCenter || (() => {
    if (hasTamilNaduIssues) {
      const tnIssues = issues.filter(issue => issue.latitude > 8 && issue.latitude < 15);
      if (tnIssues.length > 0) {
        const avgLat = tnIssues.reduce((sum, i) => sum + i.latitude, 0) / tnIssues.length;
        const avgLng = tnIssues.reduce((sum, i) => sum + i.longitude, 0) / tnIssues.length;
        return { lat: avgLat, lng: avgLng };
      }
      return { lat: 11.0180, lng: 77.0180 };
    }
    
    const sfIssues = issues.filter(issue => issue.latitude > 30 && issue.latitude < 40);
    if (sfIssues.length > 0) {
      const avgLat = sfIssues.reduce((sum, i) => sum + i.latitude, 0) / sfIssues.length;
      const avgLng = sfIssues.reduce((sum, i) => sum + i.longitude, 0) / sfIssues.length;
      return { lat: avgLat, lng: avgLng };
    }
    return { lat: 37.7749, lng: -122.4194 };
  })();

  const activeIssues = issues.filter(issue => !issue.isDuplicate);

  return (
    <div ref={mapContainerRef} className={`relative bg-slate-50 border border-slate-200 overflow-hidden shadow-inner select-none flex flex-col transition-all duration-300 ${
      isFullscreen 
        ? 'fixed inset-0 z-[9999] w-screen h-screen rounded-none border-none' 
        : 'w-full aspect-[4/3] rounded-2xl'
    }`}>
      
      {/* Custom Map Controls Overlay (Top Right) */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2 items-end">
        <button
          onClick={toggleFullscreen}
          className="bg-slate-900/90 hover:bg-slate-800 text-indigo-400 px-3 py-1.5 rounded-xl border border-slate-700/50 transition-all duration-150 shadow-md cursor-pointer flex items-center justify-center gap-1.5 text-[10px] font-bold font-mono"
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen View"}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              <span>EXIT</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              <span>FULLSCREEN</span>
            </>
          )}
        </button>

        <button
          onClick={handleLocateMe}
          disabled={isLocating}
          className="bg-slate-900/90 hover:bg-slate-800 text-emerald-400 border border-slate-700/50 px-3 py-1.5 rounded-xl transition-all duration-150 shadow-md cursor-pointer flex items-center justify-center gap-1.5 text-[10px] font-bold font-mono disabled:opacity-50"
          title="Locate Me (Show Current GPS Location)"
        >
          <Locate className={`h-3.5 w-3.5 ${isLocating ? 'animate-spin text-emerald-300' : 'text-emerald-400'}`} />
          <span>{isLocating ? 'LOCATING...' : 'LOCATE ME'}</span>
        </button>

        {locationError && (
          <div className="bg-red-950 text-red-200 border border-red-800 text-[10px] py-1.5 px-2.5 rounded-xl max-w-[200px] text-right font-sans font-medium shadow-md">
            {locationError}
          </div>
        )}
      </div>

      {/* RENDER ENGINE PANEL */}
      {hasValidKey ? (
        <div className="flex-1 w-full h-full relative" id="live-google-map-container">
          <APIProvider apiKey={API_KEY} version="weekly">
            <Map
              center={initialCenter}
              zoom={mapZoom}
              onZoomChanged={(e) => setMapZoom(e.detail.zoom)}
              onCenterChanged={(e) => setMapCenter(e.detail.center)}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
              onClick={handleMapClickLive}
              gestureHandling="cooperative"
              disableDefaultUI={false}
              fullscreenControl={false}
              options={{
                fullscreenControl: false
              }}
            >
              {/* Dynamic Camera Centering & Panning Handler */}
              <MapCameraHandler center={mapCenter} zoom={mapZoom} />
              {/* Selected Coordinates Pin Placement */}
              {selectedCoordinates && (
                <AdvancedMarker position={selectedCoordinates}>
                  <div className="relative flex flex-col items-center justify-center -translate-y-1/2" style={{ width: '40px', height: '40px' }}>
                    <span className="absolute -inset-2 rounded-full bg-emerald-500/30 animate-ping" />
                    <MapPin className="h-6 w-6 text-emerald-600 fill-emerald-100" />
                    <div className="absolute top-7 bg-emerald-900 text-white text-[9px] font-mono py-0.5 px-1.5 rounded shadow whitespace-nowrap z-50">
                      New Report Pin
                    </div>
                  </div>
                </AdvancedMarker>
              )}

              {/* User Current Location Marker */}
              {userLocation && (
                <AdvancedMarker position={userLocation}>
                  <div className="relative flex items-center justify-center" style={{ width: '32px', height: '32px' }}>
                    <span className="absolute inset-0 rounded-full bg-blue-500/35 animate-ping pointer-events-none" />
                    <div className="w-4 h-4 bg-blue-600 border border-white rounded-full shadow-md z-50" />
                  </div>
                </AdvancedMarker>
              )}

              {/* Hotspot Radial overlays */}
              {showHotspots && hotspots.map((spot, idx) => (
                <AdvancedMarker key={`hotspot-${idx}`} position={{ lat: spot.latitude, lng: spot.longitude }}>
                  <div 
                    className="rounded-full flex items-center justify-center animate-pulse -translate-x-1/2 -translate-y-1/2"
                    style={{
                      width: `${spot.radius * 2}px`,
                      height: `${spot.radius * 2}px`,
                      background: 'radial-gradient(circle, rgba(239, 68, 68, 0.28) 0%, rgba(239, 68, 68, 0.05) 70%, transparent 100%)',
                    }}
                  >
                    <div className="w-4 h-4 bg-red-500/20 rounded-full border border-red-500/50" />
                  </div>
                </AdvancedMarker>
              ))}

              {/* Advanced Markers for All Active Issues */}
              {activeIssues.map((singleIssue) => {
                const isSelected = selectedIssueId === singleIssue.id;
                const isResolved = singleIssue.status === 'Resolved';
                
                let pinColor = 'bg-green-500 border-green-700';
                if (singleIssue.severity >= 4 && singleIssue.severity <= 6) {
                  pinColor = 'bg-amber-500 border-amber-600';
                } else if (singleIssue.severity >= 7) {
                  pinColor = 'bg-red-500 border-red-700';
                }

                const isPublic = isIssuePublic(singleIssue.issueCategory || singleIssue.type);

                return (
                  <AdvancedMarker
                    key={singleIssue.id}
                    position={{ lat: singleIssue.latitude, lng: singleIssue.longitude }}
                    onClick={() => {
                      onSelectIssue(singleIssue);
                      setInfoWindowIssue(singleIssue);
                    }}
                  >
                    <div 
                      className={`relative flex items-center justify-center rounded-full shadow-md transition-transform duration-200 cursor-pointer ${
                        isSelected ? 'scale-125 z-25' : 'hover:scale-110 z-10'
                      }`}
                      style={{ 
                        width: isSelected ? '28px' : '22px', 
                        height: isSelected ? '28px' : '22px',
                      }}
                    >
                      {isResolved ? (
                        <div className="w-full h-full bg-emerald-600 border-2 border-white rounded-full flex items-center justify-center text-white shadow-inner">
                          <CheckCircle className="h-3 w-3 text-white stroke-[3px]" />
                        </div>
                      ) : (
                        <div className={`rounded-full border-2 border-white ${pinColor} w-full h-full flex items-center justify-center text-[9px] text-white font-black shadow-inner`}>
                          {isPublic ? singleIssue.severity : <Lock className="h-2.5 w-2.5 text-white fill-white" />}
                        </div>
                      )}
                      {singleIssue.triageScore > 80 && !isResolved && (
                        <span className="absolute -inset-2 rounded-full border border-red-500/40 animate-ping pointer-events-none" />
                      )}
                    </div>
                  </AdvancedMarker>
                );
              })}

              {/* Click Info Window details */}
              {infoWindowIssue && (
                <InfoWindow
                  position={{ lat: infoWindowIssue.latitude, lng: infoWindowIssue.longitude }}
                  onCloseClick={() => setInfoWindowIssue(null)}
                >
                  <div className="p-2 max-w-[200px] text-slate-800 space-y-1 select-text">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1 mb-1">
                      <span className="font-bold text-[10px] uppercase tracking-wider text-indigo-600">
                        {infoWindowIssue.type.replace('_', ' ')}
                      </span>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded font-bold ${
                        infoWindowIssue.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                        infoWindowIssue.status === 'In Progress' ? 'bg-blue-100 text-blue-800' :
                        'bg-slate-100 text-slate-800'
                      }`}>
                        {infoWindowIssue.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-600 line-clamp-2 leading-relaxed">{infoWindowIssue.description}</p>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-50 text-[9px]">
                      <span className="text-slate-400">🔥 Priority: {infoWindowIssue.triageScore}</span>
                      <button 
                        onClick={() => onSelectIssue(infoWindowIssue)}
                        className="text-indigo-600 font-extrabold hover:underline"
                      >
                        Details →
                      </button>
                    </div>
                  </div>
                </InfoWindow>
              )}

            </Map>
          </APIProvider>
        </div>
      ) : (
        /* FALLBACK SIMULATED MAP */
        <div 
          id="gis-map-canvas"
          className="flex-1 w-full relative cursor-crosshair overflow-hidden"
          onClick={handleContainerClickFallback}
          style={{
            backgroundImage: `
              radial-gradient(circle, rgba(148,163,184,0.15) 1.5px, transparent 1.5px),
              linear-gradient(to right, rgba(226,232,240,0.4) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(226,232,240,0.4) 1px, transparent 1px)
            `,
            backgroundSize: '24px 24px',
          }}
        >
          {/* Simulated street layouts */}
          <div className="absolute top-[30%] left-0 w-full h-8 bg-slate-200/50 -rotate-6 border-y border-slate-300/30" />
          <div className="absolute top-0 left-[45%] w-10 h-full bg-slate-200/50 rotate-12 border-x border-slate-300/30" />
          <div className="absolute top-[65%] left-0 w-full h-6 bg-slate-200/50 rotate-3 border-y border-slate-300/30" />
          
          <span className="absolute top-8 left-12 text-[10px] font-mono tracking-widest text-slate-400 font-bold uppercase">Marina District</span>
          <span className="absolute bottom-8 right-16 text-[10px] font-mono tracking-widest text-slate-400 font-bold uppercase">Mission District</span>
          <span className="absolute top-1/2 left-2/3 text-[10px] font-mono tracking-widest text-slate-400 font-bold uppercase">Financial Center</span>

          {/* Hotspots Heatmap Layer */}
          {showHotspots && hotspots.map((spot, idx) => {
            const style = getCoordsPercentage(spot.latitude, spot.longitude);
            return (
              <div
                key={`hotspot-fallback-${idx}`}
                className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center animate-pulse"
                style={{
                  top: style.top,
                  left: style.left,
                  width: `${spot.radius * 2}px`,
                  height: `${spot.radius * 2}px`,
                  background: 'radial-gradient(circle, rgba(239, 68, 68, 0.28) 0%, rgba(239, 68, 68, 0.05) 70%, transparent 100%)',
                }}
              >
                <div className="w-4 h-4 bg-red-500/20 rounded-full border border-red-500/50" />
              </div>
            );
          })}

          {/* Selected Coords pin ring */}
          {selectedCoordinates && currentSelectionStyle && (
            <div 
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center"
              style={{ top: currentSelectionStyle.top, left: currentSelectionStyle.left }}
            >
              <div className="relative">
                <span className="absolute -inset-2 rounded-full bg-emerald-500/30 animate-ping" />
                <MapPin className="h-6 w-6 text-emerald-600 fill-emerald-100" />
              </div>
              <div className="absolute top-7 bg-emerald-900 text-white text-[9px] font-mono py-0.5 px-1.5 rounded shadow whitespace-nowrap">
                Place Pin
              </div>
            </div>
          )}

          {/* User Location on Fallback Map */}
          {userLocation && (() => {
            const style = getCoordsPercentage(userLocation.lat, userLocation.lng);
            return (
              <div 
                className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center"
                style={{ top: style.top, left: style.left }}
              >
                <div className="relative flex items-center justify-center animate-pulse" style={{ width: '32px', height: '32px' }}>
                  <span className="absolute inset-0 rounded-full bg-blue-500/35 animate-ping" />
                  <div className="w-4 h-4 bg-blue-600 border-2 border-white rounded-full shadow-md" />
                </div>
              </div>
            );
          })()}

          {/* Render Falling Sandbox Pins */}
          {(() => {
            const clusterDistance = 0.008;
            const processedList: Array<{
              isCluster: boolean;
              issues: Issue[];
              id: string;
              latitude: number;
              longitude: number;
              severity: number;
              status: string;
            }> = [];

            activeIssues.forEach(issue => {
              const cluster = processedList.find(c => {
                const dx = Math.abs(c.latitude - issue.latitude);
                const dy = Math.abs(c.longitude - issue.longitude);
                return dx < clusterDistance && dy < clusterDistance;
              });

              if (cluster) {
                cluster.issues.push(issue);
                cluster.latitude = (cluster.latitude * (cluster.issues.length - 1) + issue.latitude) / cluster.issues.length;
                cluster.longitude = (cluster.longitude * (cluster.issues.length - 1) + issue.longitude) / cluster.issues.length;
                if (issue.severity > cluster.severity) {
                  cluster.severity = issue.severity;
                }
              } else {
                processedList.push({
                  isCluster: false,
                  issues: [issue],
                  id: issue.id,
                  latitude: issue.latitude,
                  longitude: issue.longitude,
                  severity: issue.severity,
                  status: issue.status
                });
              }
            });

            processedList.forEach(c => {
              if (c.issues.length > 1) {
                c.isCluster = true;
              }
            });

            return processedList.map((item) => {
              const style = getCoordsPercentage(item.latitude, item.longitude);
              
              if (item.isCluster) {
                return (
                  <div
                    key={`cluster-${item.id}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-250 cursor-pointer z-20 hover:scale-110"
                    style={{ top: style.top, left: style.left }}
                    onClick={(e) => {
                      e.stopPropagation();
                      const sorted = [...item.issues].sort((a, b) => b.severity - a.severity);
                      onSelectIssue(sorted[0]);
                    }}
                  >
                    <div className="relative w-7 h-7 bg-indigo-600 border-2 border-white rounded-full flex items-center justify-center text-white text-[10px] font-black shadow-lg">
                      {item.issues.length}
                      <span className="absolute -inset-1 rounded-full border border-indigo-400/50 animate-ping pointer-events-none" />
                    </div>
                  </div>
                );
              }

              const singleIssue = item.issues[0];
              const isSelected = selectedIssueId === singleIssue.id;

              let pinColor = 'bg-green-500 border-green-700';
              if (singleIssue.severity >= 4 && singleIssue.severity <= 6) {
                pinColor = 'bg-amber-500 border-amber-600';
              } else if (singleIssue.severity >= 7) {
                pinColor = 'bg-red-500 border-red-700';
              }

              const isResolved = singleIssue.status === 'Resolved';
              const sizeClass = isSelected ? 'w-5.5 h-5.5 scale-125 z-25' : 'w-4.5 h-4.5 z-10 hover:scale-110';

              return (
                <div
                  key={singleIssue.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 cursor-pointer"
                  style={{ top: style.top, left: style.left }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectIssue(singleIssue);
                  }}
                  onMouseEnter={() => setHoveredItem(singleIssue)}
                  onMouseLeave={() => setHoveredItem(null)}
                >
                  <div className={`relative flex items-center justify-center rounded-full shadow-md ${sizeClass}`}>
                    {isResolved ? (
                      <div className="w-full h-full bg-emerald-600 border-2 border-white rounded-full flex items-center justify-center text-white shadow-inner">
                        <CheckCircle className="h-3.5 w-3.5 text-white stroke-[3px]" />
                      </div>
                    ) : (
                      <div className={`rounded-full border-2 border-white ${pinColor} w-full h-full flex items-center justify-center text-[9px] text-white font-black shadow-inner`}>
                        {isIssuePublic(singleIssue.issueCategory || singleIssue.type) ? singleIssue.severity : <Lock className="h-2 w-2 text-white fill-white" />}
                      </div>
                    )}
                    {singleIssue.triageScore > 80 && !isResolved && (
                      <span className="absolute -inset-2 rounded-full border border-red-500/40 animate-ping pointer-events-none" />
                    )}
                  </div>
                </div>
              );
            });
          })()}

          {/* Hover Popover Modal (Fallback) */}
          {hoveredItem && (
            <div 
              className="absolute z-40 bg-slate-900/95 text-white text-xs rounded-xl p-3 shadow-lg max-w-[200px] border border-slate-700 pointer-events-none flex flex-col gap-1 text-left"
              style={{
                top: `calc(${getCoordsPercentage(hoveredItem.latitude, hoveredItem.longitude).top} - 100px)`,
                left: getCoordsPercentage(hoveredItem.latitude, hoveredItem.longitude).left,
                transform: 'translateX(-50%)',
              }}
            >
              <div className="flex items-center justify-between gap-1 border-b border-slate-800 pb-1 mb-1">
                <span className="font-bold font-display uppercase tracking-wider text-[10px] text-slate-300 flex items-center gap-1">
                  {!isIssuePublic(hoveredItem.issueCategory || hoveredItem.type) && <Lock className="h-2.5 w-2.5 text-amber-400" />}
                  {hoveredItem.type.replace('_', ' ')}
                </span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                  hoveredItem.status === 'Resolved' ? 'bg-green-500/20 text-green-300' :
                  hoveredItem.status === 'In Progress' ? 'bg-blue-500/20 text-blue-300' :
                  'bg-slate-500/20 text-slate-300'
                }`}>
                  {hoveredItem.status}
                </span>
              </div>
              {!isIssuePublic(hoveredItem.issueCategory || hoveredItem.type) ? (
                <p className="text-[10px] text-amber-400 font-medium font-sans leading-normal">🔒 SECURE DVAC COMPLAINT: Access restricted. Login with anti-corruption credentials to inspect files.</p>
              ) : (
                <p className="line-clamp-2 text-[11px] text-slate-200">{hoveredItem.description}</p>
              )}
              <div className="flex items-center justify-between mt-1 text-[9px] text-slate-400">
                <span className="flex items-center gap-0.5"><ThumbsUp className="h-2.5 w-2.5" /> {hoveredItem.upvotesCount}</span>
                <span className="font-mono text-amber-300">Priority: {hoveredItem.triageScore}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FIXED MAP CONTROL LEGENDS AND UTILITIES */}
      <div className="bg-slate-50 border-t border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Map Legend Row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 text-[11px]">
          <span className="text-slate-400 font-mono uppercase tracking-wider font-bold text-[9px] mr-0.5">Legend:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-green-500 rounded-full border border-green-700" />
            <span className="text-slate-600 font-semibold">Low (1-3)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-500 rounded-full border border-amber-600" />
            <span className="text-slate-600 font-semibold">Medium (4-6)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-red-500 rounded-full border border-red-700" />
            <span className="text-slate-600 font-semibold">High (7-10)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-[8px] shadow-sm">#</span>
            <span className="text-slate-600 font-semibold">Cluster</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 bg-emerald-600 rounded-full flex items-center justify-center text-white shadow-sm">
              <CheckCircle className="h-2 w-2 text-white stroke-[3px]" />
            </span>
            <span className="text-slate-600 font-semibold">Resolved</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-amber-600 text-xs select-none">🔒</span>
            <span className="text-slate-600 font-semibold">Secure</span>
          </div>
        </div>

        {/* Action Buttons & Status Indicators */}
        <div className="flex flex-wrap items-center gap-2">
          {hasValidKey ? (
            <span className="bg-emerald-50 text-emerald-700 text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 border border-emerald-200">
              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
              LIVE GOOGLE MAPS ACTIVE
            </span>
          ) : (
            <button 
              onClick={() => setShowConfigModal(true)}
              className="bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 border border-amber-200 transition-colors duration-150 cursor-pointer animate-pulse"
            >
              <ShieldAlert className="h-3 w-3 text-amber-500" />
              SANDBOX MODE (ACTIVATE GOOGLE MAPS)
            </button>
          )}

          {!hasValidKey && (
            <button 
              onClick={() => setShowConfigModal(true)}
              className="flex items-center gap-1 px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-[10px] font-extrabold shadow-sm transition-colors duration-150 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Configure API Key
            </button>
          )}

          <span className="bg-slate-900 text-slate-100 rounded-lg px-2.5 py-1 text-[9px] font-mono font-bold flex items-center gap-1 border border-slate-700/50 shadow-inner">
            <ShieldAlert className="h-3 w-3 text-red-400 stroke-[2.5px] animate-pulse" />
            <span>GIS MAPS OK</span>
          </span>
        </div>
      </div>

      {/* GOOGLE MAPS CONFIGURATION WIZARD MODAL */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white relative">
              <button 
                onClick={() => setShowConfigModal(false)}
                className="absolute top-4 right-4 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-1.5 rounded-full transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white/15 rounded-2xl text-white">
                  <MapIcon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-black font-display tracking-tight">Activate Google Maps Live Engine</h3>
                  <p className="text-xs text-white/80 font-mono">STEP-BY-STEP CREDENTIAL DISCOVERY</p>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 text-left text-sm text-slate-600 overflow-y-auto max-h-[70vh]">
              <p className="leading-relaxed text-xs">
                This civic complaint manager contains actual production implementations of the **Google Maps Web JS SDK** and **Advanced Markers**. When you supply an API key, the map canvas switches instantly to a full geocoded sat/terrain canvas!
              </p>

              <div className="space-y-4">
                {/* Step 1 */}
                <div className="flex gap-3 items-start">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900 text-xs font-display">Retrieve a Google Maps Platform Key</p>
                    <p className="text-[11px] leading-relaxed">
                      Create or retrieve a free-tier API key containing the **Maps JavaScript API** capability.
                    </p>
                    <a 
                      href="https://console.cloud.google.com/google/maps-apis/start?utm_campaign=gmp-code-assist-ais" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 font-bold hover:underline mt-1"
                    >
                      <span>Get an API Key on Google Cloud</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-3 items-start border-t border-slate-100 pt-3">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900 text-xs font-display">Add to AI Studio Secrets</p>
                    <p className="text-[11px] leading-relaxed">
                      Copy your API Key, then configure it within AI Studio so the compilation bundle can bind it securely:
                    </p>
                    <ol className="list-decimal pl-4 text-[10px] space-y-1 text-slate-500 mt-1 font-sans">
                      <li>Open **Settings** (⚙️ gear icon, top-right corner of AI Studio)</li>
                      <li>Go to **Secrets**</li>
                      <li>Create a new secret named <code className="bg-slate-100 text-slate-800 font-mono font-bold px-1 rounded">GOOGLE_MAPS_PLATFORM_KEY</code></li>
                      <li>Paste your key and press **Enter**</li>
                    </ol>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-3 items-start border-t border-slate-100 pt-3">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900 text-xs font-display">Enjoy Live Vector Rendering!</p>
                    <p className="text-[11px] leading-relaxed">
                      The sandbox container will automatically hot-reload and activate the dynamic vector map. No manual browser reload is required.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-2">
              <button 
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold font-display rounded-xl transition cursor-pointer"
              >
                Close instructions
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
