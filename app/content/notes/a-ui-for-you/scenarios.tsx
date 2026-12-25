import {
  AppWindowIcon,
  ArrowCounterClockwiseIcon,
  ArrowUpIcon,
  CaretRightIcon,
  ChartLineIcon,
  ChatCircleIcon,
  ClockCounterClockwiseIcon,
  CodeIcon,
  DatabaseIcon,
  EnvelopeSimpleIcon,
  FolderIcon,
  GitPullRequestIcon,
  HouseIcon,
  KeyIcon,
  LinkIcon,
  ListBulletsIcon,
  PowerIcon,
  RocketLaunchIcon,
  SirenIcon,
  StackIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { Paper } from "~/routes/n/paper";
import { BeforeAfter } from "./before-after";
import { Banner, Button, Chart, ErrorBadge, LayerCard, Legend, StatusBadge } from "./kumo";

/*
  A pair of small mock UIs for each scenario in the post. On the left, the chat
  version: the user has to work out what to ask. On the right, the proactive
  one: what the app knows, and the likely next actions as buttons. They're
  pictures of interfaces, so everything inside is inert and described by its
  label. They're drawn in the style of Kumo, Cloudflare's design system.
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
        className="grid select-none gap-8 text-sm leading-normal text-kumo-default max-md:mx-auto max-md:max-w-md md:grid-cols-2 xl:gap-x-16"
      >
        <Column title="Chat">{chat}</Column>
        <Column title="Proactive">{children}</Column>
      </div>
    </PaperFigure>
  );
}

/** The cards in a figure share a height, so their buttons line up. */
function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <p className="mb-2 font-medium text-gray-11">{title}</p>
      {children}
    </div>
  );
}

/** A chat window. Without a question, it's still waiting for one. */
function Chat({ question, answer }: { question?: string; answer?: string }) {
  return (
    <LayerCard title="Assistant" icon={ChatCircleIcon}>
      <div className="flex grow flex-col gap-y-3 pb-4">
        {question ? (
          <>
            <p className="ml-8 w-fit self-end rounded-lg bg-kumo-tint px-3 py-2">{question}</p>
            <p className="mr-4">{answer}</p>
          </>
        ) : (
          <p className="m-auto py-8 text-base font-semibold">What can I help with?</p>
        )}
      </div>
      <div className="flex h-10 items-center justify-between rounded-lg bg-kumo-base pr-1.5 pl-3 ring ring-kumo-line">
        <span className="text-kumo-placeholder">Ask anything</span>
        <span className="grid size-6.5 place-items-center rounded-md bg-kumo-fill text-kumo-subtle">
          <ArrowUpIcon weight="bold" className="size-3.5" />
        </span>
      </div>
    </LayerCard>
  );
}

/** The suggested actions, always at the bottom of the card. */
function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-wrap gap-2 pt-4">{children}</div>;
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
      <LayerCard
        title="Deploy #218"
        icon={RocketLaunchIcon}
        aside={<StatusBadge tone="error">Failed</StatusBadge>}
      >
        <div className="mb-3 grid gap-y-1 font-mono text-[13px] text-kumo-subtle">
          <p>Installed dependencies</p>
          <p>Built in 8.2s</p>
        </div>
        <Banner tone="error" title="STRIPE_KEY is not defined" />
        <Actions>
          <Button primary icon={KeyIcon}>
            Set secret STRIPE_KEY
          </Button>
        </Actions>
      </LayerCard>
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

const DEPLOY_MARKER = { index: DEPLOYED_AT, label: "v124 deployed" };

function LatencyChart({ className }: { className?: string }) {
  return <Chart values={LATENCY} max={2200} marker={DEPLOY_MARKER} className={className} />;
}

function RollBack() {
  return (
    <Button primary icon={ArrowCounterClockwiseIcon}>
      Roll back to v123
    </Button>
  );
}

function FixLeak() {
  return <Button icon={GitPullRequestIcon}>PR a fix to stop leaky connections</Button>;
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
      <LayerCard
        title="API latency"
        icon={ChartLineIcon}
        aside={<StatusBadge tone="error">Spiking</StatusBadge>}
      >
        <Legend name="Latency" value="1,840" unit="ms, usually around 420" />
        <LatencyChart className="mt-4" />
        <p className="mt-4">v124 opens database connections without closing them.</p>
        <Actions>
          <RollBack />
          <FixLeak />
        </Actions>
      </LayerCard>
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
      <LayerCard title="Billing" icon={EnvelopeSimpleIcon}>
        <p className="text-base font-semibold">Your bill is 200% over your average</p>
        <dl className="mt-3 grid grid-cols-[1fr_auto] tabular-nums *:border-b *:border-kumo-hairline *:py-2.5 *:nth-last-[-n+2]:border-b-0">
          <dt className="text-kumo-subtle">Your usual month</dt>
          <dd className="text-right">$40</dd>
          <dt className="text-kumo-subtle">20 unused previews</dt>
          <dd className="text-right text-kumo-danger">+$80</dd>
          <dt className="font-medium">This month</dt>
          <dd className="text-right font-medium">$120</dd>
        </dl>
        <Actions>
          <Button primary icon={PowerIcon}>
            Turn off 20 unused previews
          </Button>
        </Actions>
      </LayerCard>
    </Mock>
  );
}

/** A node in the style of Kumo's flow diagrams. */
function Resource({ name, detail, isNew }: { name: string; detail: string; isNew?: boolean }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-md bg-kumo-base px-3 py-2",
        isNew ? "border border-dashed border-kumo-brand" : "shadow-sm ring ring-kumo-line",
      )}
    >
      <p className="truncate font-medium">{name}</p>
      <p className="truncate text-[13px] text-kumo-subtle">{detail}</p>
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
      <LayerCard
        title="storefront"
        icon={AppWindowIcon}
        aside={<StatusBadge tone="warning">Not connected</StatusBadge>}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center py-4">
          <Resource name="storefront" detail="Application" />
          <div className="border-t-2 border-dashed border-kumo-fill" />
          <Resource name="orders-db" detail="Just created" isNew />
        </div>
        <Actions>
          <Button primary icon={LinkIcon}>
            Connect database
          </Button>
        </Actions>
      </LayerCard>
    </Mock>
  );
}

export function RiskyMigration() {
  return (
    <Mock
      label="Two versions of a risky migration. Chat: an empty chat, since the user doesn’t know there’s anything to ask. Proactive: a warning that the API still reads from the carts table being dropped, with buttons to open a PR that stops the reads or to deploy anyway."
      chat={<Chat />}
    >
      <LayerCard
        title="Deploy migration"
        icon={DatabaseIcon}
        aside={<StatusBadge tone="warning">Still in use</StatusBadge>}
      >
        <p className="mb-3 rounded-md bg-kumo-base px-3 py-2 font-mono text-[13px] ring ring-kumo-line">
          DROP TABLE carts;
        </p>
        <Banner tone="warning" title="The API still reads from carts">
          It did 1,204 times in the last hour. Those requests will fail once the table is gone.
        </Banner>
        <Actions>
          <Button primary icon={GitPullRequestIcon}>
            Make a PR to the API to stop reading from the table
          </Button>
          <Button>Deploy anyway</Button>
        </Actions>
      </LayerCard>
    </Mock>
  );
}

/** The bar along the top of a page, with where it is in the app. */
function PageHeader({ page, children }: { page?: string; children?: ReactNode }) {
  return (
    <div className="flex h-12 items-center justify-between gap-4 border-b border-kumo-line bg-kumo-base px-4">
      <p className="flex min-w-0 items-center gap-1 whitespace-nowrap">
        <span
          className={cn("flex items-center gap-1.5", page ? "text-kumo-subtle" : "font-medium")}
        >
          <HouseIcon className="size-4" />
          Home
        </span>
        {page && (
          <>
            <CaretRightIcon className="mx-1 size-3 text-kumo-placeholder" />
            <span className="truncate font-medium">{page}</span>
          </>
        )}
      </p>
      {children}
    </div>
  );
}

function Avatar() {
  return <span className="size-6 rounded-full bg-kumo-fill" />;
}

/** A list inside a card, whose sheet has no padding of its own. */
const LIST = "divide-y divide-kumo-hairline";
const ROW = "flex items-center gap-3 px-4 py-2.5";

const RECENT = [
  { name: "storefront", kind: "Application", icon: AppWindowIcon, edited: "2h ago" },
  { name: "orders-db", kind: "Database", icon: DatabaseIcon, edited: "5h ago" },
  { name: "api", kind: "Application", icon: CodeIcon, edited: "Yesterday" },
  { name: "product-images", kind: "Bucket", icon: FolderIcon, edited: "Monday" },
  { name: "emails", kind: "Queue", icon: StackIcon, edited: "Last week" },
];

/** `alert` names a resource to show as spiking. */
function RecentResources({ alert }: { alert?: string }) {
  return (
    <LayerCard title="Recent" icon={ClockCounterClockwiseIcon} className="p-0">
      <ul className={LIST}>
        {RECENT.map(({ name, kind, icon: KindIcon, edited }) => (
          <li key={name} className={ROW}>
            <KindIcon className="size-4 shrink-0 text-kumo-subtle" />
            <div className="min-w-0 grow">
              <p className="truncate font-medium">{name}</p>
              <p className="text-[13px] text-kumo-subtle">{kind}</p>
            </div>
            {name === alert ? (
              <StatusBadge tone="error">Spiking</StatusBadge>
            ) : (
              <p className="shrink-0 text-[13px] text-kumo-subtle">{edited}</p>
            )}
          </li>
        ))}
      </ul>
    </LayerCard>
  );
}

export function Homepage() {
  return (
    <PaperFigure label="A homepage before and after it becomes proactive. Before: a list of recently edited resources. After: a warning that the API's latency is spiking, with a chart and buttons to roll back to v123, open a PR that fixes the leaky connections, or create an incident.">
      <BeforeAfter
        before={
          <>
            <PageHeader>
              <Avatar />
            </PageHeader>
            <div className="flex grow p-4">
              <RecentResources />
            </div>
          </>
        }
        after={
          <>
            <PageHeader>
              <Avatar />
            </PageHeader>
            {/* The warning fills the right half, so it's all in view while the
                split is in the middle. On phones it's the whole page. */}
            <div className="grid grow gap-8 p-4 md:grid-cols-2">
              <div className="flex min-w-0 max-md:hidden">
                <RecentResources alert="api" />
              </div>
              <div className="flex min-w-0">
                <LayerCard
                  title="api"
                  icon={CodeIcon}
                  aside={<StatusBadge tone="error">Spiking</StatusBadge>}
                >
                  <p className="text-base font-semibold">Your API is slowing down</p>
                  <p className="mt-1 text-kumo-subtle">
                    Requests take 1,840 ms, up from 420 ms, since v124 started leaking connections.
                  </p>
                  <LatencyChart className="mt-4" />
                  <Actions>
                    <RollBack />
                    <FixLeak />
                    <Button icon={SirenIcon}>Create incident</Button>
                  </Actions>
                </LayerCard>
              </div>
            </div>
          </>
        }
      />
    </PaperFigure>
  );
}

const METRICS = [
  { name: "Latency", value: "1,840", unit: "ms, usually 420", values: LATENCY, max: 2200 },
  {
    name: "Open connections",
    value: "100",
    unit: "of 100, usually 30",
    values: CONNECTIONS,
    max: 120,
  },
  { name: "Error rate", value: "4.1%", unit: "usually 0.1%", values: ERROR_RATE, max: 5 },
];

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
        className="mx-auto select-none overflow-hidden rounded-lg bg-kumo-canvas text-sm leading-normal text-kumo-default shadow-xs ring ring-kumo-line max-md:max-w-md"
      >
        <PageHeader page="Incident #12">
          <StatusBadge tone="error">Ongoing for 20m</StatusBadge>
        </PageHeader>
        <div className="grid gap-4 p-4">
          <div className="py-2">
            <p className="text-xl font-semibold">Your API is running out of database connections</p>
            <p className="mt-1 max-w-[60ch] text-kumo-subtle">
              v124 opens connections to orders-db without closing them. None have been free since
              14:18, so requests are slow or timing out.
            </p>
            <Actions>
              <RollBack />
              <FixLeak />
            </Actions>
          </div>
          <LayerCard title="Metrics" icon={ChartLineIcon} className="p-0">
            <div className="grid divide-kumo-hairline max-md:divide-y md:grid-cols-3 md:divide-x">
              {METRICS.map(({ name, value, unit, values, max }) => (
                <div key={name} className="min-w-0 p-4">
                  <Legend name={name} value={value} unit={unit} />
                  <Chart
                    values={values}
                    max={max}
                    marker={DEPLOY_MARKER}
                    width={220}
                    height={80}
                    className="mt-4"
                  />
                </div>
              ))}
            </div>
          </LayerCard>
          <div className="grid gap-4 md:grid-cols-2">
            <LayerCard title="Logs" icon={ListBulletsIcon} className="p-0">
              <ul className={cn(LIST, "font-mono text-[13px]")}>
                {LOGS.map(({ time, message, isError }) => (
                  <li
                    key={time}
                    className={cn(
                      "flex gap-3 px-4 py-2",
                      isError && "bg-kumo-danger-tint text-kumo-danger",
                    )}
                  >
                    <span className={cn("shrink-0", !isError && "text-kumo-subtle")}>{time}</span>
                    <span className="min-w-0">{message}</span>
                  </li>
                ))}
              </ul>
            </LayerCard>
            <LayerCard title="Recent deploys" icon={RocketLaunchIcon} className="p-0">
              <ul className={LIST}>
                {DEPLOYS.map(({ version, change, when, isSuspect }) => (
                  <li key={version} className={ROW}>
                    <div className="min-w-0 grow">
                      <p className="font-medium">
                        {version}{" "}
                        <span className="ml-1 font-normal text-kumo-subtle">{when}</span>
                      </p>
                      <p className="text-[13px] text-kumo-subtle">{change}</p>
                    </div>
                    {isSuspect && <ErrorBadge>Likely cause</ErrorBadge>}
                  </li>
                ))}
              </ul>
            </LayerCard>
          </div>
        </div>
      </div>
    </PaperFigure>
  );
}
