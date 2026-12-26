from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator, model_validator

Status = Literal["todo", "in_progress", "review", "done"]
Priority = Literal["low", "medium", "high", "urgent"]
IssueType = Literal["task", "story", "bug", "epic"]
SprintStatus = Literal["planned", "active", "completed"]

class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

class Register(Input):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=10, max_length=128)
    @field_validator("name")
    @classmethod
    def valid_name(cls, v):
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Name must have at least two characters")
        return v
    @field_validator("email")
    @classmethod
    def valid_email(cls, v):
        v = v.strip().lower()
        if v.count("@") != 1 or "." not in v.split("@")[1] or any(c.isspace() for c in v):
            raise ValueError("Enter a valid email")
        return v

class Login(Input):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)

class ProjectCreate(Input):
    name: str = Field(min_length=2, max_length=100)
    key: str = Field(pattern=r"^[A-Z][A-Z0-9]{1,9}$")
    description: str = Field(default="", max_length=4000)
    @field_validator("key", mode="before")
    @classmethod
    def upper(cls, v):
        return v.strip().upper() if isinstance(v, str) else v

class MemberAdd(Input):
    email: str = Field(min_length=3, max_length=254)

class SprintCreate(Input):
    name: str = Field(min_length=1, max_length=100)
    goal: str = Field(default="", max_length=2000)
    start_date: date | None = None
    end_date: date | None = None
    @model_validator(mode="after")
    def date_order(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date must be on or after start date")
        return self

class SprintUpdate(Input):
    status: SprintStatus

class IssueCreate(Input):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=20000)
    status: Status = "todo"
    priority: Priority = "medium"
    type: IssueType = "task"
    story_points: int | None = Field(default=None, ge=0, le=100)
    assignee_id: int | None = Field(default=None, gt=0)
    sprint_id: int | None = Field(default=None, gt=0)
    due_date: date | None = None

class IssueUpdate(Input):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=20000)
    status: Status | None = None
    priority: Priority | None = None
    type: IssueType | None = None
    story_points: int | None = Field(default=None, ge=0, le=100)
    assignee_id: int | None = Field(default=None, gt=0)
    sprint_id: int | None = Field(default=None, gt=0)
    due_date: date | None = None
    @model_validator(mode="after")
    def reject_nulls(self):
        for key in ["title", "description", "status", "priority", "type"]:
            if key in self.model_fields_set and getattr(self, key) is None:
                raise ValueError(f"{key} cannot be null")
        return self

class CommentCreate(Input):
    body: str = Field(min_length=1, max_length=8000)
