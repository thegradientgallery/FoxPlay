import React, { useEffect, useState } from "react";
import { socket } from "./socket";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const CHUNK_SIZE = 64 * 1024;

const createTransferId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const formatSize = (size) =>
  size < 1024 * 1024
    ? `${(size / 1024).toFixed(0)} KB`
    : `${(size / (1024 * 1024)).toFixed(2)} MB`;

const emitWithAck = (eventName, data) =>
  new Promise((resolve, reject) => {
    socket.timeout(20000).emit(eventName, data, (error, response) => {
      if (error) {
        reject(
          new Error(
            "Transfer timed out. Check that the receiver is connected and restart the backend if it is running older code.",
          ),
        );
      } else if (!response?.ok) {
        reject(new Error(response?.message || "The file could not be sent."));
      } else {
        resolve(response);
      }
    });
  });

const CreateRoom = () => {
  const [roomName, setRoomName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [connected, setConnected] = useState(false);
  const [receiverJoined, setReceiverJoined] = useState(false);
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState("");
  const [roomError, setRoomError] = useState("");
  const [progress, setProgress] = useState(0);
  const [sending, setSending] = useState(false);
  const [currentFileName, setCurrentFileName] = useState("");
  const [transferStatus, setTransferStatus] = useState("");
  const [transferError, setTransferError] = useState("");

  useEffect(() => {
    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleRoomCreate = (data) => {
      setRoomId(data.roomId);
      setRoomError("");
    };
    const handleReceiverJoined = () => setReceiverJoined(true);
    const handleRoomError = (data) =>
      setRoomError(data.message || "Unable to create room.");

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room-created", handleRoomCreate);
    socket.on("receiver-joined", handleReceiverJoined);
    socket.on("room-error", handleRoomError);
    socket.connect();

    if (socket.connected) {
      setConnected(true);
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room-created", handleRoomCreate);
      socket.off("receiver-joined", handleReceiverJoined);
      socket.off("room-error", handleRoomError);
      socket.disconnect();
    };
  }, []);

  const handleFileSelection = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    const oversizedFile = selectedFiles.find((file) => file.size > MAX_FILE_SIZE);

    setFiles(selectedFiles);
    setFileError(
      oversizedFile
        ? `${oversizedFile.name} exceeds the 5 MB per-file limit.`
        : "",
    );
    setTransferStatus("");
    setTransferError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setRoomError("");
    if (!connected || files.length === 0 || fileError) {
      return;
    }
    socket.emit("create-room", { roomName });
  };

  const handleSendFiles = async () => {
    if (!files.length || !roomId || !receiverJoined || sending) {
      return;
    }

    setSending(true);
    setProgress(0);
    setTransferError("");
    setTransferStatus("");
    let activeTransferId;

    try {
      for (const file of files) {
        activeTransferId = createTransferId();
        setCurrentFileName(file.name);
        setProgress(0);

        await emitWithAck("send-file-start", {
          roomId,
          transferId: activeTransferId,
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        });

        let chunkIndex = 0;
        for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
          const fileData = await file
            .slice(offset, offset + CHUNK_SIZE)
            .arrayBuffer();

          await emitWithAck("send-file-chunk", {
            transferId: activeTransferId,
            chunkIndex,
            fileData,
          });
          chunkIndex += 1;
          setProgress(
            Math.min(
              100,
              Math.round(((offset + fileData.byteLength) / file.size) * 100),
            ),
          );
        }

        await emitWithAck("send-file-complete", {
          transferId: activeTransferId,
        });
        activeTransferId = undefined;
      }

      setProgress(100);
      setTransferStatus(
        `All ${files.length} ${files.length === 1 ? "file" : "files"} sent successfully.`,
      );
    } catch (error) {
      if (activeTransferId) {
        socket.emit("send-file-abort", { transferId: activeTransferId });
      }
      setTransferError(error.message);
    } finally {
      setSending(false);
    }
  };

  const selectedSize = files.reduce((total, file) => total + file.size, 0);

  return (
    <div className="room-page">
      <div className="room-stack">
        <div className="room-card border border-white/[0.08]">
          <div className="room-card-header relative overflow-hidden border-b border-white/[0.07] bg-slate-900/40 px-5 pb-6 pt-7 sm:px-8 sm:pt-8">
            <div className="absolute -right-12 -top-20 h-48 w-48 rounded-full bg-blue-500/10 blur-3xl" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-300/20 bg-gradient-to-br from-blue-400/20 to-indigo-500/10 text-blue-200 shadow-inner shadow-blue-300/10">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                    <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h4.1l2 2H17.5A2.5 2.5 0 0 1 20 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    <path d="M8 13h8m-4-4v8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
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
              <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-blue-300/80">
                Create a room
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Start sharing privately
              </h1>
              <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                Choose a room name and the files you want to send. Your receiver
                can join with a simple code.
              </p>
            </div>
          </div>

          <div className="room-card-content p-5 sm:p-8">
            {!roomId && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="room-name" className="mb-2 block text-sm font-semibold text-slate-200">
                    Room name
                  </label>
                  <input
                    id="room-name"
                    type="text"
                    minLength={4}
                    placeholder="e.g. Design review"
                    required
                    value={roomName}
                    onChange={(event) => setRoomName(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 hover:border-white/15 focus:border-blue-400/60 focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label htmlFor="room-files" className="text-sm font-semibold text-slate-200">
                      Files to share
                    </label>
                    <span className="text-xs text-slate-500">Up to 5 MB each</span>
                  </div>
                  <div className="rounded-2xl border border-dashed border-slate-600/80 bg-slate-950/40 p-4 transition-colors hover:border-blue-400/50 hover:bg-blue-500/[0.03] sm:p-5">
                    {files.length ? (
                      <p className="mb-2 truncate text-sm font-medium text-green-400">
                        ✓ {files.length}{" "}
                        {files.length === 1 ? "file" : "files"} selected
                        <span className="text-slate-400">
                          {" "}
                          ({formatSize(selectedSize)})
                        </span>
                      </p>
                    ) : (
                      <>
                        <div className="mb-2 text-3xl">📤</div>
                        <p className="mb-1 text-sm font-medium text-white">
                          Choose files to share
                        </p>
                        <p className="mb-3 text-xs text-slate-500">
                          Images and PDF files supported
                        </p>
                      </>
                    )}
                    <input
                      id="room-files"
                      type="file"
                      accept="image/*,.pdf"
                      multiple
                      required
                      onChange={handleFileSelection}
                      className="mt-3 w-full cursor-pointer text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-2.5 file:font-semibold file:text-slate-200 file:transition-colors hover:file:bg-slate-700"
                    />
                    {files.length > 0 && (
                      <div className="mt-3 max-h-28 space-y-1.5 overflow-y-auto pr-1">
                        {files.map((file, index) => (
                          <div
                            key={`${file.name}-${file.lastModified}-${index}`}
                            className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-white/[0.035] px-3 py-2"
                          >
                            <span className="truncate text-xs text-slate-300">{file.name}</span>
                            <span className="shrink-0 text-[11px] text-slate-500">
                              {formatSize(file.size)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {fileError && (
                    <p role="alert" className="mt-2 text-sm text-red-400">
                      {fileError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!connected || !files.length || !!fileError}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition-all duration-200 hover:-translate-y-0.5 hover:from-blue-500 hover:to-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:translate-y-0 disabled:cursor-not-allowed disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:shadow-none"
                >
                  <span>{connected ? "Create private room" : "Connecting…"}</span>
                  {connected && <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>}
                </button>
                {roomError && (
                  <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">
                    {roomError}
                  </div>
                )}
              </form>
            )}

            {roomId && (
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                    <span aria-hidden="true" className="text-lg">✓</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">Your room is ready</h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Share the code below to connect your receiver.
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-slate-950/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Room code
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <p className="break-all font-mono text-2xl font-semibold tracking-[0.12em] text-blue-200">
                      {roomId}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(roomId)}
                      className="shrink-0 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
                    >
                      Copy code
                    </button>
                  </div>
                </div>
                <p className="truncate text-xs text-slate-400">
                  {files.length} {files.length === 1 ? "file" : "files"} ready
                  <span className="text-slate-500">
                    {" "}
                    · {files.map((file) => file.name).join(", ")}
                  </span>
                </p>

                <div
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                    receiverJoined
                      ? "border-emerald-400/20 bg-emerald-400/[0.06]"
                      : "border-amber-300/20 bg-amber-300/[0.05]"
                  }`}
                >
                  <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    receiverJoined ? "bg-emerald-400" : "animate-pulse bg-amber-300"
                  }`} />
                  <div>
                    <p className={`text-sm font-semibold ${
                      receiverJoined ? "text-emerald-200" : "text-amber-200"
                    }`}>
                      {receiverJoined ? "Receiver connected" : "Waiting for receiver"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {receiverJoined
                        ? "Your files are ready to send."
                        : "Ask them to join with your room code."}
                    </p>
                  </div>
                </div>

                {receiverJoined && (
                  <button
                    type="button"
                    onClick={handleSendFiles}
                    disabled={sending}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5 hover:from-emerald-500 hover:to-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-70"
                  >
                    {sending ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Sending {currentFileName}…
                      </>
                    ) : (
                      <>
                        Send {files.length === 1 ? "file" : `${files.length} files`}
                        <span aria-hidden="true">→</span>
                      </>
                    )}
                  </button>
                )}

                {(sending || transferStatus) && (
                  <div className="rounded-xl border border-white/[0.07] bg-slate-950/60 p-4" aria-live="polite">
                    <div className="mb-2 flex justify-between gap-3 text-xs">
                      <span className="truncate text-slate-300">
                        {sending ? currentFileName : transferStatus}
                      </span>
                      <span className="shrink-0 font-medium text-blue-200">{progress}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="File transfer progress"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress}
                      className="h-2 overflow-hidden rounded-full bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-400 to-indigo-400 transition-[width] duration-150"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {transferError && (
                  <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">
                    {transferError}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default CreateRoom;
