import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { Paper } from "~/routes/n/paper";
import { BeforeAfter } from "./before-after";

/*
  A pair of small mock UIs for each scenario in the post. On the left, the chat
  version: the user has to work out what to ask. On the right, the proactive
  one: what the app knows, and the likely next actions as buttons. They're
  pictures of interfaces, so everything inside is inert and described by its
  label.
*/

/**
 * Lays its children on paper. Bleeds past the text on both sides where there's
 * room, and to the screen's edges on phones. Inside a list, it's also pulled
 * over the indent.
 */
function PaperFigure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure
      aria-label={label}
      className="[--bleed:0rem] max-sm:[--bleed:1.25rem] md:[--bleed:2.25rem] xl:[--bleed:10.25rem] [--indent:0rem] [li>&]:[--indent:1.5rem] mr-[calc(-1*var(--bleed))] ml-[calc(-1*var(--bleed)-var(--indent))] [li>&]:mt-6 [li>&]:mb-8"
    >
      <Paper>{children}</Paper>
    </figure>
  );
}

function Mock({
  label,
  chat,
  children,
}: {
  label: string;
  chat: ReactNode;
  children: ReactNode;
}) {
  return (
    <PaperFigure label={label}>
      {/* Runs the whole height of the paper, like the hole margins' edges. */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 -z-10 border-l border-border max-md:hidden"
      />
      <div
        inert
        className="grid select-none gap-8 text-sm leading-normal max-md:mx-auto max-md:max-w-md md:grid-cols-2 xl:gap-x-16"
      >
        <Column title="Chat">{chat}</Column>
        <Column title="Proactive">{children}</Column>
      </div>
    </PaperFigure>
  );
}

/** A titled card. The cards in a figure share a height, so their footers line up. */
function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <p className="mb-2 font-medium text-gray-11">{title}</p>
      <div className="flex grow flex-col overflow-hidden rounded-lg bg-white shadow-md ring-1 ring-black/10">
        {children}
      </div>
    </div>
  );
}

/** A chat window. Without a question, it's still waiting for one. */
function Chat({ question, answer }: { question?: string; answer?: string }) {
  return (
    <>
      <div className="flex grow flex-col gap-y-3 px-4 py-4">
        {question ? (
          <>
            <p className="ml-8 w-fit self-end rounded-2xl rounded-br-sm bg-gray-4 px-3 py-2">
              {question}
            </p>
            <p className="mr-4">{answer}</p>
          </>
        ) : (
          <p className="m-auto py-8 text-base font-medium">What can I help with?</p>
        )}
      </div>
      <div className="px-4 pb-4">
        <div className="flex items-center justify-between rounded-full py-1.5 pr-1.5 pl-4 ring-1 ring-black/15">
          <span className="text-gray-10">Ask anything</span>
          <span className="grid size-6 place-items-center rounded-full bg-gray-5 text-gray-10">
            <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
              <path
                d="M6 10.5v-9M2 5.5l4-4 4 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>
      </div>
    </>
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
    <div className="mt-auto flex flex-wrap gap-2 border-t border-black/10 bg-gray-2 px-4 py-3">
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
        "flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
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
    <Mock
      label="Two versions of a failed deploy. Chat: the user asks why the build failed and is told how to add the missing secret. Proactive: the deploy log ends in the missing STRIPE_KEY, with a button to set it."
      chat={
        <Chat
          question="Why did my build fail?"
          answer="Your build failed because STRIPE_KEY isn’t defined. To fix it, go to Settings, then Secrets, add the key and redeploy."
        />
      }
    >
      <Header title="Deploy #218">
        <Status tone="red">Failed</Status>
      </Header>
      <div className="grid gap-y-1 px-4 py-4 font-mono text-[13px] text-gray-11">
        <p>Installed dependencies</p>
        <p>Built in 8.2s</p>
        <p className="-mx-2 rounded bg-red-3 px-2 py-1 text-red-11">
          STRIPE_KEY is not defined
        </p>
      </div>
      <Actions>
        <Action primary>Set secret STRIPE_KEY</Action>
      </Actions>
    </Mock>
  );
}

// Metrics are sampled evenly over the last hour, and v124 went out at DEPLOYED_AT.
const LATENCY = [
  400, 440, 380, 420, 400, 460, 400, 420, 380, 440, 420, 580, 920, 1320, 1640, 1840,
];
const CONNECTIONS = [30, 32, 29, 31, 30, 33, 31, 30, 32, 30, 31, 48, 66, 83, 100, 100];
const ERROR_RATE = [0.1, 0.1, 0.2, 0.1, 0.1, 0.1, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.2, 0.3, 1.2, 4.1];
const DEPLOYED_AT = 10;

/**
 * A metric over the last hour, with a line where v124 was deployed. The labels
 * are HTML so they keep their size when the chart shrinks.
 */
function Chart({
  values,
  max,
  width = 400,
  height = 100,
  className,
}: {
  values: number[];
  max: number;
  width?: number;
  height?: number;
  className?: string;
}) {
  const x = (index: number) => (index / (values.length - 1)) * width;
  const y = (value: number) => height - (value / max) * height;

  return (
    <div className={className}>
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full overflow-visible"
          aria-hidden="true"
        >
          <line x2={width} y1={height} y2={height} className="stroke-gray-6" />
          <line
            x1={x(DEPLOYED_AT)}
            x2={x(DEPLOYED_AT)}
            y2={height}
            className="stroke-gray-8"
            strokeDasharray="3 3"
          />
          <polyline
            points={values.map((value, i) => `${x(i)},${y(value)}`).join(" ")}
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-blue-9"
          />
          <circle
            cx={width}
            cy={y(values[values.length - 1])}
            r="5"
            strokeWidth="2"
            className="fill-blue-9 stroke-white"
          />
        </svg>
        <p
          className="absolute top-0 pr-2 text-xs text-gray-11"
          style={{ right: `${100 - (x(DEPLOYED_AT) / width) * 100}%` }}
        >
          v124 deployed
        </p>
      </div>
      <div className="mt-1 flex justify-between text-xs text-gray-11">
        <span>1 hour ago</span>
        <span>Now</span>
      </div>
    </div>
  );
}

function LatencyChart({ className }: { className?: string }) {
  return <Chart values={LATENCY} max={2200} className={className} />;
}

export function LatencySpike() {
  return (
    <Mock
      label="Two versions of a latency spike. Chat: the user asks why latency is spiking and gets an explanation. Proactive: a chart spikes right after v124 was deployed, with buttons to roll back to v123 or open a PR that fixes the leaky connections."
      chat={
        <Chat
          question="Why is my latency spiking?"
          answer="Latency started climbing after v124 was deployed. That version opens database connections without closing them, so requests are waiting for a free one. You could roll back, or close each connection once its query finishes."
        />
      }
    >
      <Header title="API latency">
        <Status tone="red">Spiking</Status>
      </Header>
      <div className="px-4 py-4">
        <p className="text-2xl font-medium tabular-nums">1,840 ms</p>
        <p className="text-gray-11">Usually around 420 ms</p>
        <LatencyChart className="mt-3" />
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
    <Mock
      label="Two versions of a high bill. Chat: the user asks why the bill went up and is told about unused previews. Proactive: an email says this month's bill is $120, 200% over the $40 average, with a button to turn off the 20 unused previews behind it."
      chat={
        <Chat
          question="Why did my bill go up?"
          answer="Your bill is $80 higher than usual because 20 previews were left running. You can turn off the ones you don’t need from the Previews page."
        />
      }
    >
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
        <dt>20 unused previews</dt>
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
        "min-w-0 rounded-md px-2.5 py-2",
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
    <Mock
      label="Two versions of an application's page after creating a database. Chat: the user asks how to connect it and gets instructions. Proactive: the page shows the new database isn't connected yet, with a button to connect it."
      chat={
        <Chat
          question="How do I connect my new database to my app?"
          answer="Copy the connection string from your database’s page, add it to your app as DATABASE_URL, then redeploy."
        />
      }
    >
      <Header title="storefront">
        <Status tone="yellow">Not connected</Status>
      </Header>
      <div className="grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center px-4 py-6">
        <Resource name="storefront" detail="Application" />
        <div className="border-t border-dashed border-gray-8" />
        <Resource name="orders-db" detail="Just created" isNew />
      </div>
      <Actions>
        <Action primary>Connect database</Action>
      </Actions>
    </Mock>
  );
}

export function RiskyMigration() {
  return (
    <Mock
      label="Two versions of a risky migration. Chat: an empty chat, since the user doesn’t know there’s anything to ask. Proactive: a warning that the API still reads from the carts table being dropped, with buttons to open a PR that stops the reads or to deploy anyway."
      chat={<Chat />}
    >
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

function HomeHeader() {
  return (
    <Header title="Home">
      <span className="size-6 rounded-full bg-gray-5" />
    </Header>
  );
}

const RECENT = [
  { name: "storefront", kind: "Application", edited: "2h ago" },
  { name: "orders-db", kind: "Database", edited: "5h ago" },
  { name: "api", kind: "Application", edited: "Yesterday" },
  { name: "product-images", kind: "Bucket", edited: "Monday" },
  { name: "emails", kind: "Queue", edited: "Last week" },
];

/** `alert` names a resource to show as spiking. */
function RecentResources({ alert }: { alert?: string }) {
  return (
    <div className="px-4 py-4">
      <p className="text-gray-11">Recent</p>
      <ul className="mt-1 divide-y divide-black/10">
        {RECENT.map(({ name, kind, edited }) => (
          <li key={name} className="flex items-center justify-between gap-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <p className="text-gray-11">{kind}</p>
            </div>
            {name === alert ? (
              <Status tone="red">Spiking</Status>
            ) : (
              <p className="shrink-0 text-gray-11">{edited}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Homepage() {
  return (
    <PaperFigure label="A homepage before and after it becomes proactive. Before: a list of recently edited resources. After: a warning that the API's latency is spiking, with a chart and buttons to roll back to v123, open a PR that fixes the leaky connections, or create an incident.">
      <BeforeAfter
        before={
          <>
            <HomeHeader />
            <RecentResources />
          </>
        }
        after={
          <>
            <HomeHeader />
            {/* The warning fills the right half, so it's all in view while the
                split is in the middle. On phones it's the whole page. */}
            <div className="grid grow md:grid-cols-2">
              <div className="max-md:hidden">
                <RecentResources alert="api" />
              </div>
              <div className="px-6 py-4">
                <Status tone="red">Spiking</Status>
                <p className="mt-3 text-base font-medium">Your API is slowing down</p>
                <p className="mt-1 text-gray-11">
                  Requests take 1,840 ms, up from 420 ms, since v124 started leaking connections.
                </p>
                <LatencyChart className="mt-4" />
                <div className="mt-4 flex flex-wrap gap-2">
                  <Action primary>Roll back to v123</Action>
                  <Action>PR a fix to stop leaky connections</Action>
                  <Action>Create incident</Action>
                </div>
              </div>
            </div>
          </>
        }
      />
    </PaperFigure>
  );
}

function Metric({
  name,
  value,
  usual,
  values,
  max,
}: {
  name: string;
  value: string;
  usual: string;
  values: number[];
  max: number;
}) {
  return (
    <div className="min-w-0 px-4 py-4">
      <p className="text-gray-11">{name}</p>
      <p className="mt-1 text-xl font-medium tabular-nums">{value}</p>
      <p className="text-gray-11">Usually {usual}</p>
      <Chart values={values} max={max} width={220} height={72} className="mt-3" />
    </div>
  );
}

const LOGS = [
  { time: "14:02:11", message: "Deployed v124" },
  { time: "14:13:40", message: "orders-db: 80 of 100 connections open" },
  { time: "14:14:03", message: "GET /orders took 1,320 ms" },
  { time: "14:18:52", message: "orders-db: no connections left", isError: true },
  { time: "14:20:19", message: "GET /orders timed out", isError: true },
];

const DEPLOYS = [
  { version: "v124", change: "Look up orders in parallel", when: "20m ago", isSuspect: true },
  { version: "v123", change: "Add order search", when: "Yesterday" },
  { version: "v122", change: "Update dependencies", when: "Monday" },
];

/** The page behind the homepage's "Create incident" button. */
export function IncidentRoom() {
  return (
    <PaperFigure label="An incident page generated for the API's latency spike. It sums up the cause, charts latency, open database connections and error rate all climbing after v124 was deployed, and lists the related logs and the recent deploys, with v124 marked as the likely cause. Buttons roll back to v123 or open a PR that fixes the leaky connections.">
      <div
        inert
        className="mx-auto select-none overflow-hidden rounded-lg bg-white text-sm leading-normal shadow-md ring-1 ring-black/10 max-md:max-w-md"
      >
        <Header
          title={
            <>
              <span className="font-normal text-gray-11">Home / </span>Incident #12
            </>
          }
        >
          <Status tone="red">Ongoing for 20m</Status>
        </Header>
        <div className="px-4 py-5">
          <p className="text-base font-medium">Your API is running out of database connections</p>
          <p className="mt-1 max-w-[60ch] text-gray-11">
            v124 opens connections to orders-db without closing them. None have been free since
            14:18, so requests are slow or timing out.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Action primary>Roll back to v123</Action>
            <Action>PR a fix to stop leaky connections</Action>
          </div>
        </div>
        <div className="grid divide-black/10 border-y border-black/10 max-md:divide-y md:grid-cols-3 md:divide-x">
          <Metric name="Latency" value="1,840 ms" usual="420 ms" values={LATENCY} max={2200} />
          <Metric
            name="Open connections"
            value="100 of 100"
            usual="30"
            values={CONNECTIONS}
            max={120}
          />
          <Metric name="Error rate" value="4.1%" usual="0.1%" values={ERROR_RATE} max={5} />
        </div>
        <div className="grid divide-black/10 max-md:divide-y md:grid-cols-2 md:divide-x">
          <div className="min-w-0 px-4 py-4">
            <p className="text-gray-11">Logs</p>
            <ul className="mt-2 grid gap-y-1 font-mono text-[13px]">
              {LOGS.map(({ time, message, isError }) => (
                <li
                  key={time}
                  className={cn(
                    "-mx-2 flex gap-3 rounded px-2 py-1",
                    isError && "bg-red-3 text-red-11",
                  )}
                >
                  <span className={cn("shrink-0", !isError && "text-gray-11")}>{time}</span>
                  <span className="min-w-0">{message}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 px-4 py-4">
            <p className="text-gray-11">Recent deploys</p>
            <ul className="mt-1 divide-y divide-black/10">
              {DEPLOYS.map(({ version, change, when, isSuspect }) => (
                <li key={version} className="flex items-center justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {version} <span className="ml-1 font-normal text-gray-11">{when}</span>
                    </p>
                    <p className="text-gray-11">{change}</p>
                  </div>
                  {isSuspect && <Status tone="red">Likely cause</Status>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </PaperFigure>
  );
}
