import {  httpServer } from "./src/app.js";
import { configDotenv } from "dotenv";
configDotenv();
import "./src/socket.js";

httpServer.listen(process.env.PORT,()=>{
  console.log("Http Server Started");
})