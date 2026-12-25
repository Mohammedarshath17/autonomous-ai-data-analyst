import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Analysis, colors, format, Metric, metrics, Row } from "./data";

export function Sparkline({ metric, rows }: { metric: Metric; rows: Row[] }) {
  const color = colors[metric];
  return (
    <div className="spark" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={rows}
          margin={{ left: 2, right: 2, top: 3, bottom: 0 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id={metric} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Area
            type="monotone"
            dataKey={metric}
            stroke={color}
            strokeWidth={1.9}
            fill={"url(#" + metric + ")"}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Chart({ data }: { data: Analysis }) {
  const { metric, dimension } = data.plan;
  const color = colors[metric];
  const horizontal = dimension === "state";
  const monthly = dimension === "month";
  const numeric = (n: number) => format(metric, n, true);
  const axis = {
    axisLine: false,
    tickLine: false,
    tickMargin: 10,
    stroke: "#72798c",
    fontSize: 12,
  };
  const tooltip = (
    <Tooltip
      formatter={(value) => [format(metric, Number(value)), metrics[metric]]}
      cursor={
        monthly
          ? { stroke: "#c4c7d0", strokeDasharray: "4 4" }
          : { fill: "#f5f6fb" }
      }
      contentStyle={{
        borderRadius: 10,
        border: "1px solid #e4e6ee",
        boxShadow: "0 4px 16px #2029490c",
        fontSize: 13,
      }}
    />
  );
  const body = (
    <>
      <CartesianGrid stroke="#e3e6ee" vertical={false} strokeDasharray="4 5" />
      <XAxis
        dataKey="label"
        {...axis}
        minTickGap={9}
        tickFormatter={(s: string) => s.slice(0, 3)}
      />
      <YAxis
        {...axis}
        domain={["auto", "auto"]}
        width={63}
        tickFormatter={numeric}
        tickCount={5}
      />
      {tooltip}
    </>
  );
  const margin = { top: 14, left: -3, right: 18, bottom: 6 };
  return (
    <div className="plot" aria-label={metrics[metric] + " by " + dimension}>
      <ResponsiveContainer
        width="100%"
        height={horizontal ? Math.max(265, data.rows.length * 36) : "100%"}
      >
        {horizontal ? (
          <BarChart
            layout="vertical"
            data={data.rows}
            margin={{ ...margin, left: 0, right: 24 }}
          >
            <CartesianGrid
              stroke="#e3e6ee"
              horizontal={false}
              strokeDasharray="4 5"
            />
            <YAxis
              {...axis}
              interval={0}
              type="category"
              dataKey="label"
              width={114}
            />
            <XAxis
              {...axis}
              type="number"
              tickFormatter={numeric}
              tickCount={4}
            />
            {tooltip}
            <Bar
              dataKey={metric}
              fill={color}
              radius={[0, 5, 5, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          </BarChart>
        ) : monthly ? (
          <AreaChart data={data.rows} margin={margin}>
            <defs>
              <linearGradient id="mainFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.24} />
                <stop offset="100%" stopColor={color} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            {body}
            <Area
              type="monotone"
              dataKey={metric}
              stroke={color}
              strokeWidth={3}
              fill="url(#mainFill)"
              dot={{ r: 3.4, strokeWidth: 2.2, fill: "white" }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        ) : (
          <BarChart data={data.rows} margin={margin}>
            {body}
            <Bar
              dataKey={metric}
              fill={color}
              radius={[6, 6, 0, 0]}
              maxBarSize={55}
              isAnimationActive={false}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
