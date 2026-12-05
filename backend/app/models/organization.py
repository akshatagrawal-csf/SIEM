from sqlalchemy import (
    Column, Integer, String, DateTime, ForeignKey, Index
)
from sqlalchemy.orm import relationship
from app.database import Base
from app.utils.time_utils import utc_now

class Organization(Base):
    """SIEM Tenant Organization."""
    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    status = Column(String(20), default="active")  # active, suspended
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    # Relationships
    memberships = relationship("OrganizationMembership", back_populates="organization", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Organization(id={self.id}, name='{self.name}', slug='{self.slug}')>"


class OrganizationMembership(Base):
    """Maps a user to an organization with a specific role."""
    __tablename__ = "organization_memberships"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    org_id = Column(Integer, ForeignKey("organizations.id"), nullable=False, index=True)
    role = Column(String(20), nullable=False, default="analyst")  # owner, admin, analyst
    joined_at = Column(DateTime, default=utc_now)

    # Relationships
    user = relationship("User", back_populates="memberships")
    organization = relationship("Organization", back_populates="memberships")

    __table_args__ = (
        Index("ix_org_membership_user_org", "user_id", "org_id", unique=True),
    )

    def __repr__(self):
        return f"<OrganizationMembership(user_id={self.user_id}, org_id={self.org_id}, role='{self.role}')>"
