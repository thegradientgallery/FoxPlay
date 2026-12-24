# FoxPlay

FoxPlay is a React and Vite client for creating private file-sharing rooms and
joining a room to receive files.

## Socket.IO server URL

The frontend reads its Socket.IO server URL from `frontend/.env`:

```env
VITE_SOCKET_URL=http://localhost:5000
```

Set this to the address reachable by the browser. Restart the Vite dev server
after changing the value.

## Frontend commands

Run these commands from the `frontend` directory:

- `npm run dev` starts the development server.
- `npm run build` creates a production build.
- `npm run lint` checks the frontend source.
