import EngineStatus from "./engine-status";

export default function Home() {
  return (
    <main className="min-h-screen bg-stone-50 px-6 py-24 text-stone-950">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">PRESNAP</h1>
        <p className="mt-5 text-lg text-stone-700">
          NFL receiving research and weekly player logs.
        </p>
        <EngineStatus />
      </div>
    </main>
  );
}
