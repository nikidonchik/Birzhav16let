import { useEffect, useRef, useState } from 'react';
import {
  createChart,
  CandlestickSeries,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { Trade } from '@/lib/types';

const CHART_BASE = {
  layout: {
    background: { type: ColorType.Solid, color: 'transparent' },
    textColor: '#848E9C',
    fontSize: 11,
  },
  grid: {
    vertLines: { color: 'rgba(132,142,156,0.06)' },
    horzLines: { color: 'rgba(132,142,156,0.06)' },
  },
  rightPriceScale: { borderColor: 'rgba(132,142,156,0.12)' },
  timeScale: { borderColor: 'rgba(132,142,156,0.12)', timeVisible: true, secondsVisible: false },
  crosshair: {
    vertLine: { color: 'rgba(14,203,129,0.4)', labelBackgroundColor: '#1E2329' },
    horzLine: { color: 'rgba(14,203,129,0.4)', labelBackgroundColor: '#1E2329' },
  },
};

interface Candle {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}

function bucketMs(tf: string): number {
  const m: Record<string, number> = {
    '1m': 60_000,
    '5m': 300_000,
    '15m': 900_000,
    '1h': 3_600_000,
    '1D': 86_400_000,
  };
  return m[tf] ?? 60_000;
}

const MAX_CANDLES = 1500;

// Candles exist for every bucket since the first trade, like on TradingView:
// buckets without trades carry the last known price forward, so a new candle
// opens on every timeframe tick whether or not anyone is online.
function buildCandles(trades: Trade[], tf: string): Candle[] {
  const size = bucketMs(tf);
  const sorted = [...trades].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  if (sorted.length === 0) return [];

  const map = new Map<number, Candle>();
  for (const t of sorted) {
    const ts = new Date(t.created_at).getTime();
    const bucket = Math.floor(ts / size) * size;
    const price = Number(t.price);
    const existing = map.get(bucket);
    if (!existing) {
      map.set(bucket, {
        time: (bucket / 1000) as UTCTimestamp,
        open: price,
        high: price,
        low: price,
        close: price,
      });
    } else {
      existing.high = Math.max(existing.high, price);
      existing.low = Math.min(existing.low, price);
      existing.close = price;
    }
  }

  const firstBucket = Number(map.keys().next().value);
  const nowBucket = Math.floor(Date.now() / size) * size;
  const candles: Candle[] = [];
  for (let b = firstBucket; b <= nowBucket; b += size) {
    const existing = map.get(b);
    if (existing) {
      candles.push(existing);
    } else {
      const time = (b / 1000) as UTCTimestamp;
      const prev = candles[candles.length - 1];
      const flat = prev ? prev.close : 0;
      candles.push({ time, open: flat, high: flat, low: flat, close: flat });
    }
  }
  return candles.slice(-MAX_CANDLES);
}

interface Props {
  trades: Trade[];
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
}

export default function PriceChart({ trades, timeframe, onTimeframeChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const lastCountRef = useRef(0);
  const [tick, setTick] = useState(0);

  // Re-render candles as time passes so the next candle opens on schedule
  // even when no trades come in.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      height: 320,
      width: container.clientWidth,
      autoSize: false,
      ...CHART_BASE,
    });
    chartRef.current = chart;

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#0ECB81',
      downColor: '#F6465D',
      borderUpColor: '#0ECB81',
      borderDownColor: '#F6465D',
      wickUpColor: '#0ECB81',
      wickDownColor: '#F6465D',
    });
    seriesRef.current = series;

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) chart.applyOptions({ width: w });
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      lastCountRef.current = 0;
    };
  }, []);

  useEffect(() => {
    if (!seriesRef.current) return;
    const candles = buildCandles(trades, timeframe);
    if (candles.length === 0) return;
    seriesRef.current.setData(candles);
    if (candles.length !== lastCountRef.current) {
      if (lastCountRef.current === 0) {
        chartRef.current?.timeScale().fitContent();
      } else {
        chartRef.current?.timeScale().scrollToRealTime();
      }
      lastCountRef.current = candles.length;
    }
  }, [trades, timeframe, tick]);

  const tfs = ['1m', '5m', '15m', '1h', '1D'];

  return (
    <div>
      <div className="flex gap-1.5 mb-3 overflow-x-auto">
        {tfs.map((tf) => (
          <button
            key={tf}
            onClick={() => onTimeframeChange(tf)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              timeframe === tf
                ? 'bg-[#0ECB81]/15 text-[#0ECB81] border border-[#0ECB81]/40'
                : 'bg-[#0B0E11] text-[#848E9C] border border-transparent hover:text-white'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>
      <div
        ref={containerRef}
        style={{ height: 320, width: '100%' }}
        className="rounded-xl overflow-hidden"
      />
    </div>
  );
}
