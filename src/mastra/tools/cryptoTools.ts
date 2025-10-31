// tools/cryptoTools.ts
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { COIN_MAP } from "../utils/cryptoMapping";

/*  TYPES  */
export interface PricePoint {
  time: string;
  price: number;
}

export interface CoinTrend {
  name: string;
  prices: PricePoint[];
}

export interface TrendResult {
  summary: string;
  chartData: CoinTrend[];
}

/*  CACHE  */
interface CachedTrend {
  timestamp: number;
  data: TrendResult;
}

const trendCache: Record<string, CachedTrend> = {};
const CACHE_TTL = 1000 * 60 * 10; // 10 minutes

/*  HELPER: fetch coin trend  */
async function fetchCoinTrend(coin: string, days: number): Promise<CoinTrend> {
  const id = COIN_MAP[coin.toLowerCase()] || coin.toLowerCase();
  const name = coin.toUpperCase();

  if (days <= 1) {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`
    );
    const data = (await res.json()) as Record<string, { usd: number }>;
    const price = data[id]?.usd ?? 0;
    return { name, prices: [{ time: new Date().toLocaleDateString(), price }] };
  }

  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`
  );
  if (!res.ok) throw new Error(`Failed to fetch ${name} trend`);

  const json = (await res.json()) as { prices: [number, number][] };
  const prices = json.prices.map(([timestamp, price]) => ({
    time: new Date(timestamp).toLocaleDateString(),
    price,
  }));
  return { name, prices };
}

/*  HELPER: align timestamps  */
function alignTimestamps(coins: CoinTrend[]): CoinTrend[] {
  const allTimes = Array.from(
    new Set(coins.flatMap((c) => c.prices.map((p) => p.time)))
  ).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

  return coins.map((c) => ({
    name: c.name,
    prices: allTimes.map((time) => {
      const point = c.prices.find((p) => p.time === time);
      return { time, price: point?.price ?? 0 };
    }),
  }));
}

/*  TOOL: Single Coin  */
export const cryptoPriceTool = createTool({
  id: "crypto-price",
  description: "Fetch current price or historical trend for a single cryptocurrency.",
  inputSchema: z.object({
    coin: z.string(),
    days: z.number().optional(),
  }),
  outputSchema: z.object({
    symbol: z.string(),
    price: z.number().optional(),
    summary: z.string(),
    chartData: z.array(z.object({ time: z.string(), price: z.number() })),
    error: z.string().optional(),
  }),
  execute: async ({ context }) => {
    const { coin, days = 1 } = context;
    if (!coin) return { symbol: "", summary: "", chartData: [], error: "No coin provided." };

    const symbol = coin.toUpperCase();
    const cacheKey = `${symbol}:${days}`;
    const now = Date.now();

    if (trendCache[cacheKey] && now - trendCache[cacheKey].timestamp < CACHE_TTL) {
      const cached = trendCache[cacheKey].data.chartData[0];
      return {
        symbol,
        price: cached?.prices[0]?.price,
        summary: cached ? `Cached: ${symbol} price` : "",
        chartData: cached?.prices ?? [],
      };
    }

    try {
      const trend = await fetchCoinTrend(coin, days);
      trendCache[cacheKey] = {
        timestamp: now,
        data: { summary: `${symbol} trend`, chartData: [trend] },
      };

      return {
        symbol,
        price: trend.prices[0]?.price,
        summary:
          days <= 1
            ? `${symbol}: $${trend.prices[0]?.price.toLocaleString()} USD`
            : `Price trends for ${symbol}`,
        chartData: trend.prices,
      };
    } catch (err: unknown) {
      console.error("cryptoPriceTool error:", err);
      return { symbol, summary: "", chartData: [], error: "Failed to fetch data" };
    }
  },
});

/*  TOOL: Multi-Coin Comparison  */
export const trendComparisonTool = createTool({
  id: "trend-comparison",
  description: "Compare price trends of multiple cryptocurrencies (with 10-min cache).",
  inputSchema: z.object({
    coins: z.array(z.string()).min(2, "At least 2 coins required"),
    days: z.number().optional(),
  }),
  outputSchema: z.object({
    summary: z.string(),
    chartData: z.array(
      z.object({
        name: z.string(),
        prices: z.array(z.object({ time: z.string(), price: z.number() })),
      })
    ),
  }),
  execute: async ({ context }) => {
    const { coins, days = 7 } = context;
    const now = Date.now();
    const cacheKey = coins.sort().join(",").toUpperCase() + `:${days}`;

    if (trendCache[cacheKey] && now - trendCache[cacheKey].timestamp < CACHE_TTL) {
      return trendCache[cacheKey].data;
    }

    try {
      const trends = await Promise.all(coins.map((c) => fetchCoinTrend(c, days)));
      const aligned = alignTimestamps(trends);

      const result: TrendResult = {
        summary: `Price trends for ${coins.map((c) => c.toUpperCase()).join(" vs ")}`,
        chartData: aligned,
      };

      trendCache[cacheKey] = { timestamp: now, data: result };
      return result;
    } catch (err: unknown) {
      console.error("trendComparisonTool error:", err);
      return { summary: "Error fetching trends. Please try again later.", chartData: [] };
    }
  },
});
