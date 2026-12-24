from pydantic import BaseModel, Field


class BulkStudentRowError(BaseModel):
    row_number: int
    student_code: str = ""
    email: str = ""
    reason: str


class BulkStudentImportResult(BaseModel):
    total_rows: int
    created_count: int
    skipped_count: int
    error_count: int
    created_codes: list[str] = Field(default_factory=list)
    errors: list[BulkStudentRowError] = Field(default_factory=list)


class BatchEligibilityResult(BaseModel):
    evaluated_students: int
    eligible_count: int
    ineligible_count: int
    updated_count: int


class BulkStudentCsvRequest(BaseModel):
    csv_text: str = Field(..., min_length=5)
    default_password: str = Field(default="Student@123", min_length=6, max_length=128)
