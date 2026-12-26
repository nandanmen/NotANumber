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
  LightbulbIcon,
  LinkIcon,
  ListBulletsIcon,
  PowerIcon,
  RocketLaunchIcon,
  SirenIcon,
  StackIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { BeforeAfter } from "./before-after";
import { Fastener } from "./fastener";
import { Button, Chart, ErrorBadge, LayerCard, Legend, StatusBadge } from "./kumo";

/*
  A pair of small mock UIs for each scenario in the post. On the left, the chat
  version: the user has to work out what to ask. On the right, the proactive
  one: what the app knows, then a short list of what it guesses, likeliest
  first, each with the action that would follow. They're
  pictures of interfaces, so everything inside is inert and described by its
  label. They're drawn in the style of Kumo, Cloudflare's design system.
*/

/**
 * A separate white sheet lying on the note's paper, a little wider than
 * it, so it hangs over both edges. On phones, where the paper fills the screen,
 * so does this. --bleed is how far it reaches past the text: the paper's margins
 * (see NoteMain and Paper), plus 8px of overhang. From lg up, where those vary, it's
 * measured from the paper: 100cqw plus its 4rem of padding. Inside a list, it's also
 * pulled over the indent, and its margins make up for the tighter gap between items, so
 * every figure has the same space above and below.
 */
function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure
      aria-label={label}
      className="relative my-4 bg-white px-5 py-10 shadow-sm sm:px-7 lg:px-12 lg:py-12 [--bleed:1.25rem] sm:[--bleed:4.5rem] lg:[--bleed:calc((100cqw+4rem-60ch)/2+0.5rem)] [--indent:0rem] [li>&]:[--indent:1.5rem] mr-[calc(-1*var(--bleed))] ml-[calc(-1*var(--bleed)-var(--indent))] [li>&]:mt-10 [li>&]:mb-8 [li:last-child>&]:mb-4"
    >
      {children}
      <Fastener seed={label} />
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
    <Figure label={label}>
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 border-l border-border max-md:hidden"
      />
      <div
        inert
        className="grid select-none gap-8 text-sm leading-normal text-kumo-default max-md:mx-auto max-md:max-w-md md:grid-cols-2 lg:gap-x-16"
      >
        <Column title="Chat">{chat}</Column>
        <Column title="Proactive">{children}</Column>
      </div>
    </Figure>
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
        <SendButton />
      </div>
    </LayerCard>
  );
}

/** Dimmed, since there's nothing to send yet. */
function SendButton() {
  return (
    <span className="grid size-6.5 place-items-center rounded-md bg-kumo-fill text-kumo-subtle">
      <ArrowUpIcon weight="bold" className="size-3.5" />
    </span>
  );
}

const ODDS = { 3: "Likely", 2: "Possible", 1: "Less likely" };

type Guess = {
  odds: keyof typeof ODDS;
  title: string;
  /** What the app saw that makes it think so. */
  why: string;
  /** What to do if the guess is right, as buttons. */
  actions: ReactNode;
};

/**
 * What the app thinks is going on, likeliest first. Goes at the bottom of a
 * card, reaching its edges. When `wide`, the buttons sit beside each guess where there's room.
 */
function Guesses({ guesses, wide }: { guesses: Guess[]; wide?: boolean }) {
  return (
    <ul className="divide-y divide-kumo-hairline">
      {guesses.map(({ odds, title, why, actions }) => (
        <li
          key={title}
          className={cn(
            "grid gap-y-2.5 px-4 py-3",
            wide && "lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-6",
          )}
        >
          <div className="min-w-0">
            <div className={cn("flex items-start justify-between gap-3", wide && "lg:justify-start")}>
              <p className="min-w-0 font-medium">{title}</p>
              <p className="mt-0.5 flex shrink-0 items-center gap-1.5 text-xs text-kumo-subtle">
                {ODDS[odds]}
                <span className="flex gap-0.5">
                  {[1, 2, 3].map((bar) => (
                    <span
                      key={bar}
                      className={cn(
                        "h-2.5 w-1 rounded-full",
                        bar <= odds ? "bg-kumo-brand" : "bg-kumo-fill",
                      )}
                    />
                  ))}
                </span>
              </p>
            </div>
            <p className="mt-0.5 text-[13px] text-kumo-subtle">{why}</p>
          </div>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </li>
      ))}
    </ul>
  );
}

/** What's above the guesses in a card: what the app saw, and what it's asking. */
function Question({ children, title }: { children?: ReactNode; title: string }) {
  return (
    <div className="px-4 pt-4 pb-1">
      {children}
      <p className="text-base leading-snug font-semibold">{title}</p>
    </div>
  );
}

export function FailedDeploy() {
  return (
    <Mock
      label="Two versions of a failed deploy. Chat: the user asks why the build failed and is told how to add the missing secret. Proactive: the app guesses why it failed. Likely, STRIPE_KEY was never set, with a button to set it. Possibly, it has a different name, with a button to use STRIPE_SECRET_KEY."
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
        className="p-0"
      >
        <Question title="Why did this build fail?">
          <div className="mb-4 grid gap-y-1 font-mono text-[13px] text-kumo-subtle">
            <p>Installed dependencies</p>
            <p className="text-kumo-danger">STRIPE_KEY is not defined</p>
          </div>
        </Question>
        <Guesses
          guesses={[
            {
              odds: 3,
              title: "STRIPE_KEY was never set",
              why: "Your last commit is the first to use it.",
              actions: (
                <Button primary icon={KeyIcon}>
                  Set secret STRIPE_KEY
                </Button>
              ),
            },
            {
              odds: 2,
              title: "It has a different name",
              why: "You have a secret called STRIPE_SECRET_KEY.",
              actions: <Button>Use STRIPE_SECRET_KEY</Button>,
            },
          ]}
        />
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

const LEAK: Guess = {
  odds: 3,
  title: "v124 is leaking connections",
  why: "Open connections climbed right after it deployed.",
  actions: (
    <>
      <RollBack />
      <FixLeak />
    </>
  ),
};

const SMALL_DATABASE: Guess = {
  odds: 2,
  title: "orders-db is too small",
  why: "It allows 100 connections, and all are in use.",
  actions: <Button>Raise the limit to 200</Button>,
};

const MORE_TRAFFIC: Guess = {
  odds: 1,
  title: "You’re getting more traffic",
  why: "Requests are up 6% on yesterday.",
  actions: <Button>See traffic</Button>,
};

export function LatencySpike() {
  return (
    <Mock
      label="Two versions of a latency spike. Chat: the user asks why latency is spiking and gets an explanation. Proactive: a chart spikes right after v124 was deployed, above three guesses. Likely, v124 is leaking connections, with buttons to roll back to v123 or open a PR with a fix. Possibly, the database is too small. Less likely, there’s more traffic."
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
        className="p-0"
      >
        <Question title="What’s slowing down your API?">
          <Legend name="Latency" value="1,840" unit="ms, usually around 420" />
          <LatencyChart className="my-4" />
        </Question>
        <Guesses guesses={[LEAK, SMALL_DATABASE, MORE_TRAFFIC]} />
      </LayerCard>
    </Mock>
  );
}

export function HighBill() {
  return (
    <Mock
      label="Two versions of a high bill. Chat: the user asks why the bill went up and is told about unused previews. Proactive: an email says this month’s bill is $120, 200% over the $40 average, and guesses why. Likely, 20 previews were left running, with a button to turn them off. Possibly, storefront is busier."
      chat={
        <Chat
          question="Why did my bill go up?"
          answer="Your bill is $80 higher than usual because 20 previews were left running. You can turn off the ones you don’t need from the Previews page."
        />
      }
    >
      <LayerCard title="Billing" icon={EnvelopeSimpleIcon} className="p-0">
        <Question title="What pushed your bill up?">
          <dl className="mb-4 grid grid-cols-[1fr_auto] gap-y-1.5 tabular-nums">
            <dt className="text-kumo-subtle">Your usual month</dt>
            <dd className="text-right">$40</dd>
            <dt className="text-kumo-subtle">This month</dt>
            <dd className="text-right font-medium text-kumo-danger">$120</dd>
          </dl>
        </Question>
        <Guesses
          guesses={[
            {
              odds: 3,
              title: "Previews were left running",
              why: "20 of them had no visits this month.",
              actions: (
                <Button primary icon={PowerIcon}>
                  Turn off 20 unused previews
                </Button>
              ),
            },
            {
              odds: 2,
              title: "storefront is busier",
              why: "It had 12% more visits than last month.",
              actions: <Button>See traffic</Button>,
            },
          ]}
        />
      </LayerCard>
    </Mock>
  );
}

export function NewDatabase() {
  return (
    <Mock
      label="Two versions of an application’s page after creating a database. Chat: the user asks how to connect it and gets instructions. Proactive: the page guesses what the new database is for. Likely, this application, with a button to connect it. Possibly, the API, with a button to connect it there instead."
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
        aside={<StatusBadge tone="warning">New database</StatusBadge>}
        className="p-0"
      >
        <Question title="What’s orders-db for?" />
        <Guesses
          guesses={[
            {
              odds: 3,
              title: "This application",
              why: "It expects a DATABASE_URL, which isn’t set.",
              actions: (
                <Button primary icon={LinkIcon}>
                  Connect database
                </Button>
              ),
            },
            {
              odds: 2,
              title: "api",
              why: "It handles orders too.",
              actions: <Button icon={LinkIcon}>Connect to api</Button>,
            },
          ]}
        />
      </LayerCard>
    </Mock>
  );
}

export function RiskyMigration() {
  return (
    <Mock
      label="Two versions of a risky migration. Chat: an empty chat, since the user doesn’t know there’s anything to ask. Proactive: the app asks if anything still needs the carts table being dropped. Likely, the API does, with a button to open a PR that stops the reads. Less likely, nothing does, with a button to deploy anyway."
      chat={<Chat />}
    >
      <LayerCard
        title="Migration"
        icon={DatabaseIcon}
        aside={<StatusBadge tone="warning">Needs a look</StatusBadge>}
        className="p-0"
      >
        <Question title="Does anything still need carts?">
          <p className="mb-4 rounded-md bg-kumo-base px-3 py-2 font-mono text-[13px] ring ring-kumo-line">
            DROP TABLE carts;
          </p>
        </Question>
        <Guesses
          guesses={[
            {
              odds: 3,
              title: "The API does",
              why: "It read the table 1,204 times in the last hour.",
              actions: (
                <Button primary icon={GitPullRequestIcon}>
                  Make a PR to the API to stop reading from the table
                </Button>
              ),
            },
            {
              odds: 1,
              title: "Nothing does",
              why: "Those reads could be from code you’re about to remove.",
              actions: <Button>Deploy anyway</Button>,
            },
          ]}
        />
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

/** A whole page of the app. */
function Screen({ children }: { children: ReactNode }) {
  return (
    <div
      inert
      className="mx-auto select-none overflow-hidden rounded-lg bg-kumo-canvas text-sm leading-normal text-kumo-default shadow-xs ring ring-kumo-line max-md:max-w-md"
    >
      {children}
    </div>
  );
}

/** The usual "chat with the app" page: an empty box, and nothing about what to put in it. */
export function ChatWithTheApp() {
  return (
    <Figure label="An app's homepage that's only a chat: the question “What can I help with?” above an empty box that says “Ask anything”.">
      <Screen>
        <PageHeader>
          <Avatar />
        </PageHeader>
        <div className="grid justify-items-center gap-6 px-4 py-20 md:py-28">
          <p className="text-2xl font-semibold">What can I help with?</p>
          <div className="flex h-26 w-full max-w-lg flex-col justify-between rounded-xl bg-kumo-base p-3 shadow-xs ring ring-kumo-line">
            <span className="px-1 text-base text-kumo-placeholder">Ask anything</span>
            <span className="self-end">
              <SendButton />
            </span>
          </div>
        </div>
      </Screen>
    </Figure>
  );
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
    <Figure label="A homepage before and after it becomes proactive. Before: a list of recently edited resources. After: a warning that the API's latency is spiking, with a chart and two guesses. Likely, v124 is leaking connections, with buttons to roll back or open a PR with a fix. Possibly, the database is too small. A last button creates an incident.">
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
                  className="p-0"
                >
                  <Question title="What’s slowing down your API?">
                    <Legend name="Latency" value="1,840" unit="ms, usually around 420" />
                    <LatencyChart className="my-4" />
                  </Question>
                  <Guesses guesses={[LEAK, SMALL_DATABASE]} />
                  <div className="mt-auto border-t border-kumo-hairline px-4 py-3">
                    <Button icon={SirenIcon}>Create incident</Button>
                  </div>
                </LayerCard>
              </div>
            </div>
          </>
        }
      />
    </Figure>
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
    <Figure label="An incident page generated for the API's latency spike. It lists three possible causes, likeliest first, each with its own fix: v124 is leaking connections, the database is too small, or there's more traffic. Below, charts show latency, open database connections and error rate all climbing after v124 was deployed, beside the related logs and the recent deploys, with v124 marked as the likely cause.">
      <Screen>
        <PageHeader page="Incident #12">
          <StatusBadge tone="error">Ongoing for 20m</StatusBadge>
        </PageHeader>
        <div className="grid gap-4 p-4">
          <div className="py-2">
            <p className="text-xl font-semibold">Your API is slowing down</p>
            <p className="mt-1 max-w-[60ch] text-kumo-subtle">
              Requests take 1,840 ms, up from 420 ms, and some have been timing out since 14:20.
            </p>
          </div>
          <LayerCard title="What might be causing it" icon={LightbulbIcon} className="p-0">
            <Guesses wide guesses={[LEAK, SMALL_DATABASE, MORE_TRAFFIC]} />
          </LayerCard>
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
      </Screen>
    </Figure>
  );
}
