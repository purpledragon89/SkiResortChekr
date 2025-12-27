import React, { useState } from 'react';

interface ResortCardProps {
  name: string;
  apiUrl: string;
}

interface ForecastPeriod {
  number: number;
  name: string;
  detailedForecast: string;
}

export const ResortCard: React.FC<ResortCardProps> = ({ name, apiUrl }) => {
  const [expanded, setExpanded] = useState(false);
  const [forecast, setForecast] = useState<ForecastPeriod[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExpand = () => {
    setExpanded(!expanded);
    if (!expanded && !hasFetched) {
      fetchForecast();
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
                {/* Current Conditions Placeholder */}
                <div className="bg-slate-100 p-4 rounded-lg">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Current Conditions</h3>
                    <div className="h-20 flex items-center justify-center text-slate-400 text-sm italic">
                        Placeholder Data
                    </div>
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
