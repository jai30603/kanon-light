import type { Metadata } from "next";
import Link from "next/link";
import {
  EyeOff,
  Flag,
  HeartHandshake,
  Link2Off,
  Scale,
  ShieldAlert,
  Sparkles,
  UserX,
  type LucideIcon,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Community guidelines — Kanon Light",
  description:
    "How we keep Kanon Light kind, honest and spoiler-safe for anime, manga, manhwa and novel fans.",
};

interface Rule {
  icon: LucideIcon;
  title: string;
  body: string[];
}

const RULES: Rule[] = [
  {
    icon: HeartHandshake,
    title: "Disagree with takes, not people",
    body: [
      "Argue about shows as hard as you like. Don't insult, threaten, stalk or pile on another member.",
      "No hate based on who someone is: race, ethnicity, nationality, religion, gender, sexuality, disability or age.",
    ],
  },
  {
    icon: EyeOff,
    title: "Mark spoilers",
    body: [
      "Tick “Contains spoilers” on reviews and comments that reveal plot. Episode threads are for that episode and earlier.",
      "Don't hide spoilers in titles, poll options, club names or tier list names.",
    ],
  },
  {
    icon: Scale,
    title: "Be honest",
    body: [
      "Verdicts and reviews are your own opinion of something you've watched or read.",
      "No vote rings, no alternate accounts, and no trading likes to farm aura, EXP or coins. Each of these is removed, and the account may be suspended.",
    ],
  },
  {
    icon: Link2Off,
    title: "Official sources only",
    body: [
      "Don't share links to pirated streams, scans or downloads. Point people to the legal sources in “Where to watch”.",
      "No spam, scams, referral links or repeated self-promotion.",
    ],
  },
  {
    icon: ShieldAlert,
    title: "Zero tolerance",
    body: [
      "Sexual content involving minors, including drawn or “fictional” characters presented as minors, is removed and the account is closed.",
      "Sharing someone's private information, impersonating a real person, or encouraging self-harm is removed straight away.",
    ],
  },
  {
    icon: UserX,
    title: "You control your space",
    body: [
      "You can block anyone. Blocked members can't message you, comment on your work or follow you.",
      "Private accounts are only seen by people you approve. Spoiler shield can hide spoiler reviews on title pages for you.",
    ],
  },
];

export default function GuidelinesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <header className="glass relative overflow-hidden rounded-[var(--radius-hero)] border p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="bg-gradient-brand pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full opacity-20 blur-3xl"
        />
        <span className="eyebrow">Community</span>
        <h1 className="font-heading text-text mt-1 text-3xl font-bold tracking-tight">
          Community guidelines
        </h1>
        <p className="text-text-secondary mt-3 text-sm leading-relaxed">
          Kanon Light is for people who care about stories. These rules keep it
          kind, honest and safe to scroll before you&apos;ve finished the
          season.
        </p>
      </header>

      <ol className="space-y-3">
        {RULES.map((rule, i) => {
          const Icon = rule.icon;
          return (
            <li
              key={rule.title}
              className="glass flex gap-4 rounded-[var(--radius-card)] border p-5"
            >
              <span className="bg-accent-soft text-accent-fg flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0 space-y-2">
                <h2 className="font-heading text-text font-bold">
                  <span className="text-muted mr-2 tabular-nums">{i + 1}.</span>
                  {rule.title}
                </h2>
                {rule.body.map((p) => (
                  <p
                    key={p}
                    className="text-text-secondary text-sm leading-relaxed"
                  >
                    {p}
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <section className="glass space-y-3 rounded-[var(--radius-card)] border p-5">
        <h2 className="font-heading text-text flex items-center gap-2 font-bold">
          <Flag aria-hidden="true" className="text-accent-fg h-4 w-4" />
          Reporting and what happens next
        </h2>
        <ul className="text-text-secondary list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
          <li>
            Use Report on any post, review, comment, collection or profile.
            Reports are private, and the person you report is never told who
            sent it.
          </li>
          <li>
            Moderators remove what breaks these rules. Repeated or serious
            breaks lead to a suspension. A suspended account can still log in,
            read, and delete its own content.
          </li>
          <li>
            Each suspension can be appealed once from the suspension page. A
            moderator reviews it, and every moderation action is recorded in an
            internal audit log.
          </li>
        </ul>
      </section>

      <section className="glass space-y-3 rounded-[var(--radius-card)] border p-5">
        <h2 className="font-heading text-text flex items-center gap-2 font-bold">
          <Sparkles aria-hidden="true" className="text-accent-fg h-4 w-4" />
          Fair play for EXP, aura and coins
        </h2>
        <p className="text-text-secondary text-sm leading-relaxed">
          EXP, aura and coins only change how your profile looks. They never
          boost your posts, your ratings or your place in any list, and coins
          can&apos;t be bought. Farming them breaks rule 3.
        </p>
      </section>

      <p className="text-muted text-center text-xs">
        See also our{" "}
        <Link href="/terms" className="text-accent-fg underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-accent-fg underline">
          Privacy
        </Link>
        .
      </p>
    </div>
  );
}
