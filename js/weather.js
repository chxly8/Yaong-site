// 실제 날씨 (서울 기준, 키 필요 없는 Open-Meteo 무료 날씨) — 20분마다 한 번만 확인
let cache = null, at = 0, busy = null;
const MAP = c => c <= 1 ? 'clear' : (c <= 3 || c === 45 || c === 48) ? 'cloudy' : ((c >= 71 && c <= 77) || c === 85 || c === 86) ? 'snow' : 'rain';
export async function realWeather() {
  if (cache && Date.now() - at < 20 * 60 * 1000) return cache;
  if (busy) return busy;
  busy = (async () => {
    try {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 6000);
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=weather_code&timezone=Asia%2FSeoul', { signal: ac.signal });
      clearTimeout(t); const j = await r.json();
      const c = j && j.current && j.current.weather_code; if (typeof c === 'number') { cache = MAP(c); at = Date.now(); }
    } catch (e) { }
    busy = null; return cache || 'clear';
  })();
  return busy;
}
