import { io } from "socket.io-client";

export const socket = io(
  "https://socket-file-sharing-backend.onrender.com",
  {
    autoConnect: false,
    transports: ["websocket", "polling"]
  }
);
