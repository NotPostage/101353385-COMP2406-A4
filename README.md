# StreamLine — Movie Weekend Planner

A Node.js / Express application for browsing streaming services, placing movie orders, and managing users and service catalogs.

## Features

- User authentication with registration, login, and logout
- Order form for selecting movies from available streaming services
- Admin-only service management (add/edit/delete services, genres, movies)
- User profile pages with order history and privacy controls
- Service statistics and order analytics views
- MongoDB-backed session storage and application data persistence

## Node Libraies

- Node.js
- Express 
- MongoDB
- Pug templates
- Express-session + Connect-Mongo
- Morgan

## Requirements

- Node.js installed locally
- MongoDB running on `mongodb://localhost:27017`

## Installation

1. Open a terminal at the project root.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Initialize the database with sample service, user, and order collections:
   ```bash
   node initializeDatabase.js
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open a browser and go to:
   ```text
   http://localhost:3000
   ```

## Usage

- Visit `/register` to create a new user account.
- Visit `/login` to sign in.
- Visit `/order` to build and submit a movie order.
- Visit `/stats` to review service statistics.
- Admin users can visit `/services` to manage streaming service data.
- Admin users can visit `/users` to view and delete user accounts.

## Admin Credentials

The sample database creates a default admin user:

- Username: `admin`
- Password: `admin`

## Project Structure

- `server.js` — Express application and route definitions
- `initializeDatabase.js` — resets MongoDB collections and seeds sample data
- `mwpDB.js` — MongoDB connection helper
- `views/` — Pug templates for pages and partials
- `static/js/` — client-side JavaScript for UI interactions
- `static/styles/` — CSS styles for layout and themes
- `static/assets/` — static assets such as icons

## Notes

- The application stores session data in MongoDB using `connect-mongo`.
- The `services` collection includes genres and movie listings for each streaming service.

## AI disclosure
- AI was used to explain concepts, rearrange/comment code and drafted the README