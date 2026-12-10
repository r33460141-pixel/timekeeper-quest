import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Crunch Time — a time management game" },
      { name: "description", content: "Juggle incoming tasks before their deadlines run out." },
      { property: "og:title", content: "Crunch Time" },
      { property: "og:description", content: "Juggle incoming tasks before their deadlines run out." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Task = { id: number; name: string; work: number; done: number; patience: number; left: number; points: number };

const NAMES = ["Reply to emails", "Fix the printer", "Water plants", "Team standup", "Write report", "Call client", "Pay invoices", "Update slides", "Book flights", "Review code", "Order lunch", "File taxes"];
const MAX_SLOTS = 6;
const TICK = 100;

function Index() {
  const [state, setState] = useState<"idle" | "playing" | "over">("idle");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [best, setBest] = useState(0);
  const nextId = useRef(1);
  const spawnIn = useRef(0);
  const activeRef = useRef<number | null>(null);
  activeRef.current = active;

  useEffect(() => {
    const b = Number(localStorage.getItem("crunch-best") ?? 0);
    setBest(b);
  }, []);

  const start = () => {
    setTasks([]); setActive(null); setScore(0); setLives(3); setElapsed(0);
    spawnIn.current = 0; setState("playing");
  };

  useEffect(() => {
    if (state !== "playing") return;
    const iv = setInterval(() => {
      const dt = TICK / 1000;
      setElapsed((e) => e + dt);
      setTasks((prev) => {
        let lost = 0; let gained = 0;
        const next: Task[] = [];
        for (const t of prev) {
          const isActive = t.id === activeRef.current;
          const nt = { ...t, left: t.left - dt, done: isActive ? t.done + dt : t.done };
          if (nt.done >= nt.work) { gained += nt.points; if (isActive) setActive(null); continue; }
          if (nt.left <= 0) { lost++; if (isActive) setActive(null); continue; }
          next.push(nt);
        }
        spawnIn.current -= dt;
        if (spawnIn.current <= 0 && next.length < MAX_SLOTS) {
          const work = 1 + Math.round(Math.random() * 3);
          const patience = work + 4 + Math.random() * 6;
          next.push({ id: nextId.current++, name: NAMES[Math.floor(Math.random() * NAMES.length)] ?? "Task", work, done: 0, patience, left: patience, points: work * 10 });
          spawnIn.current = Math.max(1.2, 3.5 - Math.random() * 1.5);
        }
        if (gained) setScore((s) => s + gained);
        if (lost) setLives((l) => l - lost);
        return next;
      });
    }, TICK);
    return () => clearInterval(iv);
  }, [state]);

  useEffect(() => {
    if (state === "playing" && lives <= 0) {
      setState("over");
      if (score > best) { setBest(score); localStorage.setItem("crunch-best", String(score)); }
    }
  }, [lives, state, score, best]);

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-2 border-foreground pb-4">
          <div>
            <h1 className="font-display text-5xl font-black tracking-tight">Crunch Time</h1>
            <p className="text-muted-foreground">Click a task to focus on it. Finish it before its deadline runs out.</p>
          </div>
          <div className="flex gap-6 font-mono text-sm">
            <Stat label="Score" value={score} />
            <Stat label="Lives" value={"♥".repeat(Math.max(0, lives)) || "–"} />
            <Stat label="Time" value={`${Math.floor(elapsed)}s`} />
            <Stat label="Best" value={best} />
          </div>
        </header>

        {state !== "playing" ? (
          <div className="rounded-xl border-2 border-foreground bg-card p-10 text-center shadow-[6px_6px_0_var(--foreground)]">
            <h2 className="font-display text-3xl font-bold">{state === "over" ? `Day over — ${score} points` : "Ready for your shift?"}</h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">
              You can only work on one task at a time. Bigger tasks score more. Miss three deadlines and you're done.
            </p>
            <button onClick={start} className="mt-6 rounded-lg border-2 border-foreground bg-primary px-6 py-3 font-bold text-primary-foreground shadow-[4px_4px_0_var(--foreground)] transition-transform active:translate-x-1 active:translate-y-1 active:shadow-none">
              {state === "over" ? "Play again" : "Start"}
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {tasks.length === 0 && <p className="text-muted-foreground">Waiting for tasks…</p>}
            {tasks.map((t) => {
              const urgency = t.left / t.patience;
              const isActive = t.id === active;
              return (
                <button key={t.id} onClick={() => setActive(isActive ? null : t.id)}
                  className={`rounded-xl border-2 border-foreground p-4 text-left transition-transform ${isActive ? "bg-accent -translate-y-1 shadow-[6px_6px_0_var(--foreground)]" : "bg-card shadow-[3px_3px_0_var(--foreground)] hover:-translate-y-0.5"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{t.name}</span>
                    <span className="font-mono text-xs">+{t.points}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{isActive ? "Working…" : "Click to focus"}</p>
                  <Bar label="Progress" value={t.done / t.work} className="bg-primary" />
                  <Bar label={`Deadline ${t.left.toFixed(1)}s`} value={urgency} className={urgency < 0.3 ? "bg-destructive" : "bg-warn"} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div><div className="text-xs uppercase text-muted-foreground">{label}</div><div className="text-lg font-bold">{value}</div></div>;
}

function Bar({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className="mt-3">
      <div className="mb-1 font-mono text-[11px] text-muted-foreground">{label}</div>
      <div className="h-2.5 overflow-hidden rounded-full border border-foreground bg-muted">
        <div className={`h-full ${className}`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
      </div>
    </div>
  );
}
