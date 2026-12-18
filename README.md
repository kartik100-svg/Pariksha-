# Pariksha - Online Assessment & Technical Interview Platform

<p align="center">
  <img src="https://img.shields.io/badge/React-Frontend-blue?logo=react" />
  <img src="https://img.shields.io/badge/Node.js-Backend-green?logo=node.js" />
  <img src="https://img.shields.io/badge/Express.js-Framework-black?logo=express" />
  <img src="https://img.shields.io/badge/MongoDB-Database-green?logo=mongodb" />
  <img src="https://img.shields.io/badge/Socket.IO-Realtime-black?logo=socket.io" />
  <img src="https://img.shields.io/badge/WebRTC-Video%20Communication-orange" />
  <img src="https://img.shields.io/badge/TensorFlow.js-AI%20Monitoring-orange?logo=tensorflow" />
</p>

## Overview

**Pariksha** is a full-stack online assessment and technical interview platform designed to simplify the recruitment and evaluation process. It provides separate dashboards for students and administrators, allowing users to manage assessments, participate in coding tests, schedule interviews, and view results.

The platform also supports real-time communication through video interviews, live chat, and collaborative coding features. Webcam-based monitoring uses TensorFlow.js and COCO-SSD for person detection, along with clipboard activity detection to help identify suspicious assessment behavior.

## Key Features

### Student Module
- Secure student registration and login.
- Personalized student dashboard.
- Browse and participate in available assessments.
- Online coding assessment interface using Monaco Editor.
- View assessment results and performance.
- Schedule and attend technical interviews.
- Participate in real-time video interviews.
- Live chat during interviews.
- View and update profile information.

### Admin Module
- Dedicated administrator dashboard.
- Create and manage assessments.
- Add and manage assessment questions.
- Schedule technical interviews with students.
- Manage student assessment activities.
- Monitor assessment submissions and results.

### Real-Time Interview System
- Video communication using WebRTC.
- Real-time signaling using Socket.IO.
- Live chat during interviews.
- Collaborative code updates.
- Interview scheduling and management.

### Assessment Monitoring
- Person detection using TensorFlow.js and COCO-SSD.
- Webcam-based monitoring during assessments.
- Clipboard paste activity detection.
- Warning mechanism for suspicious activities.

## Screenshots

### Authentication

![Registration Page](frontend/images/registerpage.png)

### Student Dashboard

![Student Dashboard](frontend/images/studentDashboard.png)

### Student Assessment Section

![Student Assessment Section](frontend/images/studentAssessmentSection.png)

### Online Coding Assessment

![Student Actual Assessment](frontend/images/studentActualAssesment.png)

### Student Interview Page

![Student Interview Page](frontend/images/studentInterviewPage.png)

### Student Profile

![Student Profile Page](frontend/images/studentProfilePage.png)

![Student Profile Page 2](frontend/images/studentProfilePage-2.png)

### Interview Scheduling

![Student Side Interview Schedule](frontend/images/studentSideInterviewScehdule.png)

![Interview Schedule Student](frontend/images/interviewScheduleStudent.png)

![Schedule Interview Pop-up](frontend/images/scheduleInterviewPop-up.png)

### Admin Dashboard

![Admin Dashboard](frontend/images/AdminDashboard.png)

### Admin Assessment Management

![Admin Create Assessment](frontend/images/adminCreateAssesment.png)

### Admin Interview Scheduling

![Admin Schedule Interview](frontend/images/adminScheduleInterview.png)

![Admin Schedule Interview Page 2](frontend/images/adminScheduleInterviewpage-2.png)

### Assessment Results

![Result Section](frontend/images/resultSection.png)

### Live Chat and Monitoring

![Live Chat Feature and Count Cheating](frontend/images/LiveChatFeatureAndCountCheating.png)

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript, HTML5, CSS3 |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT) |
| Real-Time Communication | Socket.IO |
| Video Communication | WebRTC |
| Code Editor | Monaco Editor |
| AI-Based Monitoring | TensorFlow.js, COCO-SSD |
| Version Control | Git, GitHub |

## Project Architecture

```text
Pariksha/
│
├── frontend/
│   ├── public/
│   ├── images/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── assets/
│   │   └── ...
│   └── package.json
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── ...
│   └── package.json
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- MongoDB Atlas account or a local MongoDB instance
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/kartik100-svg/Pariksha-.git
```

### 2. Navigate to the Project

```bash
cd Pariksha-
```

### 3. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory and configure the required environment variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Start the backend using the start script defined in `backend/package.json`.

### 4. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Start the frontend using the development script defined in `frontend/package.json`.

The Vite development server typically runs at:

```text
http://localhost:5173
```

The backend typically runs at:

```text
http://localhost:5000
```

## Application Modules

| Module | Description |
|---|---|
| Authentication | Secure registration and login for students and administrators |
| Student Dashboard | Assessment, interview, and profile management |
| Admin Dashboard | Assessment and interview administration |
| Assessment System | Online coding assessments and result management |
| Interview System | Interview scheduling and video communication |
| Live Communication | Real-time chat and collaborative updates |
| Monitoring System | Webcam-based person detection and clipboard activity detection |

## Future Enhancements

- AI-powered question generation.
- Advanced assessment analytics.
- Improved candidate performance reports.
- Enhanced proctoring and monitoring.
- Docker-based deployment.
- Cloud deployment and scalability improvements.

## Author

**Kartik Gaud**

- GitHub: [kartik100-svg](https://github.com/kartik100-svg)
- LinkedIn: [Kartik Gaud](https://www.linkedin.com/)

---

<p align="center">
  Developed as a full-stack online assessment and technical interview platform.
</p>
