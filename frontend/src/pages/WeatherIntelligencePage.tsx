import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CloudRain, CloudSun, Droplets, Search, Thermometer, Wind } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Badge, DataSourceBanner, LoadingState, PageHeader, StatCard } from '../components/ui/Common';

export function WeatherIntelligencePage() {
  const { user } = useAuth();
  const [locationInput, setLocationInput] = useState(user?.location || 'Coimbatore, India');
  const [activeLoc, setActiveLoc] = useState(user?.location || 'Coimbatore, India');

  const { data: weather, isLoading } = useQuery({
    queryKey: ['weather-full', activeLoc],
    queryFn: () => apiRequest<any>(`/api/weather/current?location=${encodeURIComponent(activeLoc)}`),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (locationInput.trim()) setActiveLoc(locationInput.trim());
  };

  if (isLoading) return <LoadingState message="Fetching agricultural weather forecast..." />;

  return (
    <div>
      <PageHeader
        title="Weather Intelligence & Agro-Advisories"
        subtitle="Multi-day meteorological forecasts paired with actionable irrigation, heat-stress, and fungal risk guidance."
        actions={
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="Enter farm city or district..."
              className="agri-input w-56 py-2 text-xs"
            />
            <button type="submit" className="agri-btn-primary py-2 text-xs">
              <Search className="h-3.5 w-3.5" /> Check
            </button>
          </form>
        }
      />

      {weather && (
        <>
          <DataSourceBanner
            isDemo={weather.is_demo}
            source={weather.source}
            timestamp={weather.last_updated}
            extra={weather.notice}
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Temperature" value={`${weather.temperature_c}°C`} hint={weather.condition} icon={<Thermometer className="h-5 w-5" />} tone="amber" />
            <StatCard label="Humidity" value={`${weather.humidity_pct}%`} hint="Canopy moisture watch" icon={<Droplets className="h-5 w-5" />} tone="sky" />
            <StatCard label="Rainfall Probability" value={`${weather.rainfall_prob_pct}%`} hint="Irrigation scheduling" icon={<CloudRain className="h-5 w-5" />} />
            <StatCard label="Wind Speed" value={`${weather.wind_kmh} km/h`} hint="Spray drift indicator" icon={<Wind className="h-5 w-5" />} tone="earth" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="agri-card p-5 lg:col-span-7">
              <h3 className="mb-4 font-display text-base font-bold text-forest-950">7-Day Temperature & Rain Probability</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weather.forecast || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dcece2" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="temp_max_c" name="Max Temp (°C)" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="rainfall_prob_pct" name="Rain Prob (%)" fill="#256746" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="agri-card p-5 lg:col-span-5">
              <h3 className="font-display text-base font-bold text-forest-950">Agricultural Planning Advisories</h3>
              <div className="mt-4 space-y-3">
                {(weather.advisories || []).map((adv: any, i: number) => (
                  <div key={i} className="rounded-2xl border border-forest-100 bg-earth-50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-forest-950">{adv.title}</span>
                      <Badge variant={adv.level === 'warning' ? 'warning' : adv.level === 'caution' ? 'danger' : 'success'}>
                        {adv.level}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-forest-700">{adv.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 agri-card p-5">
            <h3 className="mb-3 font-display text-base font-bold text-forest-950">Daily Breakdown — {weather.location}</h3>
            <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {(weather.forecast || []).map((day: any) => (
                <div key={day.date} className="rounded-xl border border-forest-100 bg-earth-50 p-3 text-center">
                  <p className="text-xs font-bold text-forest-900">{day.date}</p>
                  <CloudSun className="mx-auto my-2 h-6 w-6 text-forest-700" />
                  <p className="text-xs font-semibold text-forest-950">{day.temp_min_c}° – {day.temp_max_c}°C</p>
                  <p className="mt-1 text-[11px] text-forest-600">{day.condition}</p>
                  <p className="mt-1 text-[11px] font-semibold text-sky-700">Rain: {day.rainfall_prob_pct}%</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
