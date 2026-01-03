# 🔍 AI-Powered Event Search System with Secure Auth

A cutting-edge, real-time database search platform that transforms natural language queries into intelligent cross-database searches using AI, featuring enterprise-grade JWT authentication and live streaming results via Server-Sent Events.

---

## 📖 Overview

This system enables users to search across multiple databases using natural language queries. Behind the scenes, AI interprets the query, determines optimal database targets, executes queries in real-time, and provides intelligent summaries—all while streaming progress updates to the client.

**Example**: Instead of writing complex SQL or MongoDB queries, simply ask:
- *"Find all user information"*
- *"Show me recent activity"*
- *"Get data from all databases"*

The system automatically understands your intent, queries the right databases, and presents results with AI-generated insights.

---

## ✨ Core Features

### 🔐 Secure Authentication System
- **JWT Double-Token Strategy**
  - Short-lived access tokens for API requests
  - Long-lived refresh tokens for session persistence
  - HTTP-only secure cookies
  - Automatic token refresh mechanism
  - No credentials stored in localStorage
- **Session Management**
  - Persistent authentication across browser sessions
  - Secure logout with complete token invalidation
  - Protected routes and API endpoints
  - Session expiry handling with graceful re-authentication

### 🤖 AI-Powered Query Intelligence
- **Natural Language Processing** - Ask questions in plain English
- **Schema-Aware** - AI understands your complete database structure
- **Cross-Database Planning** - Automatically determines which databases to query
- **Smart Pattern Recognition** - Identifies entities, filters, and relationships
- **Context Understanding** - Recognizes data types (users, events, files, etc.)
- **Intelligent Routing** - Directs queries to optimal data sources

### ⚡ Real-Time Streaming Pipeline (SSE)
Live progress updates through 6 distinct phases:

1. **🚀 Connection Established** - Search initiated with unique ID
2. **🧠 AI Interpretation** - Natural language being analyzed
3. **💾 Database Execution** - Queries running across multiple databases
4. **📊 Results Streaming** - Record counts and performance metrics
5. **✨ AI Analysis** - Generating insights and patterns
6. **✅ Complete** - Final results with comprehensive data

**Why SSE?**
- Real-time feedback keeps users informed
- No page refresh needed
- Progressive data loading
- Better user experience than traditional request-response

### 🗄️ Multi-Database Architecture
- **Heterogeneous Database Support** - Query across SQL and NoSQL databases simultaneously
- **Parallel Execution** - All queries run concurrently for maximum speed
- **Unified Results** - Data from different sources merged intelligently
- **Type-Aware Handling** - Respects each database's unique characteristics

### 📊 Intelligent Results Presentation
- **Organized by Source** - Results grouped by originating database
- **Professional Table Views** - Auto-generated tables from structured data
- **Expandable Sections** - Collapse/expand to focus on relevant data
- **AI-Generated Insights** - Key patterns and findings automatically highlighted
- **Actionable Recommendations** - Suggested next steps based on results
- **Performance Metrics** - Execution times and record counts per source

---

## 🏗️ System Architecture

### High-Level Flow
```
┌─────────────────────────────────────────────────────────────┐
│                       CLIENT APPLICATION                     │
│  ┌───────────┐   ┌────────────┐   ┌──────────────────┐    │
│  │   Login   │──▶│ Auth Guard │──▶│  Search Interface │    │
│  │   Page    │   │  Protected │   │   (Main App)      │    │
│  └───────────┘   └────────────┘   └──────────────────┘    │
└────────────────────────────┬────────────────────────────────┘
                             │
                    SSE Connection (Real-time)
                             │
┌────────────────────────────▼────────────────────────────────┐
│                      SERVER APPLICATION                      │
│                                                             │
│  ┌──────────────┐   ┌─────────────┐   ┌────────────────┐ │
│  │ Auth         │   │ Query       │   │ AI Service     │ │
│  │ Manager      │   │ Processor   │   │ (LLM)          │ │
│  └──────────────┘   └─────────────┘   └────────────────┘ │
│                            │                    │          │
│                            ▼                    ▼          │
│                     ┌──────────────┐   ┌────────────────┐ │
│                     │ Database     │◀──│ Query          │ │
│                     │ Executor     │   │ Interpreter    │ │
│                     └──────────────┘   └────────────────┘ │
└────────────────────────────┬────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
        ▼                    ▼                    ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  Database A  │    │  Database B  │    │  Database C  │
│   (SQL)      │    │  (NoSQL)     │    │  (NoSQL)     │
└──────────────┘    └──────────────┘    └──────────────┘
```

---

## 🔄 Request Lifecycle

### Authentication Flow
```
User Login → Validate Credentials → Generate Tokens
                                  → Store Refresh Token (Secure Cookie)
                                  → Return Access Token
                                  → Redirect to Protected Area
```

### Search Query Flow
```
┌─────────────────────────────────────────────────────────┐
│ Step 1: User Input                                      │
│ User types: "Find all recent activity"                  │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 2: Client Initiates SSE Connection                │
│ • Establishes Server-Sent Events stream                │
│ • Sends query with auth token                           │
│ • Prepares to receive real-time updates                │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 3: AI Interpretation (Live Update)                │
│ • AI receives query + complete database schema context │
│ • Determines query type and target entities            │
│ • Generates structured database queries                │
│ • Client receives: "AI is interpreting your query..."  │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 4: Database Execution (Live Update)               │
│ • Structured queries sent to database executor         │
│ • Multiple databases queried in parallel               │
│ • Each database returns results independently          │
│ • Client receives: "Querying 3 databases..."           │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 5: Results Aggregation (Live Update)              │
│ • All database results collected and merged            │
│ • Record counts and execution times calculated         │
│ • Client receives: "Found 35 records from 3 sources"   │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 6: AI Summarization (Live Update)                 │
│ • Results sent back to AI for analysis                 │
│ • AI generates comprehensive summary                   │
│ • Extracts key insights and patterns                   │
│ • Provides actionable recommendations                  │
│ • Client receives: "Analyzing results..."              │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│ Step 7: Final Delivery                                  │
│ • Complete dataset sent to client                       │
│ • Results rendered in organized table views            │
│ • Insights and recommendations displayed               │
│ • Client receives: "Search complete"                   │
└─────────────────────────────────────────────────────────┘
```

---

## 🛠️ Technology Stack

### Backend
- **Framework**: NestJS (Node.js, TypeScript)
- **Authentication**: JWT (JSON Web Tokens)
- **Databases**: 
  - SQL (Relational database management)
  - NoSQL (Document-oriented databases)
- **AI Integration**: LLM API (Large Language Model)
- **Real-Time**: Server-Sent Events (SSE)
- **API Design**: RESTful with streaming capabilities

### Frontend
- **Framework**: Next.js 14 (React 18)
- **Styling**: Tailwind CSS
- **UI Components**: Custom components with Lucide icons
- **State Management**: React Context API
- **Real-Time**: Native EventSource API for SSE

### AI/ML
- **Language Model**: Large Language Model (Groq 70B parameters)
- **Use Cases**:
  - Natural language to structured query translation
  - Result summarization and insight generation
  - Pattern recognition and recommendations

---

## 🚀 Key Advantages

### For Users
- **No SQL Knowledge Required** - Ask questions naturally
- **Instant Feedback** - See progress in real-time
- **Comprehensive Results** - Data from all relevant sources
- **AI Insights** - Understand what the data means
- **Secure Access** - Enterprise-grade authentication

### For Developers
- **Modular Architecture** - Easy to extend and maintain
- **Type Safety** - Full TypeScript implementation
- **Scalable Design** - Handles multiple databases and high loads
- **Real-Time Pipeline** - Clear separation of concerns
- **AI-Powered** - Reduces manual query writing

### For Organizations
- **Cross-System Search** - Break down data silos
- **Improved Efficiency** - Faster data discovery
- **Better Insights** - AI-driven analysis
- **Audit Trail** - All searches logged with IDs
- **Secure by Design** - JWT authentication and authorization

---

## 📊 Performance Features

- **Parallel Query Execution** - All databases queried simultaneously
- **Streaming Results** - Data sent as it becomes available
- **Efficient Token Management** - Minimal authentication overhead
- **Smart Caching** - Query results and AI responses cached when appropriate
- **Connection Pooling** - Optimized database connections
- **Real-Time Progress** - No waiting for complete results

---

## 🔒 Security Features

- **JWT Double-Token Pattern** - Industry best practice
- **HTTP-Only Cookies** - Protection against XSS attacks
- **Secure Token Storage** - No sensitive data in browser storage
- **Automatic Token Rotation** - Regular refresh for security
- **Session Timeout** - Automatic logout after inactivity
- **Protected Routes** - Client and server-side guards
- **SQL Injection Prevention** - Parameterized queries
- **NoSQL Injection Prevention** - Input validation and sanitization

---

## 🎯 Use Cases

1. **User Management** - "Find all users registered this month"
2. **Activity Monitoring** - "Show recent system activity"
3. **Data Discovery** - "What information do we have about X?"
4. **Cross-Reference** - "Find relationships between entities"
5. **Audit & Compliance** - "List all data modifications"
6. **Analytics** - "Show patterns in user behavior"
7. **Emergency Search** - "Quick access to critical information"

---

## 📝 Future Enhancements

- [ ] Multi-language support for queries
- [ ] Query history and favorites
- [ ] Export results to CSV/PDF
- [ ] Advanced filtering and sorting
- [ ] Scheduled queries
- [ ] Email notifications for query results
- [ ] Collaborative search features
- [ ] Enhanced AI models for better accuracy

---

## 📄 License

This project is proprietary software. All rights reserved.

---

## 👨‍💻 Author

Built with ❤️ using modern web technologies, AI, and real-time streaming capabilities.