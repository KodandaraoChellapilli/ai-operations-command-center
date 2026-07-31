from datetime import datetime

from sqlalchemy import DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class Organization(Base):
    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    subscription_plan: Mapped[str] = mapped_column(String(64), nullable=False, default="starter")
    subscription_status: Mapped[str] = mapped_column(String(64), nullable=False, default="active")
    monthly_token_quota: Mapped[int] = mapped_column(Integer, nullable=False, default=200000)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    users = relationship("User", back_populates="organization")
    documents = relationship("Document", back_populates="organization")
