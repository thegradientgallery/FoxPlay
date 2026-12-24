import React, { useState } from "react";
import CreateRoom from "./CreateRoom";
import JoinRoom from "./joinRoom";

const App = () => {
  const [current, setCurrent] = useState("create");

  const tabClass = (tab) =>
    `inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 sm:px-4 sm:text-sm ${
      current === tab
        ? "bg-blue-500 text-white shadow-lg shadow-blue-950/50"
        : "text-slate-400 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <div className="relative isolate min-h-dvh overflow-x-hidden bg-slate-950 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-48 -top-48 h-[32rem] w-[32rem] rounded-full bg-blue-600/15 blur-[120px]" />
        <div className="absolute -right-48 top-1/3 h-[34rem] w-[34rem] rounded-full bg-indigo-600/10 blur-[140px]" />
        <div className="absolute bottom-[-18rem] left-1/3 h-[30rem] w-[30rem] rounded-full bg-sky-500/10 blur-[130px]" />
      </div>

      <header className="sticky top-0 z-20 border-b border-white/[0.07] bg-slate-950/75 backdrop-blur-2xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <a href="/" className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 shadow-lg shadow-blue-950/60">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5 text-white"
              >
                <path
                  d="M7 8.5h10M7 12h6m-6 3.5h10M5.5 3.75h13A2.75 2.75 0 0 1 21.25 6.5v11a2.75 2.75 0 0 1-2.75 2.75h-13A2.75 2.75 0 0 1 2.75 17.5v-11A2.75 2.75 0 0 1 5.5 3.75Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-bold tracking-tight text-white sm:text-lg">
                FoxPlay
              </span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 sm:block">
                Private file sharing
              </span>
            </span>
          </a>

          <nav
            aria-label="Room actions"
            className="flex items-center gap-1 rounded-2xl border border-white/[0.08] bg-slate-900/80 p-1 shadow-inner shadow-black/20"
          >
            <button
              type="button"
              aria-pressed={current === "create"}
              onClick={() => setCurrent("create")}
              className={tabClass("create")}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M10 4v12M4 10h12"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <span>Create</span>
            </button>
            <button
              type="button"
              aria-pressed={current === "join"}
              onClick={() => setCurrent("join")}
              className={tabClass("join")}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M8 4.5H5.75A1.75 1.75 0 0 0 4 6.25v7.5c0 .966.784 1.75 1.75 1.75H8m3-3 3-3-3-3m3 3H7"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Join</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="relative mx-auto grid min-h-[calc(100dvh-5rem)] max-w-7xl items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(28rem,0.92fr)] lg:px-8 lg:py-12">
        <section className="hidden max-w-xl lg:block">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/[0.07] px-3.5 py-2 text-xs font-semibold text-blue-200">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_12px_2px_rgba(96,165,250,0.65)]" />
            A simpler way to share
          </div>
          <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight text-white xl:text-6xl">
            {current === "create" ? (
              <>
                Your files.
                <br />
                <span className="bg-gradient-to-r from-blue-300 via-indigo-300 to-sky-200 bg-clip-text text-transparent">
                  Your people.
                </span>
              </>
            ) : (
              <>
                One room.
                <br />
                <span className="bg-gradient-to-r from-blue-300 via-indigo-300 to-sky-200 bg-clip-text text-transparent">
                  Every file.
                </span>
              </>
            )}
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">
            {current === "create"
              ? "Create a private room, invite someone with a simple code, and send your files directly."
              : "Join a shared room with its unique code and download every file in one convenient place."}
          </p>

          <div className="mt-10 grid max-w-lg grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-400/10 text-blue-300">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-5 w-5"
                >
                  <path
                    d="M10 2.75 4 5v4.75c0 3.7 2.56 6.9 6 7.5 3.44-.6 6-3.8 6-7.5V5l-6-2.25Z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="m7.5 9.75 1.75 1.75 3.5-3.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="text-sm font-semibold text-slate-200">
                Private rooms
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Share access with a room code.
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-400/10 text-indigo-300">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-5 w-5"
                >
                  <path
                    d="M10 3.5v8m0 0 3-3m-3 3-3-3M4.5 13v2.25c0 .69.56 1.25 1.25 1.25h8.5c.69 0 1.25-.56 1.25-1.25V13"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="text-sm font-semibold text-slate-200">
                Ready to download
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Track transfers and save files.
              </p>
            </div>
          </div>

          <p className="mt-8 flex items-center gap-2 text-xs text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Real-time transfer powered by Socket.IO
          </p>
        </section>

        <div className="w-full">
          {current === "create" ? <CreateRoom /> : <JoinRoom />}
        </div>
      </main>

      <footer className="border-t border-white/[0.06] px-4 py-4 text-center text-xs text-slate-600">
        FoxPlay <span className="mx-1.5 text-slate-700">·</span> Private file
        sharing, made simple
      </footer>
    </div>
  );
};

export default App;
