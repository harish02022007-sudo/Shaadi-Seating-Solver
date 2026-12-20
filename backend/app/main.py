from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .repositories import DuplicateRecordError, NotFoundError, RepositoryError
from .routers import events, families, guests, optimization, restrictions, rsvp, tables

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="2.0.0",
    description="Backend API for Shaadi Seating Solver — wedding seating management, constraints, and optimization.",
)

origins = settings.cors_origin_list
allow_creds = "*" not in origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=allow_creds,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(NotFoundError)
async def not_found_handler(_request: Request, exc: NotFoundError):
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(DuplicateRecordError)
async def duplicate_handler(_request: Request, exc: DuplicateRecordError):
    return JSONResponse(status_code=409, content={"detail": str(exc)})


@app.exception_handler(RepositoryError)
async def repo_error_handler(_request: Request, exc: RepositoryError):
    return JSONResponse(status_code=500, content={"detail": str(exc)})


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "dataBackend": settings.data_backend,
    }


app.include_router(events.router)
app.include_router(guests.router)
app.include_router(families.router)
app.include_router(tables.router)
app.include_router(restrictions.router)
app.include_router(rsvp.router)
app.include_router(optimization.router)
