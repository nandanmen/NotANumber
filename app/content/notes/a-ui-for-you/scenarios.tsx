import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { Paper } from "~/routes/n/paper";

/*
  A small mock UI for each scenario in the post, showing the proactive version:
  what the app knows, and the likely next actions as buttons. They're pictures
  of interfaces, so everything inside is inert and described by its label.
*/

function Mock({ label, children }: { label: string; children: ReactNode }) {
  return (
    // Pulled out over the list's indent, and to the screen's edges on phones.
    <figure
      aria-label={label}
      className="mt-6 mb-8 -ml-6 max-sm:-ml-11 max-sm:-mr-5"
    >
      <Paper>
        <div
          inert
          className="mx-auto max-w-md select-none overflow-hidden rounded-lg bg-white text-sm leading-normal shadow-md ring-1 ring-black/10"
        >
          {children}
        </div>
      </Paper>
    </figure>
  );
}

function Header({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-black/10 px-4 py-3">
      <p className="font-medium">{title}</p>
      {children}
    </div>
  );
}

/** The suggested actions, always at the bottom of the card. */
function Actions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-2 border-t border-black/10 bg-gray-2 px-4 py-3">
      {children}
    </div>
  );
}

function Action({ primary, children }: { primary?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      className={cn(
        "rounded px-3 py-1.5 text-left font-medium shadow-sm ring-1",
        primary ? "bg-gray-12 text-white ring-gray-12" : "bg-white ring-black/15",
      )}
    >
      {children}
    </button>
  );
}

function Status({ tone, children }: { tone: "red" | "yellow"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        tone === "red" ? "bg-red-3 text-red-11" : "bg-yellow-3 text-yellow-11",
      )}
    >
      <span className={cn("size-1.5 rounded-full", tone === "red" ? "bg-red-9" : "bg-yellow-9")} />
      {children}
    </span>
  );
}

export function FailedDeploy() {
  return (
    <Mock label="A failed deploy whose log ends in a missing STRIPE_KEY, with a button to set the secret.">
      <Header title="Deploy #218">
        <Status tone="red">Failed</Status>
      </Header>
      <div className="grid gap-y-1 px-4 py-4 font-mono text-[13px] text-gray-11">
        <p>Installed dependencies</p>
        <p>Built in 8.2s</p>
        <p className="-mx-2 rounded bg-red-3 px-2 py-1 text-red-11">
          Error: STRIPE_KEY is not defined
        </p>
      </div>
      <Actions>
        <Action primary>Set secret STRIPE_KEY</Action>
      </Actions>
    </Mock>
  );
}

// Latency in ms, sampled evenly over the last hour.
const LATENCY = [
  400, 440, 380, 420, 400, 460, 400, 420, 380, 440, 420, 580, 920, 1320, 1640, 1840,
];
const DEPLOYED_AT = 10;

const CHART = { width: 400, height: 100 };
const chartX = (index: number) => (index / (LATENCY.length - 1)) * CHART.width;
const chartY = (ms: number) => CHART.height - (ms / 2200) * CHART.height;

export function LatencySpike() {
  return (
    <Mock label="An API latency chart that spikes right after v124 was deployed, with buttons to roll back to v123 or open a PR that fixes the leaky connections.">
      <Header title="API latency">
        <Status tone="red">Spiking</Status>
      </Header>
      <div className="px-4 py-4">
        <p className="text-2xl font-medium tabular-nums">1,840 ms</p>
        <p className="text-gray-11">Usually around 420 ms</p>
        {/* The labels are HTML so they keep their size when the chart shrinks. */}
        <div className="relative mt-3">
          <svg
            viewBox={`0 0 ${CHART.width} ${CHART.height}`}
            className="w-full overflow-visible"
            aria-hidden="true"
          >
            <line
              x2={CHART.width}
              y1={CHART.height}
              y2={CHART.height}
              className="stroke-gray-6"
            />
            <line
              x1={chartX(DEPLOYED_AT)}
              x2={chartX(DEPLOYED_AT)}
              y2={CHART.height}
              className="stroke-gray-8"
              strokeDasharray="3 3"
            />
            <polyline
              points={LATENCY.map((ms, i) => `${chartX(i)},${chartY(ms)}`).join(" ")}
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-blue-9"
            />
            <circle
              cx={CHART.width}
              cy={chartY(LATENCY[LATENCY.length - 1])}
              r="5"
              strokeWidth="2"
              className="fill-blue-9 stroke-white"
            />
          </svg>
          <p
            className="absolute top-0 pr-2 text-xs text-gray-11"
            style={{ right: `${100 - (chartX(DEPLOYED_AT) / CHART.width) * 100}%` }}
          >
            v124 deployed
          </p>
        </div>
        <div className="mt-1 flex justify-between text-xs text-gray-11">
          <span>1 hour ago</span>
          <span>Now</span>
        </div>
        <p className="mt-3">v124 opens database connections without closing them.</p>
      </div>
      <Actions>
        <Action primary>Roll back to v123</Action>
        <Action>PR a fix to stop leaky connections</Action>
      </Actions>
    </Mock>
  );
}

export function HighBill() {
  return (
    <Mock label="An email saying this month's bill is $120, 200% over the $40 average, mostly from unused previews, with a button to turn off 20 of them.">
      <div className="flex items-center gap-3 border-b border-black/10 px-4 py-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-9 font-medium text-white">
          B
        </span>
        <div className="min-w-0">
          <p className="font-medium">Billing</p>
          <p className="text-gray-11">Your bill is 200% over your average</p>
        </div>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-y-2 px-4 py-4 tabular-nums">
        <dt className="text-gray-11">Your usual month</dt>
        <dd className="text-right">$40</dd>
        <dt>20 previews nobody has opened</dt>
        <dd className="text-right text-red-11">+$80</dd>
        <dt className="border-t border-black/10 pt-2 font-medium">This month</dt>
        <dd className="border-t border-black/10 pt-2 text-right font-medium">$120</dd>
      </dl>
      <Actions>
        <Action primary>Turn off 20 unused previews</Action>
      </Actions>
    </Mock>
  );
}

function Resource({ name, detail, isNew }: { name: string; detail: string; isNew?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-md px-3 py-2",
        isNew ? "border border-dashed border-blue-8 bg-blue-2" : "border border-black/15",
      )}
    >
      <p className="truncate font-medium">{name}</p>
      <p className="truncate text-gray-11">{detail}</p>
    </div>
  );
}

export function NewDatabase() {
  return (
    <Mock label="An application's page showing a database created a minute ago that isn't connected to it yet, with a button to connect it.">
      <Header title="storefront">
        <Status tone="yellow">Database not connected</Status>
      </Header>
      <div className="grid grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] items-center px-4 py-6">
        <Resource name="storefront" detail="Application" />
        <div className="border-t border-dashed border-gray-8" />
        <Resource name="orders-db" detail="Created 1m ago" isNew />
      </div>
      <Actions>
        <Action primary>Connect database</Action>
      </Actions>
    </Mock>
  );
}

export function RiskyMigration() {
  return (
    <Mock label="A migration that drops the carts table, warning that the API still reads from it, with buttons to open a PR that stops the reads or to deploy anyway.">
      <Header title="Deploy migration">
        <Status tone="yellow">Still in use</Status>
      </Header>
      <div className="grid gap-y-3 px-4 py-4">
        <p className="rounded bg-gray-3 px-3 py-2 font-mono text-[13px]">DROP TABLE carts;</p>
        <p>
          The API read from <span className="font-medium">carts</span> 1,204 times in the last hour.
          Those requests will fail once it’s gone.
        </p>
      </div>
      <Actions>
        <Action primary>Make a PR to the API to stop reading from the table</Action>
        <Action>Deploy anyway</Action>
      </Actions>
    </Mock>
  );
}
