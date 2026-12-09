
from fastapi import FastAPI

from app.core.config import settings
from app.api.aiRoutes import router as ai_router


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI response engine for Mkononi AI business platform",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)


# Register AI routes
app.include_router(ai_router)


@app.get("/")
async def root():
    return {
        "success": True,
        "message": "Welcome to Mkononi AI Response Engine",
        "version": settings.APP_VERSION
    }


@app.get("/health")
async def health_check():
    return {
        "success": True,
        "service": "Mkononi AI Response Engine",
        "status": "healthy"
    }
