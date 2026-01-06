import React, { useState, useEffect } from 'react';

interface CurrentConditionsData {
  snowDepth: number | null;
  temp: number | null;
  newSnow48h: number | null;
  newSnow24h: number | null;
  newSnowOvernight: number | null;
  newSnowToday: number | null;
}

interface ResortCardProps {
  name: string;
  apiUrl: string;
  stationId?: string;
  refreshTrigger?: number;
}

interface ForecastPeriod {
  number: number;
  name: string;
  detailedForecast: string;
}

export const ResortCard: React.FC<ResortCardProps> = ({ name, apiUrl, stationId, refreshTrigger = 0 }) => {
  const [expanded, setExpanded] = useState(false);
  const [forecast, setForecast] = useState<ForecastPeriod[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [conditions, setConditions] = useState<CurrentConditionsData | null>(null);
  const [conditionsLoading, setConditionsLoading] = useState(false);
  const [conditionsError, setConditionsError] = useState<string | null>(null);

  // Effect to handle Refresh Trigger
  useEffect(() => {
    if (refreshTrigger > 0) {
        if (expanded) {
            // If open, fetch immediately
            fetchForecast();
            if (stationId) fetchConditions();
        } else {
            // If closed, mark as stale so it fetches next open
            setHasFetched(false);
        }
    }
  }, [refreshTrigger]);

  const handleExpand = () => {
    setExpanded(!expanded);
    if (!expanded && !hasFetched) {
      fetchForecast();
      if (stationId) {
        fetchConditions();
      }
    }
  };

  const fetchConditions = async () => {
    setConditionsLoading(true);
    setConditionsError(null);
    try {
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(today.getDate() - 2);

      const formatDate = (date: Date) => {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      };
      const beginDate = formatDate(twoDaysAgo);
      const endDate = formatDate(tomorrow);

      const url = `https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?stationTriplets=${stationId}&elements=SNWD,TOBS&ordinal=1&duration=HOURLY&beginDate=${beginDate}&endDate=${endDate}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch AWDB data");
      const responseData = await response.json();
      const stationData = responseData[0];
      const elements = stationData?.data || [];

      // Process Data
      // Helper to find value at specific time or latest
      // API returns array of objects with data for each element.
      // We look for elementCode "SNWD", "TOBS" inside stationElement.
      // values are standard objects with "date" and "value".

      const getValue = (elementCode: string) => {
        const item = elements.find((d: any) => d.stationElement.elementCode === elementCode);
        return item ? item.values : [];
      };

      const snwdValues = getValue("SNWD");
      const obsValues = getValue("TOBS");

      // Helper: Get latest valid value
      const getLatest = (values: any[]) => {
        for (let i = values.length - 1; i >= 0; i--) {
            if (values[i].value !== null) return values[i].value;
        }
        return null;
      };

      // Helper: Get value closest to specific date/time string
      // timestamps in AWDB are like "2024-12-01 13:00:00"
      // const getValueAtTime = (values: any[], dateStr: string) => { ... } // Removed unused


      const currentSnowDepth = getLatest(snwdValues);
      const currentTemp = getLatest(obsValues);

      // Calculate Dates for SNWD buckets
      // 48h ago: now - 48h (approx 2 days ago same hour)
      // 24h ago: now - 24h
      // Overnight: 4pm yesterday (16:00) -> 8am today (08:00)
      // Today: 8am today -> now

      // Since we fetched starting 2 days ago, we have hourly data.
      // We'll use index offsets or find by date logic.
      // Let's use simple time comparison if possible, or just grab the value from approx time.
      
      const now = new Date();
      const day24hAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const day48hAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);
      
      // "Overnight" = 4pm yesterday
      const yesterday4pm = new Date(now);
      yesterday4pm.setDate(yesterday4pm.getDate() - 1);
      yesterday4pm.setHours(16, 0, 0, 0);

      // "Today 8am"
      const today8am = new Date(now);
      today8am.setHours(8, 0, 0, 0);

      const findClosestValue = (values: any[], targetDate: Date) => {
          if (!values || values.length === 0) return 0;
          let closest = values[0];
          let minDiff = Infinity;
          
          values.forEach((v: any) => {
              if (v.value === null) return;
              const vDate = new Date(v.date); // "YYYY-MM-DD HH:mm:ss" parses well in JS
              const diff = Math.abs(vDate.getTime() - targetDate.getTime());
              if (diff < minDiff) {
                  minDiff = diff;
                  closest = v;
              }
          });
          return closest ? closest.value : 0;
      };

      const snwd48hAgoVal = findClosestValue(snwdValues, day48hAgo);
      
      // Smart 24h: If 24h ago is AFTER 4pm yesterday, use 4pm yesterday as start to include overnight.
      // Otherwise use actual 24h ago.
      // This handles the "how is Overnight > 24h?" confusion by ensuring 24h is a superset of Overnight.
      const smart24hAgo = (day24hAgo.getTime() > yesterday4pm.getTime()) ? yesterday4pm : day24hAgo;
      const snwd24hAgoVal = findClosestValue(snwdValues, smart24hAgo);

      const snwdYesterday4pmVal = findClosestValue(snwdValues, yesterday4pm);
      const snwdToday8amVal = findClosestValue(snwdValues, today8am);

      // Calculations (Current SNWD - Old SNWD)
      const calcDiff = (startVal: number, endVal: number) => {
          const diff = endVal - startVal;
          // Ensure we don't show negative snow (melting) as "new snow", unless desired. 
          // Usually "New Snow" implies accumulation. Let's clamp to 0 for now.
          return diff > 0 ? parseFloat(diff.toFixed(2)) : 0;
      };

      // Use currentSnowDepth for the 'endVal' in comparisons
      // Note: currentSnowDepth is the *very latest*.
      const safeCurrentSnowDepth = currentSnowDepth !== null ? currentSnowDepth : 0;

      setConditions({
          snowDepth: currentSnowDepth,
          temp: currentTemp,
          newSnow48h: calcDiff(snwd48hAgoVal, safeCurrentSnowDepth),
          newSnow24h: calcDiff(snwd24hAgoVal, safeCurrentSnowDepth),
          newSnowOvernight: calcDiff(snwdYesterday4pmVal, snwdToday8amVal), // 4pm -> 8am (Overnight accumulation)
          newSnowToday: calcDiff(snwdToday8amVal, safeCurrentSnowDepth) // 8am -> Now
      });

    } catch (err: any) {
        console.error("AWDB Fetch Error", err);
        setConditionsError("Failed to load current conditions.");
    } finally {
        setConditionsLoading(false);
    }
  };


  const fetchForecast = async () => {
    setLoading(true);
    setError(null);
    try {
      // api.weather.gov requires a User-Agent. 
      // Note: Browsers may block this header, but Electron often allows it or api.weather.gov accepts requests without it if from browser (sometimes).
      // If this fails, we might need a proxy or main-process fetch.
      const response = await fetch(apiUrl);
      
      if (!response.ok) {
        throw new Error(`Weather API Error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (!data.properties || !data.properties.periods) {
        throw new Error("Invalid format received from Weather API");
      }

      const periods = data.properties.periods;
      
      // Filter for specific indices: 0 (Today), 1 (Tonight), 3, 5, 7
      // Using defensive check in case array is short
      const targetIndices = [0, 1, 2, 4, 6];
      const selectedPeriods = periods.filter((_: any, index: number) => targetIndices.includes(index));
      
      if (selectedPeriods.length === 0) {
        setError("No forecast data available.");
      } else {
        setForecast(selectedPeriods);
        setHasFetched(true);
      }
    } catch (err: any) {
      console.error("Failed to fetch forecast", err);
      setError(err.message || "Failed to load forecast.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`bg-[#f8f8f2] text-slate-900 rounded-xl shadow-xl transition-all duration-300 ${expanded ? 'p-6' : 'p-4 hover:scale-[1.01]'}`}>
        <div className="flex justify-between items-center bg-[#f8f8f2]">
            <h2 className="text-xl font-bold font-sans tracking-wide text-slate-900 z-10 relative">{name}</h2>
            
            <div className="flex items-center space-x-3 z-10 relative">
                {!expanded && (
                    <div className="flex items-center space-x-2">
                        <div className="h-3 w-3 rounded-full bg-green-500 shadow-sm"></div>
                        <span className="text-sm font-medium text-slate-500">Open</span>
                    </div>
                )}
                
                <button 
                  onClick={handleExpand}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-1 px-3 rounded transition-colors no-drag cursor-pointer"
                >
                  {expanded ? "Close" : "Details"}
                </button>
            </div>
        </div>

        {expanded && (
            <div className="mt-6 space-y-6 animate-fadeIn">
                {/* Current Conditions Section */}
                <div className="bg-slate-100 p-4 rounded-lg">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Current Conditions</h3>
                    {conditionsLoading ? (
                         <div className="h-20 flex items-center justify-center text-slate-400 text-sm">Loading conditions...</div>
                    ) : conditionsError ? (
                         <div className="text-red-500 text-xs">{conditionsError}</div>
                    ) : conditions ? (
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-white p-3 rounded shadow-sm">
                                <p className="text-xs text-slate-500 uppercase font-bold">Snow Depth</p>
                                <p className="text-2xl font-bold text-slate-800">{conditions.snowDepth !== null ? `${conditions.snowDepth}"` : "--"}</p>
                            </div>
                            <div className="bg-white p-3 rounded shadow-sm">
                                <p className="text-xs text-slate-500 uppercase font-bold">Temp</p>
                                <p className="text-2xl font-bold text-slate-800">{conditions.temp !== null ? `${conditions.temp}°F` : "--"}</p>
                            </div>
                            <div className="col-span-2 bg-white p-3 rounded shadow-sm">
                                <p className="text-xs text-slate-500 uppercase font-bold mb-2">New Snow</p>
                                <div className="grid grid-cols-4 gap-2 text-center divide-x divide-slate-100">
                                    <div>
                                        <p className="text-[10px] text-slate-400">48h</p>
                                        <p className="font-bold text-slate-700">{conditions.newSnow48h}"</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400">24h</p>
                                        <p className="font-bold text-slate-700">{conditions.newSnow24h}"</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400">Overnight</p>
                                        <p className="font-bold text-slate-700">{conditions.newSnowOvernight}"</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400">Today</p>
                                        <p className="font-bold text-slate-700">{conditions.newSnowToday}"</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="text-slate-400 text-sm italic">No data (Sensor ID missing)</div>
                    )}
                </div>

                {/* Forecast Section */}
                <div>
                     <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Forecast</h3>
                     {loading ? (
                         <div className="text-center text-slate-500 py-4">Loading forecast...</div>
                     ) : error ? (
                         <div className="text-center text-red-500 py-4 bg-red-50 rounded-lg border border-red-100">
                           <p className="font-bold">Error</p>
                           <p className="text-sm">{error}</p>
                         </div>
                     ) : (
                         <div className="space-y-4">
                             {forecast.map((period) => (
                                 <div key={period.number} className="bg-white p-4 rounded-lg shadow-sm border border-slate-100">
                                     <h4 className="font-bold text-blue-900 mb-1">{period.name}</h4>
                                     <p className="text-sm text-slate-600 leading-relaxed">{period.detailedForecast}</p>
                                 </div>
                             ))}
                         </div>
                     )}
                </div>
            </div>
        )}
    </div>
  );
};
