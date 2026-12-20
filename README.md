# Shaadi Seating Solver

**AI-Powered Intelligent Wedding Seating Optimization Platform**

Shaadi Seating Solver solves real-world wedding seating logistics using **Google OR-Tools CP-SAT** constraint programming, paired with a luxury React SaaS dashboard, an interactive drag-and-drop floor plan, a modular FastAPI backend, and a serverless **AWS** architecture (Lambda, DynamoDB single-table design, Step Functions, and Amplify).

## Live Deployment

| Resource | URL / Identifier |
|---|---|
| **Live Web App (AWS Amplify)** | https://shaadi-seating-solver-6egtxo.amplify.app/ |
| **Live REST API (API Gateway HTTP API)** | `https://cschw5if09.execute-api.ap-south-1.amazonaws.com` |
| **API Health Check** | https://cschw5if09.execute-api.ap-south-1.amazonaws.com/api/health |
| **GitHub Repository** | https://github.com/harish02022007-sudo/Shaadi-Seating-Solver |
| **AWS Region / Stack** | `ap-south-1` / `shaadi-seating-solver` |
| **DynamoDB Table** | `shaadi-seating-solver` (Single-Table, `PAY_PER_REQUEST`, PITR enabled) |
| **Step Functions Workflow** | `shaadi-seating-optimization-workflow` |

---

## Key Differentiators

- **Genuine CP-SAT Mathematical Optimization:** Binary decision variables `x[g, t] ∈ {0, 1}` enforcing exact capacity, conflict separation, wheelchair accessibility, mandatory family groupings, and duplicate-free assignment across up to **400 guests and 40 tables**.
- **Infeasibility Diagnostics:** Never produces invalid plans. Detects capacity deficits, accessible-seat shortages, contradictory `must`+`cannot` rules, oversized mandatory families, and conflict cliques exceeding table count—with actionable suggestions.
- **Dynamic RSVP Re-Optimization:** When last-minute RSVPs arrive or decline, re-optimizes using a configurable movement penalty (`stabilityPenalty`) to preserve existing seats and shows a clear **Old vs. New Seating Plan diff**.
- **Interactive Drag-and-Drop Floor Plan:** Move or swap guests with live hard-constraint validation, visual drop-target highlights (green valid / red blocked), color-coded legend, and guest quick-view modals.
- **Serverless AWS Architecture:** Single-table DynamoDB schema, least-privilege IAM, container-packaged OR-Tools Lambda (`Dockerfile.optimizer`), 6-step Step Functions workflow, and AWS Amplify frontend configuration.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind\n(AWS Amplify)"] -->|HTTPS REST| APIGW["API Gateway HTTP API\n(or local FastAPI)"]
    APIGW --> GUEST["Guest / Table / RSVP\nLambdas"]
    APIGW --> SFN["AWS Step Functions\n(6-Step Workflow)"]
    SFN --> OPT["OR-Tools CP-SAT\nOptimizer Lambda\n(Container Image)"]
    GUEST --> DDB["Amazon DynamoDB\n(Single-Table PK/SK/GSI1)"]
    OPT --> DDB
```

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, Framer Motion, Lucide React, Recharts |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, Uvicorn |
| **Optimization** | Google OR-Tools CP-SAT (`ortools>=9.11`) |
| **AWS** | Amazon DynamoDB, AWS Lambda (container image for OR-Tools), AWS Step Functions, HTTP API Gateway, AWS Amplify |
| **Testing** | Pytest, FastAPI TestClient, Vite production builds |

---

## Local Development Setup

### Prerequisites
- Node.js 18+ (tested on Node `24.12.0`)
- Python 3.11+ (tested on Python `3.11.3`)

### 1. Backend API (Terminal 1)
```powershell
python -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```
- API Docs (Swagger): `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`
- Local data persists to `backend/data/local_store.json` (gitignored).

### 2. Frontend Dashboard (Terminal 2)
```powershell
npm --prefix frontend install
Copy-Item frontend/.env.example frontend/.env
npm --prefix frontend run dev
```
- App URL: `http://localhost:5173`

### 3. Run All Automated Tests
```powershell
python -m pytest backend/tests -v
npm --prefix frontend run build
```

---

## REST API Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service status & active data backend |
| `GET` / `POST` | `/api/events` | List or create wedding events |
| `GET` / `PATCH` | `/api/events/{eventId}` | Load full event bundle or update metadata |
| `PUT` | `/api/events/{eventId}/weights` | Persist soft-constraint objective weights |
| `GET` / `POST` | `/api/events/{eventId}/guests` | Search/filter or create guest (409 duplicate check) |
| `PATCH` / `DELETE` | `/api/events/{eventId}/guests/{guestId}` | Update or remove guest |
| `POST` | `/api/events/{eventId}/guests/bulk-import` | Bulk CSV import with dedup & auto-family creation |
| `GET` / `POST` | `/api/events/{eventId}/families` | List or create family groups |
| `PUT` | `/api/events/{eventId}/families/membership` | Assign or remove guest from family |
| `GET` / `POST` | `/api/events/{eventId}/tables` | List or create banquet tables |
| `GET` / `POST` | `/api/events/{eventId}/restrictions` | Manage conflict, grouping & accessibility rules |
| `PATCH` | `/api/events/{eventId}/rsvp/guests/{guestId}` | Update RSVP status (auto-frees seat on decline) |
| `POST` | `/api/events/{eventId}/rsvp/late-register` | Register a late RSVP guest |
| `GET` | `/api/events/{eventId}/rsvp/history` | View RSVP change history |
| `POST` | `/api/events/{eventId}/optimize` | Solve CP-SAT seating plan & independently validate |
| `POST` | `/api/events/{eventId}/reoptimize` | Re-optimize while preserving existing seats |
| `POST` | `/api/events/{eventId}/validate` | Validate current/proposed plan against 6 hard rules |
| `GET` | `/api/events/{eventId}/diagnostics` | Return live feasibility diagnostics & suggestions |

---

## AWS Deployment Guide

The production stack is **deployed and live in `ap-south-1`** via AWS CloudFormation/SAM (`shaadi-seating-solver`). Never hardcode AWS keys.

1. **Deploy Backend (DynamoDB + 6 Lambdas + Step Functions + HTTP API)** using AWS SAM:
   ```powershell
   sam build -t aws/template.yaml
   sam deploy --guided --parameter-overrides AllowedOrigin=https://<your-amplify-domain>
   ```
   - All 6 Lambda functions (`Event`, `Guest`, `Table`, `Rsvp`, `Validator`, `Optimizer`) run on `python3.11` using a stripped `manylinux2014_x86_64` deployment zip (`55.97 MB` zipped / `164.33 MB` unzipped, including `ortools==9.11.4210`), staying well under Lambda's 250 MB unzipped limit. An alternative `aws/Dockerfile.optimizer` container build is also included.
   - DynamoDB uses single-table design documented in [dynamodb-schema.md](backend/docs/dynamodb-schema.md).
2. **Deploy Frontend (AWS Amplify)**:
   - Connect the repository to AWS Amplify (`amplify.yml` builds `frontend/dist` and root `package.json` copies it to `dist/`).
   - Set environment variable `VITE_API_URL` to the `ApiEndpoint` output from SAM.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Default | Purpose |
|---|---|---|
| `DATA_BACKEND` | `local` | `local` (JSON file) or `dynamodb` |
| `LOCAL_STORE_PATH` | `data/local_store.json` | Disk store location for local dev |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins |
| `AWS_REGION` | `ap-south-1` | AWS region when using DynamoDB |
| `DYNAMODB_TABLE_NAME` | `shaadi-seating-solver` | DynamoDB table name |

### Frontend (`frontend/.env`)
| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000` | Base URL for FastAPI or API Gateway |

---

## Hackathon Demo Walkthrough (5 Minutes)

1. Open **Overview** to showcase the luxury wedding dashboard, countdown, live KPIs, and Recharts analytics.
2. Visit **Guest Management** & **Family Groups** to highlight wheelchair accessibility, elderly warm-area tags, conflict rules, and CSV import/export.
3. Open **Seating Optimizer** and click **Generate Seating Plan** — highlight `OPTIMAL`, runtime (`~40 ms`), `97%` satisfaction, and all `6/6` hard constraint checks passing.
4. Open **Wedding Floor Plan** and drag a guest onto an invalid table (blocked with red highlight!) and onto a valid table (accepted with green highlight!).
5. Go to **RSVP Management**, register a **Late RSVP**, click **Re-Optimize Seating**, and show the **Old vs. New Seating Plan** comparison preserving existing seats.
6. Finish on **Analytics & Reports** and click **Print Seating Chart** or **Export Seating CSV**.

---

## Verified Benchmarks & Test Summary

- **Automated Tests:** `29` pytest tests covering REST APIs, CP-SAT optimization, mathematical objective parity, corrupted-plan rejection, AWS Lambda handlers, Step Functions ASL pipeline, and the complete 12-step end-to-end workflow.
- **Seed Wedding Event (23 active guests, 8 tables):** `OPTIMAL` · `97%` satisfaction · `40.92 ms` · `0` violations.
- **Full Scale (400 guests, 40 tables, 0 spare seats):** `FEASIBLE` · `91%` satisfaction · `12.39 s` · `0` violations.
- **Infeasible Detection (400 guests, 39 tables):** `INFEASIBLE` · `1.47 ms` (`INSUFFICIENT_CAPACITY`).
- **Authentication Note:** Authentication is intentionally not enabled in this hackathon MVP; secure API access in production by adding an Amazon Cognito JWT authorizer to `ShaadiHttpApi` in `aws/template.yaml`.
