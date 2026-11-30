from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import router

# The schema is managed by Alembic now: migrate.py runs before the app on every deploy (see Procfile).

app = FastAPI(title="Lifting App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.get("/")
def root():
    return {"message": "Lifting app is running"}