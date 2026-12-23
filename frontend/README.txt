STUDENTHUB FRONTEND

1. Extract this folder inside your FastAPI project.
2. Run your FastAPI server: uvicorn main:app --reload
3. Open frontend/index.html with VS Code Live Server.

If the browser blocks requests because of CORS, add this near the top of main.py:

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

If Live Server uses another port, add that origin too.

Note: This frontend uses your routes:
GET /, GET /get_student/{student_id}, GET /filter, GET /sort,
GET /paginate, POST /create, PUT /update_student/{student_id},
DELETE /delete/{student_id}.
