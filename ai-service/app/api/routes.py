from fastapi import APIRouter,Depends
from app.core.security import verify_api_key

router = APIRouter(
    prefix="/api/v1",
    tags=["AI Service"]
)

#verify authenticated access to the AI service
@router.get(
    "/secure/verify",
    dependencies=[Depends(verify_api_key)]
)
async def verify_service_access():
    return {
        "success":True,
        "message":"Authenticated access to Mkononi AI service confirmed"
    }