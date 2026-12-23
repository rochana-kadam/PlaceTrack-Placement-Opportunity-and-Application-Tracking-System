from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=180)
    password: str = Field(..., min_length=1, max_length=128)


class UserSummary(BaseModel):
    id: int
    name: str
    email: str
    role: str
    contact_number: str
    institution: str

    model_config = {"from_attributes": True}


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=180)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=1024)
    new_password: str = Field(..., min_length=8, max_length=128)
