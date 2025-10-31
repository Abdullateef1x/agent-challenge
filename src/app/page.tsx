"use client";

import { useEffect, useState } from "react";
import { useCoAgent, useCopilotAction } from "@copilotkit/react-core";
import { CopilotSidebar, CopilotKitCSSProperties } from "@copilotkit/react-ui";
import { z } from "zod";
import { AgentState as AgentStateSchema } from "@/mastra/agents";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type AgentState = z.infer<typeof AgentStateSchema>;

export  default function CopilotKitPage() {
  const [themeColor, setThemeColor] = useState("#0f172a");

  // Restore theme from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("themeColor");
    if (stored) setThemeColor(stored);
  }, []);

  // Persist theme changes
  useEffect(() => {
    localStorage.setItem("themeColor", themeColor);
  }, [themeColor]);

  useCopilotAction({
    name: "setThemeColor",
    parameters: [
      { name: "themeColor", description: "Set the theme color for CryptoChat UI", required: true },
    ],
    handler({ themeColor }) {
      setThemeColor(themeColor);
    },
  });

  useCopilotAction({
    name: "resetTheme",
    handler() {
      setThemeColor("#0f172a");
    },
  });

  return (
    <main style={{ "--copilot-kit-primary-color": themeColor } as CopilotKitCSSProperties}>
      <CryptoChatMain themeColor={themeColor} />
      <CopilotSidebar
        clickOutsideToClose={false}
        defaultOpen={true}
        labels={{
          title: "CryptoChat Assistant",
          initial:
            "👋 Welcome to **CryptoChat** — your AI crypto assistant!\n\nTry asking:\n- *Show Bitcoin price trends for the past week*\n- *Compare Ethereum and Solana prices*\n- *Set the theme to purple*",
        }}
      />
    </main>
  );
}

function CryptoChatMain({ themeColor }: { themeColor: string }) {
  const { state, setState } = useCoAgent<AgentState>({
    name: "cryptoAgent",
    initialState: {
      insights: [
        "💡 Ask about Bitcoin, Ethereum, Solana, and more!",
        "Compare multiple coins to see their trends.",
      ],
    },
  });

  const insights = state.insights?.length ? state.insights : [
    "💡 Ask about Bitcoin, Ethereum, Solana, and more!",
    "Compare multiple coins to see their trends.",
  ];

  /*  SINGLE COIN TOOL  */
  useCopilotAction({
    name: "cryptoPriceTool",
    description: "Fetch current price or historical trend for a single cryptocurrency.",
    available: "frontend",
    parameters: [
      { name: "coin", type: "string", required: true },
      { name: "days", type: "number", required: false },
    ],
    render: ({ args, result, status }) => {
      const coin = (args?.coin || "").toUpperCase() || "BTC";
      if (status !== "complete") {
        return (
          <div
            style={{ backgroundColor: themeColor }}
            className="rounded-xl shadow-xl mt-6 mb-4 max-w-md w-full p-4 text-white"
          >
            <p className="animate-pulse">Fetching {coin} data...</p>
          </div>
        );
      }

      const chartData = Array.isArray(result?.chartData) ? result.chartData : [];
      if (!chartData.length) return <></>;

      return <CryptoTrendCard themeColor={themeColor} args={{ coin }} result={result} />;
    },
  });

  /*  MULTI-COIN TOOL  */
  useCopilotAction({
    name: "trendComparisonTool",
    description: "Compare price trends of multiple cryptocurrencies",
    available: "frontend",
    parameters: [
      { name: "coinA", type: "string", required: true },
      { name: "coinB", type: "string", required: true },
      { name: "days", type: "number", required: false },
    ],
    render: ({ args, result, status }) => {
      const coins = [(args.coinA || "").toUpperCase(), (args.coinB || "").toUpperCase()];

      if (status !== "complete") {
        return (
          <div
            style={{ backgroundColor: themeColor }}
            className="rounded-xl shadow-xl mt-6 mb-4 max-w-md w-full p-4 text-white"
          >
            <p className="animate-pulse">Comparing {coins.join(" vs ")}...</p>
          </div>
        );
      }

      const chartData = Array.isArray(result?.chartData) ? result.chartData : [];
      if (!chartData.length && result?.error) {
        return (
          <div
            style={{ backgroundColor: themeColor }}
            className="rounded-xl shadow-xl mt-6 mb-4 max-w-md w-full p-4 text-white"
          >
            <p>{result.error}</p>
          </div>
        );
      }

      if (!chartData.length) return <></>;
      return <CompareCard themeColor={themeColor} args={{ coins }} result={result} />;
    },
  });

  return (
    <div
      style={{ backgroundColor: themeColor }}
      className="h-screen w-screen flex flex-col justify-center items-center text-white transition-colors duration-300"
    >
      <div className="bg-white/10 backdrop-blur-lg p-8 rounded-2xl shadow-xl max-w-2xl w-full">
        <h1 className="text-4xl font-bold text-center mb-2">CryptoChat 🪙</h1>
        <p className="text-gray-200 text-center mb-6">
          Ask about crypto prices, trends, or comparisons!
        </p>
        <hr className="border-white/20 my-6" />

        <div className="flex flex-col gap-3">
          {insights.map((text, i) => (
            <div
              key={i}
              className="bg-white/15 p-4 rounded-xl text-white relative group hover:bg-white/25 transition-all"
            >
              <p>{text}</p>
              <button
                onClick={() =>
                  setState({ ...state, insights: insights.filter((_, idx) => idx !== i) })
                }
                className="absolute right-3 top-3 opacity-0 group-hover:opacity-100 transition-opacity 
                  bg-red-500 hover:bg-red-600 text-white rounded-full h-6 w-6 flex items-center justify-center"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        {insights.length === 0 && (
          <p className="text-center text-white/80 italic my-8">
            No insights yet. Ask the assistant to share some!
          </p>
        )}
      </div>
    </div>
  );
}

/*  SINGLE COIN CARD  */
interface CryptoTrendResult {
  summary?: string;
  chartData?: { time: string; price: number }[];
}

interface CryptoTrendCardProps {
  args: { coin: string };
  result?: CryptoTrendResult;
  themeColor: string;
}

function CryptoTrendCard({ args, result, themeColor }: CryptoTrendCardProps) {
  const coin = args?.coin?.toUpperCase() ?? "UNKNOWN";
  const chartData: { time: string; price: number }[] = Array.isArray(result?.chartData)
    ? result.chartData.filter((p): p is { time: string; price: number } => p?.time !== undefined && p?.price !== undefined)
    : [];

  if (!chartData.length) return null;

  return (
    <div
      style={{ backgroundColor: themeColor }}
      className="rounded-xl shadow-xl mt-6 mb-4 max-w-md w-full p-4 text-white"
    >
      <h3 className="text-xl font-bold mb-2">{coin} Price Trend</h3>
      {result?.summary && <p className="text-sm text-white/80 mb-3">{result.summary}</p>}

      <div className="w-full h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid stroke="#ffffff22" strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fill: "#ffffffaa", fontSize: 10 }} />
            <YAxis tick={{ fill: "#ffffffaa", fontSize: 10 }} />
            <Tooltip
              contentStyle={{ backgroundColor: "#1e293b", border: "none" }}
              labelStyle={{ color: "#fff" }}
            />
            <Line type="monotone" dataKey="price" stroke="#22c55e" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/*  MULTI-COIN CARD  */
interface CoinData {
  name: string;
  prices: { time: string; price: number }[];
}

interface CompareResult {
  summary?: string;
  chartData?: CoinData[];
}

interface CompareCardProps {
  args: { coins: string[] };
  result?: CompareResult;
  themeColor: string;
}

const COLORS = ["#6366F1", "#F59E0B", "#10B981", "#EF4444", "#8B5CF6", "#F43F5E"];

function CompareCard({ args, result, themeColor }: CompareCardProps) {
  const coins = args?.coins ?? [];
  const chartData = Array.isArray(result?.chartData) ? result.chartData : [];
  const validCoins = chartData.filter((c): c is CoinData => Array.isArray(c?.prices) && c.prices.length > 0);

  if (!validCoins.length) return null;

  // Merge time series
  const merged: Record<string, Record<string, number>> = {};
  validCoins.forEach((coin) =>
    coin.prices.forEach((p) => {
      if (!merged[p.time]) merged[p.time] = {};
      merged[p.time][coin.name.toUpperCase()] = p.price;
    })
  );

  const mergedData = Object.entries(merged)
    .map(([time, values]) => ({ time, ...values }))
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  if (!mergedData.length) return null;

  return (
    <div
      style={{ backgroundColor: themeColor }}
      className="rounded-xl shadow-xl mt-6 mb-4 max-w-md w-full p-4 text-white"
    >
      <h3 className="text-xl font-bold mb-2">{coins.map((c) => c.toUpperCase()).join(" vs ")}</h3>
      {result?.summary && <p className="text-sm text-white/80 mb-3">{result.summary}</p>}

      <div className="w-full h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={mergedData}>
            <CartesianGrid stroke="#ffffff22" strokeDasharray="3 3" />
            <XAxis dataKey="time" tick={{ fill: "#ffffffaa", fontSize: 10 }} />
            <YAxis tick={{ fill: "#ffffffaa", fontSize: 10 }} />
            <Tooltip
              contentStyle={{ backgroundColor: "#1e293b", border: "none", borderRadius: 8 }}
              labelStyle={{ color: "#fff", fontWeight: 600 }}
            />
            {validCoins.map((coin, idx) => (
              <Line
                key={coin.name}
                type="monotone"
                dataKey={coin.name.toUpperCase()}
                name={coin.name.toUpperCase()}
                stroke={COLORS[idx % COLORS.length]}
                strokeWidth={2}
                dot={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
