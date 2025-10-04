# Central Backend and Playwright - Monitoring System

ระบบ Backend กลาง ที่มีการทำงานคู่กับ playwright(end-to-end test) สำหรับการจัดการ Monitoring System ที่ประกอบด้วย 2 ส่วนหลัก:

## 🏗️ สถาปัตยกรรมระบบ

### 📊 แผนภาพการเชื่อมต่อระบบ

```mermaid
graph TB
    %% Client Layer
    Client[🖥️ API Monitor Client<br/>Frontend Dashboard]

    %% Central Backend Layer
    CentralBackend[🔧 Central Backend<br/>API Server<br/>Port: 5007]
    Playwright[🎭 Playwright<br/>E2E Testing<br/>Login Monitoring]

    %% Database Layer
    MongoDB[(🗄️ MongoDB<br/>Database<br/>Port: 9073)]
    MongoExpress[📊 Mongo Express<br/>DB Admin UI<br/>Port: 5008]

    %% Remote Servers
    Server1[🖥️ Remote Server 1<br/>API Monitor Server]
    Server2[🖥️ Remote Server 2<br/>API Monitor Server]
    ServerN[🖥️ Remote Server N<br/>API Monitor Server]

    %% Discord Notification
    Discord[📢 Discord Webhook<br/>Notifications]

    %% Connections
    Client -->|API Calls<br/>Authentication<br/>Data Fetching| CentralBackend
    CentralBackend -->|Store/Retrieve Data| MongoDB
    MongoDB -->|Admin Interface| MongoExpress

    %% Playwright connections
    Playwright -->|Test Login<br/>Monitor Status| MSLogin
    Playwright -->|Send Test Results<br/>Log Data| CentralBackend
    Playwright -->|Send Alerts<br/>Error Notifications| Discord

    %% Remote servers connections
    Server1 -->|Send Logs<br/>Server Stats| Client
    Server2 -->|Send Logs<br/>Server Stats| Client
    ServerN -->|Send Logs<br/>Server Stats| Client

    %% Central backend to client
    CentralBackend -->|Send Processed Data<br/>API Responses| Client
    CentralBackend -->|Send Login Server Data| Playwright
    CentralBackend -->|Send Alerts<br/>CPU, RAM, Storage over 90% Notifications| Discord

    %% Styling
    classDef clientStyle fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef backendStyle fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef dbStyle fill:#e8f5e8,stroke:#1b5e20,stroke-width:2px
    classDef serverStyle fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef externalStyle fill:#fce4ec,stroke:#880e4f,stroke-width:2px

    class Client clientStyle
    class CentralBackend,Playwright backendStyle
    class MongoDB,MongoExpress dbStyle
    class Server1,Server2,ServerN serverStyle
    class MSLogin,Discord externalStyle
```

### 🔄 การไหลของข้อมูล (Data Flow)

#### 1. **Client ↔ Central Backend**

- **Client → Central Backend**: API calls สำหรับ authentication, data fetching, CRUD operations
- **Central Backend → Client**: ส่งข้อมูลที่ประมวลผลแล้ว, API responses, real-time updates

#### 2. **Central Backend ↔ MongoDB**

- **Central Backend → MongoDB**: เก็บข้อมูล users, servers, logs, login servers
- **MongoDB → Central Backend**: ดึงข้อมูลสำหรับ API responses
- **Central Backend → Discord**: ส่งแจ้งเตือนเมื่อ CPU, RAM หรือ Storage มีการใช้งานเกิน 90%
- **Central Backend → Playwright**: ส่งรายละเอียดของ Server ที่ต้องการ Login ไปให้ playwright test

#### 3. **Playwright ↔ Central Backend**

- **Playwright → Central Backend**: ส่งผลการทดสอบ login, log data, monitoring results
- **Central Backend → Playwright**: รับข้อมูล server configuration, test parameters

#### 4. **Playwright ↔ External Services**

- **Playwright → Discord**: ส่งแจ้งเตือนเมื่อ login ล้มเหลว

#### 5. **Remote Servers ↔ Client**

- **Remote Servers → Client**: ส่ง logs, server stats, monitoring data
- **Client → Remote Servers**: ส่งคำสั่งควบคุม, configuration updates

#### 6. **MongoDB ↔ Mongo Express**

- **MongoDB → Mongo Express**: แสดงข้อมูลในรูปแบบ admin interface
- **Mongo Express → MongoDB**: จัดการข้อมูลผ่าน web UI

### 📁 โครงสร้างโปรเจค

```
central-backend/
├── backend/          # Backend API Server
├── pw/              # Playwright End-to-End Testing
├── docker-compose.dev.yml    # Development Environment
├── docker-compose.prod.yml   # Production Environment
├── .env   # Database secret
└── Readme.md
```

### 🔧 ส่วนประกอบหลัก

#### 1. **Backend API Server** (`/backend`)

- **หน้าที่**: API Server กลางสำหรับจัดการข้อมูล
- **เทคโนโลยี**: Node.js + Express + MongoDB
- **ฟีเจอร์**:
  - Authentication & Authorization
  - เก็บข้อมูล Log จากระบบต่างๆ
  - จัดการข้อมูล Server และ Login Server
  - API endpoints สำหรับ Frontend และ Playwright

#### 2. **Playwright Testing** (`/pw`)

- **หน้าที่**: End-to-End Testing
- **เทคโนโลยี**: Playwright + Node.js
- **ฟีเจอร์**:
  - ทดสอบการ Login อัตโนมัติ
  - ตรวจสอบสถานะเว็บไซต์
  - บันทึกผลการทดสอบลง Database
  - ส่งแจ้งเตือนผ่าน Discord เมื่อระบบล้อกอินไม่สำเร็จ

## 🚀 วิธีการรัน

### 📋 Prerequisites

- Docker & Docker Compose
- Git
- Node.js 18+ (สำหรับ development)

### 🔧 การตั้งค่า Environment Variables

```
central-backend/
├── backend/
|    └── config/
|           └── .env  # Central Backend Setting
├── pw/
|    └── .env # playwright setting
|
├── .env   # Database secret
└── Readme.md
```

⚙️ไฟล์ `.env` ในโฟลเดอร์ `backend/config/.env`:

```bash
# Database
MONGODB_URI=
DEFAULT_USERNAME="admin"
DEFAULT_PASSWORD="admin"
DEFAULT_ROLE="admin"

# Server
PORT=5007
NODE_ENV=development

# JWT
JWT_SECRET="your-very-secret-here"
JWT_EXPIRES_IN=7d

# Discord (ถ้าต้องการส่ง notification)
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/your-webhook-url-here
```

⚙️ไฟล์ `.env` ในโฟลเดอร์ `pw/.env`:

```bash
HEADLESS=true

MS_EMAIL="mail-for-smartconference-room-test"
MS_PASSWORD="password-for-smartconference-test-only"
BACKEND_URL=http://monitoring-backend:5007
MS_LOGIN="https://smartconf.tcc-technology.com"

# Discord webhook
DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/your-webhook-url-here"
```

⚙️ไฟล์ `.env` บน root เดียวกับ docker compose เพื่อ setting DB:

```bash
# docker-compose.yml
# mongo
MONGO_INITDB_ROOT_USERNAME=
MONGO_INITDB_ROOT_PASSWORD=

# mongo-express
ME_CONFIG_BASICAUTH_USERNAME=
ME_CONFIG_BASICAUTH_PASSWORD=
ME_CONFIG_SITE_BASEURL=/mongo-express

HEALTHCHECK_URL=http://monitoring-backend:5007/backapi/health
```

### 🛠️ Development Mode

1. **Clone และ Setup**

```bash
# Create
# Run script for set up api-monitor and central-backend with playwright
./initial-monitor.sh

cd backend-services/
```

2. **สร้างไฟล์ .env**

3. **รัน Development Environment**

```bash
# รันทุก services พร้อมกัน
docker compose -f docker-compose.dev.yml up -d --build

# ตรวจสอบสถานะ
docker ps
```

4. **เข้าถึง Services**

- **Backend API**: http://localhost:5007
- **MongoDB Express**: http://localhost:5008
- **API Health Check**: http://localhost:5007/backapi/health

### 🏭 Production Mode

1. **สร้างไฟล์ .env สำหรับ Production**

```bash
# ตั้งค่า NODE_ENV=production
NODE_ENV=production
# ... ค่าอื่นๆ
```

2. **รัน Production Environment**

```bash
# รัน production services
docker compose -f docker-compose.prod.yml up -d --build

# ตรวจสอบ logs
docker compose -f docker-compose.prod.yml logs -f
```

### 🔍 การ Debug และ Monitoring

#### ตรวจสอบ Logs

```bash
# ดู logs ของ service ทั้งหมด
docker compose -f docker-compose.dev.yml logs -f

# ดู logs ของ service เฉพาะ
docker compose -f docker-compose.dev.yml logs -f monitoring-backend
docker compose -f docker-compose.dev.yml logs -f playwright
```

#### เข้าถึง Container

```bash
# เข้าไปใน Backend container
docker exec -it monitoring-backend sh

# เข้าไปใน Playwright container
docker exec -it playwright sh
```

## 📊 API Endpoints

### Backend API (`http://localhost:5007`)

#### Authentication

- `POST /backapi/auth/register` - สมัครสมาชิก
- `POST /backapi/auth/login` - เข้าสู่ระบบ
- `POST /backapi/auth/refresh` - รีเฟรช Token

#### Servers Management

- `GET /backapi/servers` - ดูรายการ Server
- `POST /backapi/servers` - เพิ่ม Server ใหม่
- `PUT /backapi/servers/:id` - แก้ไข Server
- `DELETE /backapi/servers/:id` - ลบ Server

#### Logs Management

- `GET /backapi/logs` - ดูรายการ Log
- `POST /backapi/logs` - บันทึก Log ใหม่
- `GET /backapi/logs/:serverId` - ดู Log ตาม Server

#### Login Servers

- `GET /backapi/login` - ดูรายการ Login Server
- `POST /backapi/login` - เพิ่ม Login Server
- `PUT /backapi/login/:id` - แก้ไข Login Server

#### Health Check

- `GET /backapi/health` - ตรวจสอบสถานะ API

## 🗄️ Database Schema

### Collections

- **users** - ข้อมูลผู้ใช้
- **monitorservers** - ข้อมูล Server ที่ Monitor
- **logmonitors** - ข้อมูล Log ที่บันทึก
- **loginservers** - ข้อมูล Login Server

## 🔧 การพัฒนา

### Backend Development

```bash
cd backend/
npm install
npm run dev  # รันด้วย nodemon
```

### Playwright Development

```bash
cd pw/
npm install
npm run poc  # รัน Playwright tests
```

### การเพิ่ม Features ใหม่

1. **Backend**: เพิ่ม routes, controllers, models ใน `/backend`
2. **Playwright**: เพิ่ม test cases ใน `/pw`
3. **Database**: อัปเดต models และ migrations

## 🐛 Troubleshooting

### ปัญหาที่พบบ่อย

1. **Port ถูกใช้งานแล้ว**

```bash
# ตรวจสอบ port ที่ใช้งาน
netstat -tulpn | grep :5007
# หรือ
lsof -i :5007
```

2. **MongoDB เชื่อมต่อไม่ได้**

```bash
# ตรวจสอบ MongoDB container
docker logs monitoring-mongo
```

3. **Playwright ไม่ทำงาน**

```bash
# ตรวจสอบ Playwright container
docker logs playwright
```

5. **รันเเล้ว playwright ไม่ทำงาน**
   เพิ่ม server ที่ต้องการ monitor บนหน้า client ของ api-monitor ก่อน ระบบจึงจะเริ่มทำงาน

## 📝 การ Deploy

### Docker Compose Deploy

```bash
# Production deploy
docker compose -f docker-compose.prod.yml up -d --build

# ตรวจสอบสถานะ
docker compose -f docker-compose.prod.yml ps
```

---

**หมายเหตุ**: ระบบนี้ต้องทำงานร่วมกับ `api-monitor` service เพื่อให้ได้ฟีเจอร์ครบถ้วน
