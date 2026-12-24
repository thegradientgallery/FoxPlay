import { randomInt } from "crypto";
import { io } from "./app.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_CHUNK_SIZE = 64 * 1024;
const RECEIVER_ACK_TIMEOUT = 15000;

const rooms = new Map();
const transfers = new Map();

const acknowledge = (callback, response) => {
  if (typeof callback === "function") {
    callback(response);
  }
};

const sendToReceiver = (receiverId, eventName, data) =>
  new Promise((resolve, reject) => {
    io.to(receiverId)
      .timeout(RECEIVER_ACK_TIMEOUT)
      .emit(eventName, data, (error, responses) => {
        if (error) {
          reject(new Error("Receiver did not acknowledge the transfer"));
          return;
        }

        const response = responses?.[0];
        if (!response?.ok) {
          reject(new Error(response?.message || "Receiver rejected the transfer"));
          return;
        }

        resolve(response);
      });
  });

const toBuffer = (data) => {
  if (Buffer.isBuffer(data)) {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return Buffer.from(data);
  }
  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }
  return null;
};

io.on("connection", (socket) => {
  console.log(`User Connected id : ${socket.id}`);

  socket.on("create-room", async ({ roomName }) => {
    try {
      let roomId;
      do {
        roomId = randomInt(1000, 10000).toString();
      } while (rooms.has(roomId));

      await socket.join(roomId);
      rooms.set(roomId, { roomName, senderId: socket.id });
      socket.emit("room-created", { roomId, roomName });
      console.log("Room created:", roomId);
    } catch (error) {
      console.error("Unable to create room:", error);
      socket.emit("room-error", { message: "Unable to create room" });
    }
  });

  socket.on("join-room", async ({ roomId }) => {
    const room = rooms.get(roomId);

    if (!room) {
      socket.emit("room-error", { message: "Room does not exist" });
      return;
    }

    if (room.receiverId) {
      socket.emit("room-error", { message: "Room is full" });
      return;
    }

    try {
      await socket.join(roomId);
      room.receiverId = socket.id;
      socket.emit("room-joined", { roomId, roomName: room.roomName });
      io.to(room.senderId).emit("receiver-joined", { receiverId: socket.id });
      console.log("Receiver joined:", socket.id);
    } catch (error) {
      console.error("Unable to join room:", error);
      socket.emit("room-error", { message: "Unable to join room" });
    }
  });

  socket.on("send-file-start", async (data = {}, callback) => {
    const { roomId, transferId, fileName, fileType, fileSize } = data;
    const room = rooms.get(roomId);

    if (!room || room.senderId !== socket.id || !room.receiverId) {
      acknowledge(callback, {
        ok: false,
        message: "Room is unavailable or the receiver has not joined",
      });
      return;
    }

    if (
      typeof transferId !== "string" ||
      !transferId ||
      transferId.length > 128 ||
      transfers.has(transferId) ||
      typeof fileName !== "string" ||
      typeof fileType !== "string" ||
      !Number.isInteger(fileSize) ||
      fileSize < 0 ||
      fileSize > MAX_FILE_SIZE
    ) {
      acknowledge(callback, {
        ok: false,
        message: "Invalid file or file exceeds the 5 MB limit",
      });
      return;
    }

    try {
      await sendToReceiver(room.receiverId, "file-transfer-start", {
        transferId,
        fileName,
        fileType,
        fileSize,
      });

      transfers.set(transferId, {
        roomId,
        senderId: socket.id,
        receiverId: room.receiverId,
        fileName,
        fileType,
        fileSize,
        receivedBytes: 0,
        nextChunkIndex: 0,
      });
      acknowledge(callback, { ok: true });
    } catch (error) {
      acknowledge(callback, { ok: false, message: error.message });
    }
  });

  socket.on("send-file-chunk", async (data = {}, callback) => {
    const { transferId, chunkIndex } = data;
    const transfer = transfers.get(transferId);
    const chunk = toBuffer(data.fileData);

    if (!transfer || transfer.senderId !== socket.id) {
      acknowledge(callback, { ok: false, message: "Transfer was not found" });
      return;
    }

    if (
      !chunk ||
      chunk.length === 0 ||
      chunk.length > MAX_CHUNK_SIZE ||
      chunkIndex !== transfer.nextChunkIndex ||
      transfer.receivedBytes + chunk.length > transfer.fileSize
    ) {
      acknowledge(callback, { ok: false, message: "Invalid file chunk" });
      return;
    }

    try {
      await sendToReceiver(transfer.receiverId, "file-transfer-chunk", {
        transferId,
        chunkIndex,
        fileData: chunk,
      });
      transfer.receivedBytes += chunk.length;
      transfer.nextChunkIndex += 1;
      acknowledge(callback, {
        ok: true,
        receivedBytes: transfer.receivedBytes,
      });
    } catch (error) {
      acknowledge(callback, { ok: false, message: error.message });
    }
  });

  socket.on("send-file-complete", async ({ transferId } = {}, callback) => {
    const transfer = transfers.get(transferId);

    if (!transfer || transfer.senderId !== socket.id) {
      acknowledge(callback, { ok: false, message: "Transfer was not found" });
      return;
    }

    if (transfer.receivedBytes !== transfer.fileSize) {
      acknowledge(callback, { ok: false, message: "File transfer is incomplete" });
      return;
    }

    try {
      await sendToReceiver(transfer.receiverId, "file-transfer-complete", {
        transferId,
      });
      transfers.delete(transferId);
      acknowledge(callback, { ok: true });
    } catch (error) {
      acknowledge(callback, { ok: false, message: error.message });
    }
  });

  socket.on("send-file-abort", ({ transferId } = {}) => {
    const transfer = transfers.get(transferId);
    if (!transfer || transfer.senderId !== socket.id) {
      return;
    }

    transfers.delete(transferId);
    io.to(transfer.receiverId).emit("file-transfer-cancel", { transferId });
  });

  socket.on("disconnect", () => {
    console.log(`User Disconnected id : ${socket.id}`);

    for (const [roomId, room] of rooms) {
      if (room.senderId === socket.id) {
        rooms.delete(roomId);
      } else if (room.receiverId === socket.id) {
        delete room.receiverId;
      }
    }

    for (const [transferId, transfer] of transfers) {
      if (
        transfer.senderId === socket.id ||
        transfer.receiverId === socket.id
      ) {
        transfers.delete(transferId);
      }
    }
  });
});
