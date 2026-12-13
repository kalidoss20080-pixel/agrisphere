import { MapPin, Truck } from 'lucide-react';

const CITY_COORDS: Record<string, { x: number; y: number }> = {
  pollachi: { x: 115, y: 210 },
  coimbatore: { x: 120, y: 185 },
  erode: { x: 165, y: 165 },
  salem: { x: 205, y: 145 },
  thanjavur: { x: 255, y: 205 },
  madurai: { x: 195, y: 245 },
  bengaluru: { x: 185, y: 85 },
  chennai: { x: 325, y: 75 },
};

function resolveCoords(loc: string, fallbackX: number, fallbackY: number) {
  const lower = (loc || '').toLowerCase();
  for (const key of Object.keys(CITY_COORDS)) {
    if (lower.includes(key)) return CITY_COORDS[key];
  }
  return { x: fallbackX, y: fallbackY };
}

export function SupplyChainMap({ shipments }: { shipments: any[] }) {
  const active = shipments.slice(0, 6);
  return (
    <div className="agri-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-bold text-forest-950">Regional Logistics & Corridor Map</h3>
          <p className="text-xs text-forest-600">Visualizes origin-to-destination agricultural transit corridors (simulated GPS coordinates when carrier APIs are unconnected)</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-medium text-forest-800">
          <Truck className="h-3.5 w-3.5" /> {active.length} active routes
        </span>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-forest-100 bg-gradient-to-br from-forest-50 via-earth-50 to-emerald-50 p-3">
        <svg viewBox="0 0 420 290" className="h-64 w-full">
          {/* Subtle geographic grid */}
          <defs>
            <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#dcece2" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="420" height="290" fill="url(#grid)" />

          {/* Stylized South India Corridor Outline */}
          <path
            d="M 95 45 L 285 35 L 350 75 L 315 170 L 270 250 L 185 275 L 105 235 L 80 140 Z"
            fill="#ffffff"
            fillOpacity="0.65"
            stroke="#8bbfa2"
            strokeWidth="1.5"
          />

          {/* Hub nodes */}
          {Object.entries(CITY_COORDS).map(([name, pt]) => (
            <g key={name}>
              <circle cx={pt.x} cy={pt.y} r="3.5" fill="#256746" opacity="0.5" />
              <text x={pt.x + 6} y={pt.y + 3} fontSize="8.5" fill="#18422e" fontWeight="600" className="capitalize">
                {name}
              </text>
            </g>
          ))}

          {/* Shipment Arcs */}
          {active.map((s, idx) => {
            const orig = resolveCoords(s.origin_location, 120, 190);
            const dest = resolveCoords(s.destination_location, 325, 75);
            const midX = (orig.x + dest.x) / 2;
            const midY = Math.min(orig.y, dest.y) - 22 - (idx % 3) * 8;
            const isDelivered = s.status === 'Delivered';
            const color = s.is_delayed ? '#dc2626' : isDelivered ? '#059669' : '#d97706';
            return (
              <g key={s.id}>
                <path
                  d={`M ${orig.x} ${orig.y} Q ${midX} ${midY} ${dest.x} ${dest.y}`}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.2"
                  strokeDasharray={isDelivered ? undefined : '5 4'}
                />
                <circle cx={orig.x} cy={orig.y} r="4.5" fill="#1d5238" />
                <circle cx={dest.x} cy={dest.y} r="4.5" fill={color} />
              </g>
            );
          })}
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-forest-700">
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-forest-700" /> Farm Origin</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> In Transit / Active</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Delivered</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Delayed</span>
        </div>
      </div>
    </div>
  );
}
