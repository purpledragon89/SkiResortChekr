import { useState } from 'react'
import { ResortCard } from './components/ResortCard'


interface ResortConfig {
  name: string;
  apiUrl: string;
  stationId?: string;
}

const ALL_RESORTS: ResortConfig[] = [
  { name: "Alta", apiUrl: "https://api.weather.gov/gridpoints/SLC/108,167/forecast", stationId: "1308:UT:SNTL" },
  { name: "Brighton", apiUrl: "https://api.weather.gov/gridpoints/SLC/110,167/forecast", stationId: "366:UT:SNTL" },
  { name: "Solitude", apiUrl: "https://api.weather.gov/gridpoints/SLC/110,168/forecast", stationId: "366:UT:SNTL" },
  { name: "Snowbird", apiUrl: "https://api.weather.gov/gridpoints/SLC/107,166/forecast", stationId: "766:UT:SNTL" },
  { name: "SnowBasin", apiUrl: "https://api.weather.gov/gridpoints/SLC/104,196/forecast", stationId: "332:UT:SNTL" },
  { name: "Park City", apiUrl: "https://api.weather.gov/gridpoints/SLC/113,168/forecast", stationId: "814:UT:SNTL" }
];

function App() {
  const [enabledResorts, setEnabledResorts] = useState<ResortConfig[]>(ALL_RESORTS);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const toggleResort = (resort: ResortConfig) => {
    if (enabledResorts.find(r => r.name === resort.name)) {
      setEnabledResorts(enabledResorts.filter(r => r.name !== resort.name));
    } else {
      setEnabledResorts([...enabledResorts, resort]);
    }
  };

  const handleRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="h-screen w-screen bg-slate-900/90 rounded-[2rem] border border-slate-700/50 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-6 bg-slate-900/50 backdrop-blur-md z-10 draggable">
            <div>
                <h1 className="text-2xl font-extrabold text-white tracking-tight drop-shadow-md">
                    Ski Resort Chekr
                </h1>
                <p className="text-slate-400 text-xs uppercase tracking-widest font-semibold">Snow Conditions</p>
            </div>
            <div className="flex items-center space-x-2">
                <button 
                    onClick={handleRefresh}
                    className="no-drag p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                    title="Refresh Data"
                >
                    ↻
                </button>
                <button 
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="no-drag p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                >
                    {isMenuOpen ? "Done" : "+ / -"}
                </button>
            </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
            {isMenuOpen ? (
                // Menu View
                <div className="space-y-2">
                    {ALL_RESORTS.map(resort => {
                        const isEnabled = enabledResorts.some(r => r.name === resort.name);
                        return (
                            <div key={resort.name} className="flex justify-between items-center p-3 bg-slate-800 rounded-lg">
                                <span className="text-white font-medium">{resort.name}</span>
                                <button
                                    onClick={() => toggleResort(resort)}
                                    className={`px-3 py-1 rounded text-sm font-bold transition-colors ${
                                        isEnabled 
                                            ? "text-red-400 hover:bg-red-900/30" 
                                            : "text-green-400 hover:bg-green-900/30"
                                    }`}
                                >
                                    {isEnabled ? "Remove" : "Add"}
                                </button>
                            </div>
                        );
                    })}
                </div>
            ) : (
                // Card View
                <div className="space-y-4 pb-4">
                    {enabledResorts.map((resort) => (
                        <div key={resort.name} className="w-full">
                            <ResortCard name={resort.name} apiUrl={resort.apiUrl} stationId={resort.stationId} refreshTrigger={refreshTrigger} />
                        </div>
                    ))}
                    {enabledResorts.length === 0 && (
                        <p className="text-center text-slate-500 mt-10">No resorts selected.</p>
                    )}
                </div>
            )}
        </div>
    </div>
  )
}

export default App
