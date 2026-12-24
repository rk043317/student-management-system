from fastapi import FastAPI,HTTPException,Path,Query
import json
from pydantic import BaseModel,Field,EmailStr,field_validator,computed_field
from typing import Optional


app = FastAPI()

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "https://student-management-system-1-9sad.onrender.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def load_data():
    with open("student.json" ,"r") as file:
        return json.load(file)

def save_data(data):
    with open("student.json","w") as file:
        json.dump(data,file,indent=4)


@app.get("/")
def get_data():
    data=load_data()
    return data


@app.get("/get_student/{student_id}")
def get_student(
    student_id:str = Path(...,description="The Id of student",
                          examples=["S001"]
                          )
    ):
    data = load_data()
    student_id = student_id.upper()
    
    if student_id not in data:
        raise HTTPException(
            status_code = 404,
            detail = "user not found"
        )

    return data[student_id]


@app.get("/filter")
def filter_student(
    course : str = Query(None,description="show only student course",
                         examples=["python"]
                         )
                         ):
    data = load_data()

    if course is None:
        return data
    
    filter = {}
    for student_id,info in data.items():
        if info["course"].lower() == course.lower():
            filter[student_id] = info

    return filter


sort_field = ["marks","age","name"]
sort_order = ["asc","desc"]

@app.get("/sort")
def sort_student(
    sort_by : str = Query("marks",description="sotr by name , age , marks",
                                       examples=["marks"]
                                       ),
    order : str = Query("asc",description="sort by asc,desc",examples=["asc"])
                                       ):

    if sort_by not in sort_field:
        raise HTTPException(
            status_code=404,
            detail= "field not found"
        )

    if order not in sort_order:
        raise HTTPException(
            status_code=404,
            detail="order not found"
        )

        
    data = load_data()

    student = []
    for student_id,info in data.items():
        info["id"] = student_id
        student.append(info)

    reverse = (order == "desc")
    sorted_student = sorted(student, key = lambda s:s[sort_by],reverse = reverse)

    return sorted_student



    
@app.get("/paginate")
def paginate_student(page:int=Query(1,ge=1,description="whidh page you want (start from 1)"),
                     limit:int=Query(2,ge=1,le=100,description="how many student on one page(1 to 100)")):
    
    data = load_data()

    #Turn the dictionary into a list, putting the ID inside each student
    student = []
    for student_id , info in data.items():
        info['id'] = student_id
        student.append(info)

    start = (page-1)*limit
    end = start + limit

    page_student = student[start:end]
    total_students = len(student)

    return {
        "page" : page,  
        "limit" : limit,
        "total_students": total_students,
        "students" : page_student
    }



class Student(BaseModel):
    id : str = Field(...,examples=["S001"])
    name : str = Field(...,min_length=2,max_length=100)
    age :int = Field(..., ge = 0, le = 100)
    course : str = Field(...,max_length=50)
    marks : int = Field(...,ge = 0 , le=100)
    email : EmailStr


    @field_validator("name")
    @classmethod
    def check_name(cls,value):
        if not value.replace(" ","").isalpha():
            raise ValueError("Name must contain only space and letters")

        return value.title()


    @computed_field
    @property
    def grade(self) -> str:
        if self.marks >= 90:
            return "A+"
        elif self.marks >= 80:
            return "A"
        elif self.marks >= 70:
            return "B"
        elif self.marks >= 60:
            return "C"
        else:
            return "F"


@app.post('/create', status_code=201)
def create_student(student : Student):
    data = load_data()

    if student.id in data:
        raise HTTPException(
            status_code=400,
            detail=f"student with Id {student.id} already exists"
            )

    data[student.id] = student.model_dump(exclude={"id","grade"})

    save_data(data)

    return {
        "message":"student create success","student":student
    }



    

class UpdateStudent(BaseModel):

    name: Optional[str] = Field(None, min_length=2, max_length=100)
    age: Optional[int] = Field(None, ge=0, le=100)
    course: Optional[str] = Field(None, max_length=50)
    marks: Optional[int] = Field(None, ge=0, le=100)
    email: Optional[EmailStr] = None


@app.put("/update_student/{student_id}")
def updat_student(update_student:UpdateStudent,
                  student_id : str = Path(...,description="The Id of the student",example=["S001"])
                  ):
    data = load_data()

    if student_id not in data:
        raise HTTPException(
            status_code=404,
            detail=f"student_Id {student_id} not found"
        )

    existing = data[student_id]

    #STEP2 : ONLY the fields the client actually sent
    update = update_student.model_dump(exclude_unset=True)
 
    #STEP3: COPY the new value on the top of old one.
    for key, value in update.items():
        existing[key] = value

    data[student_id] = existing

    save_data(data)

    return {
        "message" : "student update success",
        "data": existing
    }


@app.delete("/delete/{student_id}")
def student_delete(student_id:str = Path(...,description="The Id of student",example=["S001"])):
    data = load_data()

    if student_id not in data:
        raise HTTPException(
            status_code=404,
            detail=f"student Id {student_id} not axist"
        )

    del data[student_id]
    save_data(data)

    return {
        "message":"student delete success"
    }

    
