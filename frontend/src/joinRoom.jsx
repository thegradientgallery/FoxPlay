import React, { useEffect, useRef, useState } from "react";
import { socket } from "./socket";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const formatSize = (size) =>
  size < 1024 * 1024
    ? `${(size / 1024).toFixed(0)} KB`
    : `${(size / (1024 * 1024)).toFixed(2)} MB`;

const acknowledge = (callback, response) => {
  if (typeof callback === "function") {
    callback(response);
  }
};

const JoinRoom = () => {
  const [roomId, setRoomId] = useState("");
  const [connected, setConnected] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");
  const [receivedFiles, setReceivedFiles] = useState([]);
  const [incomingTransfers, setIncomingTransfers] = useState([]);
  const pendingTransfers = useRef(new Map());
  const objectUrls = useRef(new Set());

  useEffect(() => {
    const activeTransfers = pendingTransfers.current;
    const createdObjectUrls = objectUrls.current;

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => {
      setConnected(false);
      setJoined(false);
      setIncomingTransfers([]);
      pendingTransfers.current.clear();
    };
    const handleRoomJoined = (data) => {
      setJoined(true);
      setError("");
      setRoomId(data.roomId);
    };
    const handleError = (data) =>
      setError(data.message || "Unable to join the room.");

    const handleTransferStart = (data, callback) => {
      if (
        !data?.transferId ||
        typeof data.fileName !== "string" ||
        typeof data.fileType !== "string" ||
        !Number.isInteger(data.fileSize) ||
        data.fileSize < 0 ||
        data.fileSize > MAX_FILE_SIZE
      ) {
        acknowledge(callback, { ok: false, message: "Invalid file details" });
        return;
      }

      pendingTransfers.current.set(data.transferId, {
        ...data,
        chunks: [],
        receivedBytes: 0,
        nextChunkIndex: 0,
      });
      setIncomingTransfers((current) => [
        ...current,
        { transferId: data.transferId, fileName: data.fileName, progress: 0 },
      ]);
      acknowledge(callback, { ok: true });
    };

    const handleTransferChunk = (data, callback) => {
      const transfer = pendingTransfers.current.get(data?.transferId);
      const chunk = data?.fileData;
      const chunkSize = chunk?.byteLength;
      const isBinary =
        chunk instanceof ArrayBuffer || ArrayBuffer.isView(chunk);

      if (
        !transfer ||
        !isBinary ||
        chunkSize === 0 ||
        data.chunkIndex !== transfer.nextChunkIndex ||
        transfer.receivedBytes + chunkSize > transfer.fileSize
      ) {
        acknowledge(callback, { ok: false, message: "Invalid file chunk" });
        return;
      }

      transfer.chunks.push(chunk);
      transfer.receivedBytes += chunkSize;
      transfer.nextChunkIndex += 1;
      setIncomingTransfers((current) =>
        current.map((item) =>
          item.transferId === data.transferId
            ? {
                ...item,
                progress: transfer.fileSize
                  ? Math.round(
                      (transfer.receivedBytes / transfer.fileSize) * 100,
                    )
                  : 100,
              }
            : item,
        ),
      );
      acknowledge(callback, { ok: true });
    };

    const handleTransferComplete = (data, callback) => {
      const transfer = pendingTransfers.current.get(data?.transferId);
      if (!transfer || transfer.receivedBytes !== transfer.fileSize) {
        acknowledge(callback, {
          ok: false,
          message: "Received file is incomplete",
        });
        return;
      }

      const blob = new Blob(transfer.chunks, { type: transfer.fileType });
      const url = URL.createObjectURL(blob);
      objectUrls.current.add(url);
      setReceivedFiles((current) => [
        ...current,
        {
          transferId: data.transferId,
          fileName: transfer.fileName,
          fileSize: transfer.fileSize,
          url,
        },
      ]);
      pendingTransfers.current.delete(data.transferId);
      setIncomingTransfers((current) =>
        current.filter((item) => item.transferId !== data.transferId),
      );
      acknowledge(callback, { ok: true });
    };

    const handleTransferCancel = ({ transferId }) => {
      pendingTransfers.current.delete(transferId);
      setIncomingTransfers((current) =>
        current.filter((item) => item.transferId !== transferId),
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room-joined", handleRoomJoined);
    socket.on("room-error", handleError);
    socket.on("file-transfer-start", handleTransferStart);
    socket.on("file-transfer-chunk", handleTransferChunk);
    socket.on("file-transfer-complete", handleTransferComplete);
    socket.on("file-transfer-cancel", handleTransferCancel);
    socket.connect();

    if (socket.connected) {
      setConnected(true);
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room-joined", handleRoomJoined);
      socket.off("room-error", handleError);
      socket.off("file-transfer-start", handleTransferStart);
      socket.off("file-transfer-chunk", handleTransferChunk);
      socket.off("file-transfer-complete", handleTransferComplete);
      socket.off("file-transfer-cancel", handleTransferCancel);
      socket.disconnect();
      activeTransfers.clear();
      createdObjectUrls.forEach((url) => URL.revokeObjectURL(url));
      createdObjectUrls.clear();
    };
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");
    if (!connected) {
      setError("Socket is not connected");
      return;
    }
    socket.emit("join-room", { roomId });
  };

  return (
    <div className="room-page">
      <div className="room-stack room-join-stack">
        <div className="room-card room-join-card border border-white/[0.08]">
          <div className="room-card-header relative overflow-hidden border-b border-white/[0.07] bg-slate-900/40 px-5 pb-6 pt-7 sm:px-8 sm:pt-8">
            <div className="absolute -right-12 -top-20 h-48 w-48 rounded-full bg-indigo-500/10 blur-3xl" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-300/20 bg-gradient-to-br from-indigo-400/20 to-blue-500/10 text-indigo-200 shadow-inner shadow-indigo-300/10">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                    <path d="M10 5H6.5A2.5 2.5 0 0 0 4 7.5v10A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5v-10A2.5 2.5 0 0 0 17.5 5H14" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    <path d="M8 12h8m-3-3 3 3-3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  connected
                    ? "border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300"
                    : "border-rose-400/20 bg-rose-400/[0.08] text-rose-300"
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${
                    connected ? "animate-pulse bg-emerald-400" : "bg-rose-400"
                  }`} />
                  {connected ? "Connected" : "Connecting"}
                </div>
              </div>
              <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-300/80">
                Join a room
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Your files are waiting
              </h1>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                Enter the room code shared with you to securely receive and
                download files.
              </p>
            </div>
          </div>

          <div className="room-card-content p-5 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="room-id" className="mb-2 block text-sm font-semibold text-slate-200">
                  Room code
                </label>
                <input
                  id="room-id"
                  type="text"
                  placeholder="Enter the room code"
                  value={roomId}
                  onChange={(event) => {
                    setRoomId(event.target.value);
                    setError("");
                  }}
                  required
                  disabled={joined}
                  className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 hover:border-white/15 focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-50"
                />
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Ask the sender to share their unique room code with you.
                </p>
              </div>
              <button
                type="submit"
                disabled={!connected || joined}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition-all duration-200 hover:-translate-y-0.5 hover:from-blue-500 hover:to-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:translate-y-0 disabled:cursor-not-allowed disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:shadow-none"
              >
                {joined
                  ? "Connected to room"
                  : connected
                    ? <>Join room <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span></>
                    : "Connecting…"}
              </button>
            </form>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-rose-200"
              >
                <span className="mt-0.5 text-rose-300" aria-hidden="true">!</span>
                <p className="text-sm">{error}</p>
              </div>
            )}

            {joined && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-300" aria-hidden="true">✓</span>
                <div>
                  <p className="font-semibold text-emerald-200">Connected to room</p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-400">
                    {roomId}
                  </p>
                </div>
              </div>
            )}

            {incomingTransfers.length > 0 && (
              <section className="mt-5 space-y-3 rounded-2xl border border-blue-400/15 bg-blue-400/[0.04] p-4" aria-live="polite">
                <h2 className="text-sm font-semibold text-blue-100">
                  Receiving files
                </h2>
                {incomingTransfers.map((transfer) => (
                  <div key={transfer.transferId}>
                    <div className="mb-2 flex justify-between gap-2 text-xs text-slate-300">
                      <span className="truncate">{transfer.fileName}</span>
                      <span>{transfer.progress}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Receiving ${transfer.fileName}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={transfer.progress}
                      className="h-2 overflow-hidden rounded-full bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-400 to-indigo-400 transition-[width] duration-150"
                        style={{ width: `${transfer.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </section>
            )}

            {receivedFiles.length > 0 && (
              <section className="mt-5 overflow-hidden rounded-2xl border border-white/[0.08] bg-slate-950/50">
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3.5">
                  <h2 className="font-semibold text-white">
                  Received {receivedFiles.length}{" "}
                  {receivedFiles.length === 1 ? "file" : "files"}
                  </h2>
                  <span className="rounded-full bg-blue-400/10 px-2.5 py-1 text-[11px] font-semibold text-blue-200">
                    Ready to download
                  </span>
                </div>
                <div className="max-h-72 space-y-2 overflow-y-auto p-3">
                  {receivedFiles.map((file) => (
                    <div
                      key={file.transferId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 transition-colors hover:border-blue-400/20 hover:bg-white/[0.045]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-400/10 text-indigo-200" aria-hidden="true">
                          <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
                            <path d="M4.5 3.5h7l4 4v9H4.5v-13Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                            <path d="M11.5 3.75v4h4M7 11h6M7 14h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <p className="break-all text-sm font-medium text-slate-200">
                            {file.fileName}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatSize(file.fileSize)}
                          </p>
                        </div>
                      </div>
                      <a
                        href={file.url}
                        download={file.fileName}
                        className="shrink-0 rounded-lg border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                      >
                        Save file
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default JoinRoom;
