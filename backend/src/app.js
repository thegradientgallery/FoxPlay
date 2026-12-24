import express from "express";
import http from "http"
import { Server } from "socket.io";
import dotenv from "dotenv"
dotenv.config()

 

const app=express();
app.use(express.json());
export const httpServer=http.createServer(app);
export const io=new Server(httpServer,{
  cors:{
    origin:process.env.FRONTEND_URL,
    credentials:true
  },
  maxHttpBufferSize:6*1024*1024
})






