import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  MapPin, 
  Wind, 
  Droplets, 
  Sun, 
  Sunrise, 
  Sunset, 
  Umbrella, 
  Thermometer, 
  CloudRain, 
  CloudSnow, 
  Cloud, 
  Moon,
  AlertTriangle,
  Glasses,
  Coffee,
  Clock,
  Calendar,
  ArrowDown,
  ArrowUp,
  Star,
  Trash2,
  X
} from 'lucide-react';

// --- Utility Functions ---

const toFahrenheit = (c) => ((c * 9) / 5 + 32).toFixed(1);
const toKelvin = (c) => (c + 273.15).toFixed(1);

const getTempLabel = (t) => {
  if (t < 0) return "Freezing";
  if (t < 10) return "Chilly";
  if (t < 20) return "Cool";
  if (t < 25) return "Comfortable";
  if (t < 30) return "Warm";
  if (t < 35) return "Hot";
  return "Scorching";
};

const getUVLabel = (uv) => {
  if (uv <= 2) return "Low";
  if (uv <= 5) return "Moderate";
  if (uv <= 7) return "High";
  if (uv <= 10) return "Very High";
  return "Extreme";
};

const getHumidLabel = (h) => {
  if (h < 30) return "Dry";
  if (h < 60) return "Comfortable";
  return "Sticky";
};

const getWindLabel = (w) => {
  if (w < 10) return "Calm";
  if (w < 20) return "Breezy";
  if (w < 40) return "Windy";
  return "Gale";
};

const getWeatherIcon = (code, isNight = false) => {
  if (isNight && (code === 0 || code === 1)) return <Moon className="w-12 h-12 text-yellow-200" />;
  
  // WMO Weather interpretation codes
  if (code === 0) return <Sun className="w-12 h-12 text-yellow-400" />;
  if (code >= 1 && code <= 3) return <Cloud className="w-12 h-12 text-gray-200" />;
  if (code >= 45 && code <= 48) return <Cloud className="w-12 h-12 text-gray-400" />;
  if (code >= 51 && code <= 67) return <CloudRain className="w-12 h-12 text-blue-400" />;
  if (code >= 71 && code <= 77) return <CloudSnow className="w-12 h-12 text-white" />;
  if (code >= 80 && code <= 82) return <CloudRain className="w-12 h-12 text-blue-600" />;
  if (code >= 95 && code <= 99) return <AlertTriangle className="w-12 h-12 text-red-400" />;
  
  return <Sun className="w-12 h-12 text-yellow-400" />;
};

const getWeatherDescription = (code) => {
  const codes = {
    0: "Clear sky",
    1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Depositing rime fog",
    51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
    61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
    71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
    95: "Thunderstorm", 96: "Thunderstorm with hail"
  };
  return codes[code] || "Unknown";
};

const getBackgroundGradient = (code, isNight) => {
  if (isNight) return "from-slate-900 to-indigo-950 text-white"; // Night theme
  
  // Day themes
  if (code === 0 || code === 1) return "from-sky-400 to-blue-500 text-white"; // Sunny
  if (code >= 2 && code <= 3) return "from-gray-400 to-slate-500 text-white"; // Cloudy
  if (code >= 51 && code <= 67) return "from-slate-700 to-slate-800 text-white"; // Rainy
  if (code >= 71) return "from-blue-100 to-white text-slate-800"; // Snow (Light text)
  if (code >= 95) return "from-gray-800 to-black text-white"; // Storm
  
  return "from-blue-500 to-cyan-400 text-white"; // Default
};

const formatTime = (isoString) => {
  if (!isoString) return "--:--";
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function App() {
  const [city, setCity] = useState('');
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [geoData, setGeoData] = useState(null);
  
  const [currentTime, setCurrentTime] = useState(new Date());
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  // Saved Locations State
  const [savedLocations, setSavedLocations] = useState(() => {
    try {
      const saved = localStorage.getItem('weatherSavedLocations');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [showSavedList, setShowSavedList] = useState(false);

  const searchRef = useRef(null);
  const savedListRef = useRef(null);

  // --- Layout Fixes Only (Removed CDN Injection) ---
  useEffect(() => {
    // FORCE FULL SCREEN LAYOUT (Fixes the "Half Screen" issue)
    const style = document.createElement('style');
    style.innerHTML = `
      html, body, #root {
        width: 100%;
        min-height: 100vh;
        margin: 0;
        padding: 0;
        max-width: none !important;
        display: flex;
        flex-direction: column;
      }
      #root {
        flex: 1;
      }
    `;
    document.head.appendChild(style);

    return () => {
      // Cleanup styles on unmount
      if (document.head.contains(style)) {
        document.head.removeChild(style);
      }
    };
  }, []);

  useEffect(() => {
    handleUseLocation();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
      if (savedListRef.current && !savedListRef.current.contains(event.target)) {
        setShowSavedList(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      clearInterval(timer);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Persist Saved Locations
  useEffect(() => {
    localStorage.setItem('weatherSavedLocations', JSON.stringify(savedLocations));
  }, [savedLocations]);

  const fetchWeatherByCoords = async (lat, lon, name, country) => {
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setShowSuggestions(false);
    setShowSavedList(false);
    
    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&past_days=1&forecast_days=2&timezone=auto`
      );
      
      if (!response.ok) throw new Error('Failed to fetch weather data');
      
      const data = await response.json();
      
      setGeoData({ name, country, lat, lon });
      setWeather(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = async (e) => {
    const value = e.target.value;
    setCity(value);

    if (value.length > 2) {
      try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${value}&count=5&language=en&format=json`);
        const data = await res.json();
        if (data.results) {
          setSuggestions(data.results);
          setShowSuggestions(true);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } catch (error) {
        console.error("Autocomplete error", error);
      }
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSelectSuggestion = (place) => {
    setCity(`${place.name}, ${place.country || ''}`);
    fetchWeatherByCoords(place.latitude, place.longitude, place.name, place.country);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!city.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&language=en&format=json`);
      const geoJson = await geoRes.json();

      if (!geoJson.results || geoJson.results.length === 0) {
        throw new Error('City not found. Please try again.');
      }

      const { latitude, longitude, name, country } = geoJson.results[0];
      await fetchWeatherByCoords(latitude, longitude, name, country);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation access denied. Please search for your city manually.');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        await fetchWeatherByCoords(latitude, longitude, "Your Location", "");
      },
      () => {
        setError('Unable to retrieve location. Please search manually.');
        setLoading(false);
      }
    );
  };

  const isLocationSaved = geoData && savedLocations.some(loc => loc.name === geoData.name && loc.country === geoData.country);

  const toggleSaveLocation = () => {
    if (!geoData) return;
    if (isLocationSaved) {
      setSavedLocations(prev => prev.filter(loc => loc.name !== geoData.name || loc.country !== geoData.country));
    } else {
      setSavedLocations(prev => [...prev, { ...geoData }]); 
    }
  };

  const deleteLocation = (e, name, country) => {
    e.stopPropagation();
    setSavedLocations(prev => prev.filter(loc => loc.name !== name || loc.country !== country));
  };

  const getSuggestions = (current, daily) => {
    const suggestions = [];
    const code = current.weather_code;
    const temp = current.temperature_2m;
    const uv = daily.uv_index_max[1]; 

    if (code >= 51) suggestions.push({ icon: <Umbrella className="w-5 h-5" />, text: "Carry an umbrella, it might rain." });
    if (uv > 6) suggestions.push({ icon: <Glasses className="w-5 h-5" />, text: "High UV! Wear sunglasses and sunscreen." });
    if (temp > 28) suggestions.push({ icon: <Droplets className="w-5 h-5" />, text: "It's hot. Carry a water bottle." });
    if (temp < 10) suggestions.push({ icon: <Coffee className="w-5 h-5" />, text: "It's chilly. Wear a warm jacket." });
    if (code === 0 && temp > 15 && temp < 25) suggestions.push({ icon: <Sun className="w-5 h-5" />, text: "Perfect weather for a walk!" });
    
    if (suggestions.length === 0) suggestions.push({ icon: <Sun className="w-5 h-5" />, text: "Enjoy your day!" });
    return suggestions;
  };

  const yesterdayIndex = 0;
  const todayIndex = 1;
  const tomorrowIndex = 2;

  const currentCode = weather?.current?.weather_code || 0;
  const isNight = weather?.current?.is_day === 0;
  const themeClass = getBackgroundGradient(currentCode, isNight);
  const todayData = weather?.daily;
  const currentTemp = weather?.current?.temperature_2m;
  const feelsLike = weather?.current?.apparent_temperature;

  return (
    // Changed: Using w-screen and min-h-screen to enforce full coverage
    <div className={`w-screen min-h-screen transition-colors duration-1000 bg-gradient-to-br ${themeClass} font-sans flex flex-col items-center justify-start md:justify-center p-0 md:p-6 overflow-x-hidden`}>
      
      {/* Container: Full width on mobile, constrained max-width on desktop */}
      <div className="w-full max-w-7xl backdrop-blur-md bg-white/10 md:rounded-3xl shadow-2xl flex flex-col overflow-hidden min-h-screen md:min-h-[85vh] border-none md:border border-white/20">
        
        {/* Header / Search */}
        <div className="p-4 md:p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-black/10 relative z-20">
          <div className="flex flex-col gap-1 w-full md:w-auto">
            <div className="flex items-center gap-2">
              <MapPin className="w-6 h-6 shrink-0" />
              <h1 className="text-xl md:text-3xl font-bold tracking-wide truncate max-w-[200px] sm:max-w-md">
                {geoData?.name || "Weather App"}{geoData?.country ? `, ${geoData.country}` : ''}
              </h1>
              {geoData && (
                <button 
                  onClick={toggleSaveLocation}
                  className="ml-2 hover:scale-110 transition-transform focus:outline-none"
                  title={isLocationSaved ? "Remove from saved" : "Save location"}
                >
                  <Star 
                    className={`w-6 h-6 ${isLocationSaved ? "fill-yellow-400 text-yellow-400" : "text-white/50 hover:text-white"}`} 
                  />
                </button>
              )}
            </div>
            <div className="flex items-center gap-4 text-xs md:text-sm opacity-80 pl-8">
              <div className="flex items-center gap-1">
                <Calendar className="w-3 h-3 md:w-4 md:h-4" />
                <span>{currentTime.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
              </div>
              <div className="w-px h-3 bg-white/50"></div>
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3 md:w-4 md:h-4" />
                <span>{currentTime.toLocaleTimeString()}</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2 w-full md:w-auto relative" ref={searchRef}>
            <form onSubmit={handleSearch} className="flex-1 relative z-10">
              <input 
                type="text" 
                placeholder="Search city..." 
                className="w-full pl-4 pr-10 py-2.5 rounded-full bg-white/20 border border-white/30 focus:outline-none focus:ring-2 focus:ring-white/50 placeholder-white/70 text-white min-w-[200px]"
                value={city}
                onChange={handleInputChange}
                onFocus={() => city.length > 2 && setShowSuggestions(true)}
              />
              <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 text-white/80 hover:text-white">
                <Search className="w-5 h-5" />
              </button>
            </form>
            
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white/90 backdrop-blur-xl rounded-xl shadow-xl overflow-hidden z-20 text-slate-800">
                {suggestions.map((place) => (
                  <button
                    key={place.id}
                    onClick={() => handleSelectSuggestion(place)}
                    className="w-full text-left px-4 py-2 hover:bg-blue-100 transition-colors flex items-center justify-between group border-b border-gray-100 last:border-0"
                  >
                    <div>
                      <span className="font-bold">{place.name}</span>
                      <span className="text-xs text-gray-500 block">{place.admin1}, {place.country}</span>
                    </div>
                    <MapPin className="w-4 h-4 text-gray-400 group-hover:text-blue-500" />
                  </button>
                ))}
              </div>
            )}
            
            <div className="relative" ref={savedListRef}>
               <button 
                onClick={() => setShowSavedList(!showSavedList)}
                className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors relative"
                title="My Saved Locations"
              >
                <Star className={`w-5 h-5 ${savedLocations.length > 0 ? "fill-white text-white" : ""}`} />
              </button>
              
              {showSavedList && (
                 <div className="absolute top-full right-0 mt-2 w-64 bg-white/90 backdrop-blur-xl rounded-xl shadow-xl overflow-hidden z-20 text-slate-800">
                  <div className="px-4 py-2 border-b border-gray-200 bg-gray-50 font-bold text-sm text-gray-600">
                    Saved Locations
                  </div>
                  {savedLocations.length === 0 ? (
                    <div className="p-4 text-center text-sm text-gray-500">No saved locations yet.</div>
                  ) : (
                    savedLocations.map((loc, idx) => (
                      <div 
                        key={`${loc.name}-${idx}`} 
                        onClick={() => fetchWeatherByCoords(loc.lat, loc.lon, loc.name, loc.country)}
                        className="w-full text-left px-4 py-3 hover:bg-blue-100 transition-colors flex items-center justify-between group border-b border-gray-100 cursor-pointer"
                      >
                        <span className="font-medium text-sm">{loc.name}, {loc.country}</span>
                        <button 
                          onClick={(e) => deleteLocation(e, loc.name, loc.country)}
                          className="p-1 hover:bg-red-100 rounded text-gray-400 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                 </div>
              )}
            </div>

            <button 
              onClick={handleUseLocation}
              className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
              title="Use my location"
            >
              <MapPin className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Improved Error Notification (Smaller, Dismissible) */}
        {error && (
          <div className="bg-red-500/90 text-white px-4 py-2 mx-4 mt-2 rounded-lg flex items-center justify-between animate-in fade-in slide-in-from-top-2">
            <span className="text-sm font-medium">{error}</span>
            <button onClick={() => setError(null)} className="p-1 hover:bg-white/20 rounded-full">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && !weather && (
          <div className="flex-grow flex flex-col items-center justify-center p-12">
            <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-white mb-4"></div>
            <p className="animate-pulse opacity-70">Fetching weather data...</p>
          </div>
        )}

        {/* Main Content */}
        {weather && !loading && (
          <div className="p-4 md:p-8 flex-grow overflow-y-auto custom-scrollbar">
            
            {/* Top Section: Temp & Suggestion */}
            <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-8 lg:mb-12">
              
              {/* Temperature Block */}
              <div className="text-center lg:text-left flex-1">
                <div className="flex items-center justify-center lg:justify-start gap-4 mb-2">
                  <div className="drop-shadow-lg scale-110 md:scale-125 transform transition-transform hover:scale-125 duration-500">
                    {getWeatherIcon(currentCode, isNight)}
                  </div>
                  <div className="flex flex-col">
                    <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1">
                      <span className="text-6xl md:text-8xl font-bold tracking-tighter drop-shadow-md">
                        {Math.round(currentTemp)}°C
                      </span>
                      <span className="text-lg md:text-2xl font-semibold bg-white/20 px-4 py-1.5 rounded-xl backdrop-blur-md">
                        {getTempLabel(currentTemp)}
                      </span>
                    </div>
                    
                    <div className="flex flex-col md:flex-row md:items-center gap-2 mt-2 justify-center lg:justify-start">
                      <span className="text-lg md:text-xl opacity-90 font-medium">
                        {getWeatherDescription(currentCode)}
                      </span>
                      <span className="hidden md:inline text-white/40">•</span>
                      <span className="text-sm md:text-base font-medium bg-black/20 px-3 py-1 rounded-full text-white/90">
                        Feels like {Math.round(feelsLike)}°C
                      </span>
                    </div>
                  </div>
                </div>
                
                {/* 3 Scales Display */}
                <div className="mt-6 flex flex-wrap justify-center lg:justify-start gap-4 text-sm md:text-base bg-white/10 py-4 px-6 rounded-2xl inline-flex backdrop-blur-sm border border-white/10 shadow-inner">
                  <div className="flex flex-col items-center min-w-[60px]">
                    <span className="font-bold text-lg">{Math.round(currentTemp)}</span>
                    <span className="opacity-60 text-[10px] md:text-xs uppercase tracking-widest">Celsius</span>
                  </div>
                  <div className="w-px bg-white/20 h-10"></div>
                  <div className="flex flex-col items-center min-w-[60px]">
                    <span className="font-bold text-lg">{toFahrenheit(currentTemp)}</span>
                    <span className="opacity-60 text-[10px] md:text-xs uppercase tracking-widest">Fahr</span>
                  </div>
                  <div className="w-px bg-white/20 h-10"></div>
                  <div className="flex flex-col items-center min-w-[60px]">
                    <span className="font-bold text-lg">{toKelvin(currentTemp)}</span>
                    <span className="opacity-60 text-[10px] md:text-xs uppercase tracking-widest">Kelvin</span>
                  </div>
                </div>
              </div>

              {/* Suggestions Box */}
              <div className="bg-white/20 backdrop-blur-md p-6 rounded-3xl w-full max-w-md border border-white/10 shadow-lg hover:bg-white/25 transition-colors">
                <h3 className="text-xs md:text-sm font-bold uppercase tracking-wider opacity-70 mb-4 border-b border-white/20 pb-2">Smart Suggestions</h3>
                <div className="space-y-4">
                  {getSuggestions(weather.current, weather.daily).map((item, idx) => (
                    <div key={idx} className="flex items-center gap-4">
                      <div className="p-2.5 bg-white/20 rounded-full shrink-0">{item.icon}</div>
                      <p className="text-sm md:text-base font-medium leading-tight">{item.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-10">
              <DetailMeter 
                icon={<Wind />} 
                label="Wind Speed" 
                value={weather.current.wind_speed_10m}
                unit="km/h"
                max={50}
                qualitative={getWindLabel(weather.current.wind_speed_10m)}
              />
              <DetailMeter 
                icon={<Droplets />} 
                label="Humidity" 
                value={weather.current.relative_humidity_2m}
                unit="%"
                max={100}
                qualitative={getHumidLabel(weather.current.relative_humidity_2m)}
              />
              <DetailMeter 
                icon={<Sun />} 
                label="UV Index" 
                value={todayData.uv_index_max[todayIndex]} 
                unit=""
                max={11}
                qualitative={getUVLabel(todayData.uv_index_max[todayIndex])}
              />
              
              <div className="bg-white/10 p-5 rounded-3xl flex flex-col justify-between border border-white/10 hover:bg-white/20 transition-colors min-h-[140px]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Sunrise className="w-6 h-6 text-yellow-300" />
                    <span className="text-xs opacity-80 uppercase font-bold">Rise</span>
                  </div>
                  <span className="text-lg font-bold">{formatTime(todayData.sunrise[todayIndex])}</span>
                </div>
                <div className="w-full h-px bg-white/20 my-1"></div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sunset className="w-6 h-6 text-orange-400" />
                    <span className="text-xs opacity-80 uppercase font-bold">Set</span>
                  </div>
                  <span className="text-lg font-bold">{formatTime(todayData.sunset[todayIndex])}</span>
                </div>
              </div>
            </div>

            {/* Forecast Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6">
              <ForecastCard 
                title="Yesterday" 
                date="Day Before Today"
                tempMax={todayData.temperature_2m_max[yesterdayIndex]}
                tempMin={todayData.temperature_2m_min[yesterdayIndex]}
                code={todayData.weather_code[yesterdayIndex]}
                opacity="opacity-70"
              />
              <ForecastCard 
                title="Tomorrow" 
                date="Next Day Forecast"
                tempMax={todayData.temperature_2m_max[tomorrowIndex]}
                tempMin={todayData.temperature_2m_min[tomorrowIndex]}
                code={todayData.weather_code[tomorrowIndex]}
                highlight
              />
            </div>

          </div>
        )}
        
        {/* Footer */}
        <div className="text-center p-4 text-white/40 text-xs bg-black/10 mt-auto w-full">
           ruchis edition weather• Designed for Prodigy Infotech Task-05
        </div>
      </div>
    </div>
  );
}

// Sub-components
function DetailMeter({ icon, label, value, unit, max, qualitative }) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  
  let barColor = "bg-green-400";
  if (percentage > 40) barColor = "bg-yellow-400";
  if (percentage > 70) barColor = "bg-orange-500";
  if (percentage > 90) barColor = "bg-red-500";

  return (
    <div className="bg-white/10 p-5 rounded-3xl flex flex-col justify-between border border-white/10 hover:bg-white/20 transition-colors min-h-[140px]">
      <div className="flex justify-between items-start mb-2">
        <div className="opacity-80 p-2 bg-white/10 rounded-xl">{icon}</div>
        <div className="text-right">
           <span className="text-2xl font-bold block leading-none">{value}<span className="text-sm ml-1 opacity-60 font-normal">{unit}</span></span>
        </div>
      </div>
      
      <div className="mt-auto">
        <div className="flex justify-between items-end mb-2">
          <span className="text-xs uppercase tracking-wider opacity-60 font-bold">{label}</span>
          <span className="text-xs font-bold text-white/90">{qualitative}</span>
        </div>
        <div className="w-full h-2.5 bg-black/20 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-1000 ${barColor}`} style={{ width: `${percentage}%` }}></div>
        </div>
      </div>
    </div>
  );
}

function ForecastCard({ title, date, tempMax, tempMin, code, highlight, opacity = "" }) {
  return (
    <div className={`bg-black/20 p-6 rounded-3xl flex items-center justify-between ${highlight ? 'border border-white/40 bg-white/10' : 'border border-transparent'} ${opacity}`}>
      <div className="flex items-center gap-5">
        <div className="scale-110">{getWeatherIcon(code)}</div>
        <div>
          <h4 className="font-bold text-xl">{title}</h4>
          <span className="text-sm opacity-75">{date}</span>
        </div>
      </div>
      <div className="text-right">
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-2">
            <span className="text-xs opacity-60">High</span>
            <span className="text-2xl font-bold">{Math.round(tempMax)}°</span>
          </div>
          <div className="flex items-center gap-2">
             <span className="text-xs opacity-60">Low</span>
             <span className="text-lg opacity-80">{Math.round(tempMin)}°</span>
          </div>
        </div>
        <div className="text-xs opacity-70 mt-1">{getWeatherDescription(code)}</div>
      </div>
    </div>
  );
}