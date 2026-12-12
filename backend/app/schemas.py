from pydantic import BaseModel, Field
from typing import Optional
from datetime import date


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1)
    email: str
    password: str = Field(min_length=8)
    role: str = "Owner"
    business_name: str = Field(min_length=1)
    industry: str = Field(min_length=1)
    business_size: str = "Micro"


class LoginRequest(BaseModel):
    email: str
    password: str


class BusinessProfileRequest(BaseModel):
    name: str
    industry: str
    business_size: str
