# API Observatory

A production-style API observability platform that continuously monitors API health, uptime, latency, and availability. The system periodically checks registered endpoints, stores historical metrics, and provides a modern dashboard for analyzing service performance in real time.

---

## Features

- Real-time API health monitoring
- Automated uptime checks using Cron Jobs
- Response time (latency) tracking
- Historical log storage
- API status dashboard
- Response time trend visualization
- Add and manage monitored APIs
- PostgreSQL database integration
- RESTful backend architecture
- Production-style layered backend

---

## Tech Stack

### Frontend
- React
- Vite
- Tailwind CSS
- Axios
- Recharts
- Lucide React

### Backend
- Node.js
- Express.js
- PostgreSQL
- node-cron
- Axios
- dotenv

---

## Architecture

```
Frontend (React)
        │
        ▼
 REST API (Express)
        │
        ▼
 Business Services
        │
        ▼
 PostgreSQL Database
        ▲
        │
 Cron Monitoring Engine
```

---

## Project Structure

```
API-Observatory
│
├── backend
│   ├── src
│   ├── routes
│   ├── services
│   ├── repositories
│   ├── controllers
│   ├── middleware
│   └── jobs
│
├── frontend
│   ├── src
│   ├── components
│   └── assets
│
└── README.md
```

---

## Backend Features

- Layered Architecture
- Repository Pattern
- Cron-based Monitoring Engine
- REST APIs
- PostgreSQL Integration
- Error Handling Middleware
- Logging
- Analytics Service

---

## Dashboard

The dashboard provides:

- Total APIs
- Operational APIs
- Average Latency
- API Cards
- Detailed Logs
- Response Time Charts
- Historical Monitoring Data

---

## Installation

### Clone Repository

```bash
git clone https://github.com/Pranshu-Gupta-12/API-Observatory.git
```

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Environment Variables

Create a `.env` file inside the backend folder.

Example:

```
PORT=5000
DATABASE_URL=your_database_url
```

---

## Future Improvements

- Docker Support
- Redis Queue
- WebSocket Live Updates
- Email Alerts
- Slack & Discord Notifications
- Authentication
- Kubernetes Deployment
- Prometheus & Grafana Integration
- Multi-tenant Monitoring

---

## Author

**Pranshu Gupta**

GitHub:
https://github.com/Pranshu-Gupta-12

---

## License

This project is for educational and portfolio purposes.