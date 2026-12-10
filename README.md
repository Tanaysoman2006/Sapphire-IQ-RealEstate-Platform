# Nestara Real Estate

A responsive India-focused real estate application named Nestara. The frontend includes home discovery, search filters, property details, viewing requests, saved homes, sign in and registration, a dashboard, and property submission. The Express API provides MongoDB-backed users, properties, and appointments.

## Run the app

1. Install the root dependencies: `npm install`
2. Start the frontend: `npm run dev`
3. To connect the UI to the API, copy `.env.example` to `.env` (it points to `http://localhost:4000/api`).
4. Install API dependencies with `npm --prefix backend install`, copy `backend/.env.example` to `backend/.env`, and set `MONGODB_URI` and a long random `JWT_SECRET`.
5. Start the API with `npm run server`.

The UI includes sample homes and browser-local demo accounts so the discovery flows can be explored without configuring a database. For production, set up MongoDB Atlas, SMTP, and ImageKit using the backend environment variables. The API uploads up to four JPEG, PNG, or WebP images per listing (8 MB each).

## API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- `GET /api/properties` (city, locality, type, purpose, price, area, bedrooms, and text filters)
- `GET /api/properties/:id`, `GET /api/properties/mine`, `POST /api/properties`, `PATCH /api/properties/:id`, `DELETE /api/properties/:id`
- `POST /api/appointments` (signed-in), `POST /api/appointments/guest`, `GET /api/appointments/mine`, `PATCH /api/appointments/:id/cancel`
- `GET /api/health`

The optional AI hub is disabled unless `VITE_ENABLE_AI_HUB=true`. Its current demo searches local sample listings; the guide's Firecrawl and AI ranking integration is an optional follow-up and requires provider credentials.

## Deployment

Build the static frontend with `npm run build` and host `dist/` on Vercel. Deploy `backend/` as a Node service (for example, Render), set its environment variables, and configure the frontend origin in `FRONTEND_URL`. Never commit `.env` files or production secrets.

For Render, this repository includes `render.yaml`. In Render, select **New Blueprint**, connect the repository, and enter the secret environment variables when prompted. Set `FRONTEND_URL` to the final Vercel origin. Set `VITE_API_URL` in Vercel to `https://YOUR-RENDER-SERVICE.onrender.com/api`.
