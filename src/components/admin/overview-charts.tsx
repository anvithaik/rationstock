"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { weekLabel } from "@/lib/utils/analytics";

/**
 * Super Admin overview charts (spec 7.4, Phase 10). Real numbers from the
 * database functions admin_weekly_signups() and admin_shops_by_district().
 *
 * One series each, so one colour (the brand red) and no legend; the card
 * title says what is plotted. Hover shows a tooltip, and "Show as table"
 * gives the same numbers as text (screen readers, colour-blind readers).
 * Thin bars (≤ 24px) with a 4px rounded end, light solid gridlines.
 */

const BAR_COLOUR = "var(--primary)";
const GRID_COLOUR = "var(--border)";
const AXIS_TEXT = { fill: "var(--muted-foreground)", fontSize: 12 };

export type WeeklySignup = { week_start: string; new_users: number };
export type DistrictShops = { district: string; shops: number };

export function WeeklySignupsChart({ data }: { data: WeeklySignup[] }) {
  const rows = data.map((d) => ({
    label: weekLabel(d.week_start),
    value: d.new_users,
  }));
  const total = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <ChartCard
      title="New accounts per week"
      subtitle={`Last ${rows.length} weeks (week starts Monday) · ${total} in total`}
      table={{
        headers: ["Week starting", "New accounts"],
        rows: rows.map((r) => [r.label, r.value]),
      }}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={rows}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
        >
          <CartesianGrid vertical={false} stroke={GRID_COLOUR} />
          <XAxis
            dataKey="label"
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOUR }}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            allowDecimals={false}
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload, label }) => (
              <ChartTooltip
                active={active}
                value={payload?.[0]?.value}
                label={label}
                unit="new account"
                prefix="Week of"
              />
            )}
          />
          <Bar
            dataKey="value"
            fill={BAR_COLOUR}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function ShopsByDistrictChart({ data }: { data: DistrictShops[] }) {
  const rows = data.map((d) => ({ label: d.district, value: d.shops }));
  const total = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <ChartCard
      title="Approved shops per district"
      subtitle={`All 14 districts · ${total} approved shop${total === 1 ? "" : "s"}`}
      table={{
        headers: ["District", "Approved shops"],
        rows: rows.map((r) => [r.label, r.value]),
      }}
    >
      {/* Horizontal bars: long district names stay readable. */}
      <ResponsiveContainer width="100%" height={rows.length * 26 + 16}>
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 32, bottom: 0, left: 0 }}
          barCategoryGap={4}
        >
          <XAxis type="number" allowDecimals={false} hide />
          <YAxis
            type="category"
            dataKey="label"
            width={128}
            tick={AXIS_TEXT}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOUR }}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload, label }) => (
              <ChartTooltip
                active={active}
                value={payload?.[0]?.value}
                label={label}
                unit="shop"
              />
            )}
          />
          <Bar
            dataKey="value"
            fill={BAR_COLOUR}
            maxBarSize={18}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          >
            {/* The number at the end of each bar (text colour, not red). */}
            <LabelList
              dataKey="value"
              position="right"
              fill="var(--foreground)"
              fontSize={12}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function ChartTooltip({
  active,
  value: rawValue,
  label,
  unit,
  prefix,
}: {
  active?: boolean;
  value?: unknown;
  label?: unknown;
  unit: string;
  prefix?: string;
}) {
  if (!active || rawValue === undefined) return null;
  const value = Number(rawValue);
  const name = String(label ?? "");
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="font-medium">{prefix ? `${prefix} ${name}` : name}</p>
      <p className="text-muted-foreground">
        {value} {unit}
        {value === 1 ? "" : "s"}
      </p>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle: string;
  table: { headers: [string, string]; rows: [string, number][] };
  children: React.ReactNode;
}) {
  return (
    <figure className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
      <figcaption className="flex flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted-foreground">{subtitle}</span>
      </figcaption>
      {/* The picture is for sighted users; the table below has the numbers. */}
      <div aria-hidden>{children}</div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground select-none hover:text-foreground">
          Show as table
        </summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-1 font-medium">{table.headers[0]}</th>
              <th className="py-1 text-right font-medium">
                {table.headers[1]}
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map(([name, value]) => (
              <tr key={name} className="border-b last:border-0">
                <td className="py-1">{name}</td>
                <td className="py-1 text-right tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
