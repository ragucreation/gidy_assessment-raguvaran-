# 🛡️ LogSentry

> **Enterprise-Grade Security Log Management & Investigation Platform**  
> Built using the **MERN Stack** with high-performance log ingestion, advanced filtering, virtualization, caching, and modern security best practices.
>
> DEMO LINK:https://level-a694e.web.app/
<p align="center">

![Node.js](https://img.shields.io/badge/Node.js-20.x-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg)

</p>

---
<img width="1920" height="1020" alt="Screenshot 2026-07-20 182524" src="https://github.com/user-attachments/assets/1a09e0e5-4e99-4628-9e6c-4a553163f32d" />

## 📖 Table of Contents

- Overview
- Features
- Tech Stack
- Architecture
- Folder Structure
- Backend
- Frontend
- Performance
- Security
- API
- Installation
- Environment Variables
- Docker
- Screenshots
- Roadmap
- Contributing
- License

---

# 📌 Overview

LogSentry is a modern **Security Log Management Platform** designed for SOC teams and developers to efficiently ingest, search, analyze, and investigate security logs.

The application focuses on:

- Fast log ingestion
- High-performance searching
- Large dataset rendering
- Secure API design
- Modern UI/UX
- Scalable architecture

---

# ✨ Features

## Backend

- Bulk log upload
- REST API
- MongoDB Aggregation
- Repository Pattern
- Service Layer
- Global Error Handler
- Request Validation
- Winston Logging
- Rate Limiting
- Redis Caching
- JWT Authentication Ready

## Frontend

- Infinite Scroll
- Virtualized Log List
- Global Search
- Severity Filters
- Status Filters
- Expandable JSON Viewer
- Responsive Design
- Dark Theme
- Loading Skeletons
- Smooth Animations

---

# 🛠 Tech Stack

## Frontend

- React
- Vite
- Tailwind CSS
- React Query
- Zustand
- Framer Motion
- React Virtuoso

## Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- Redis
- Joi
- Winston
- Helmet
- Express Rate Limit

## DevOps

- Docker
- Docker Compose
- GitHub Actions

---

# 🏗 Architecture

```text
                        +------------------------+
                        |      React Client      |
                        +-----------+------------+
                                    |
                                    |
                              REST API
                                    |
                                    ▼
                    +------------------------------+
                    |      Express.js API          |
                    +------------------------------+
                    | Authentication               |
                    | Validation                   |
                    | Rate Limiter                 |
                    | Error Handler                |
                    +--------------+---------------+
                                   |
                     +-------------+-------------+
                     |                           |
                     ▼                           ▼
             Business Layer              Redis Cache
                     |
                     ▼
             Repository Layer
                     |
                     ▼
                 MongoDB Atlas
```

---

# 📂 Folder Structure

```text
LogSentry
│
├── backend
│   ├── config
│   ├── controllers
│   ├── middleware
│   ├── models
│   ├── repositories
│   ├── routes
│   ├── services
│   ├── utils
│   └── server.js
│
├── frontend
│   ├── public
│   ├── src
│   │   ├── api
│   │   ├── assets
│   │   ├── components
│   │   ├── hooks
│   │   ├── layouts
│   │   ├── pages
│   │   ├── store
│   │   └── utils
│   │
│   └── vite.config.js
│
├── docker-compose.yml
├── README.md
└── LICENSE
```

---

# ⚙ Backend

## Repository Pattern

```javascript
class LogRepository {
  async bulkInsert(logs) {
    return LogModel.insertMany(logs, {
      ordered: false,
    });
  }

  async find(filters) {
    return LogModel.find(filters);
  }
}
```

---

## Service Layer

```javascript
class LogService {

   async getLogs(query){

      const cache = await redis.get(query);

      if(cache) return cache;

      const logs = await repository.find(query);

      await redis.set(query,logs);

      return logs;

   }

}
```

---

## Error Handling

- Centralized Error Middleware
- Validation Errors
- Database Errors
- Unknown Exceptions
- Clean JSON Responses

---

# 💻 Frontend

## Features

- Responsive Dashboard
- Infinite Scroll
- Search Logs
- Filter Logs
- Expand JSON
- Loading Skeletons
- Empty States
- Animated Cards

---

## State Management

| State | Library |
|-------|----------|
| Server State | React Query |
| UI State | Zustand |

---

## UI Components

```
Dashboard

├── Navbar
├── Sidebar
├── Filters
├── Search Bar
├── Log List
├── Log Card
├── JSON Viewer
└── Pagination
```

---

# ⚡ Performance

| Optimization | Description |
|--------------|-------------|
| MongoDB Indexes | Faster Queries |
| Redis Cache | Reduced Database Load |
| React Virtuoso | Virtualized Rendering |
| Lazy Loading | Smaller Bundle |
| Compression | Reduced Network Size |
| Infinite Scroll | Better UX |

---

# 🔒 Security

- Helmet
- CORS
- Rate Limiting
- Joi Validation
- Mongo Sanitization
- Environment Variables
- Secure Headers

---

# 📡 API Endpoints

## Upload Logs

```http
POST /api/logs/bulk
```

---

## Get Logs

```http
GET /api/logs
```

Query Parameters

```
page
limit
severity
status
search
sort
```

---

## Sample Response

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 10000
  }
}
```

---

# 🚀 Installation

## Clone Repository

```bash
git clone https://github.com/yourusername/logsentry.git
```

```bash
cd logsentry
```

---

## Install Backend

```bash
cd backend

npm install
```

---

## Install Frontend

```bash
cd frontend

npm install
```

---

## Run Backend

```bash
npm run dev
```

---

## Run Frontend

```bash
npm run dev
```

---

# 🔑 Environment Variables

Backend

```env
PORT=5000

MONGODB_URI=

REDIS_URL=

JWT_SECRET=
```

---

# 🐳 Docker

```bash
docker-compose up --build
```

---

# 📸 Screenshots

```
docs/

dashboard.png

upload.png

search.png

details.png
```

> Add screenshots inside the **docs/** folder.

---

# 🧪 Testing

- Jest
- Supertest
- Playwright

---

# 🚀 Future Roadmap

- [ ] AI-powered anomaly detection
- [ ] WebSocket live streaming
- [ ] Elasticsearch integration
- [ ] Grafana dashboards
- [ ] Role-Based Access Control (RBAC)
- [ ] Slack Notifications
- [ ] Email Alerts
- [ ] Kubernetes Deployment

---

# 🤝 Contributing

Contributions are welcome!

1. Fork the repository

2. Create a new branch

3. Commit your changes

4. Push the branch

5. Open a Pull Request

---

# 📄 License

Distributed under the **Ragucreation License**.

---

# ⭐ Support

If you like this project,

Give it a ⭐ on GitHub.

---

<p align="center">

Made with ❤️ using the MERN Stack.

</p>
