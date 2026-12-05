from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Boolean, ForeignKey, Index, JSON, UniqueConstraint
)
from sqlalchemy.orm import relationship
from app.database import Base
from app.utils.time_utils import utc_now

class DetectionRule(Base):
    """Detection rules used to evaluate security events and generate alerts."""
    __tablename__ = "detection_rules"

    id = Column(Integer, primary_key=True, autoincrement=True)
    org_id = Column(Integer, ForeignKey("organizations.id"), nullable=False, index=True)
    # Note: Global uniqueness is removed from `name` to support multi-tenancy.
    # Uniqueness is scoped per organization via composite UniqueConstraint in __table_args__.
    name = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    enabled = Column(Boolean, default=True, nullable=False, index=True)
    severity = Column(String(20), nullable=False, index=True) # Critical, High, Medium, Low, Informational
    priority = Column(String(5), default="P3", index=True)
    category = Column(String(50), nullable=True, index=True) # e.g., Network, Auth, Endpoint
    conditions = Column(JSON, nullable=False) # JSON logic for the rule
    
    mitre_tactic = Column(String(100), nullable=True)
    mitre_technique = Column(String(100), nullable=True)
    
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    
    created_at = Column(DateTime, default=utc_now, index=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    # Relationships
    author = relationship("User", foreign_keys=[created_by])

    __table_args__ = (
        Index("ix_detection_rules_enabled_severity", "enabled", "severity"),
        Index("ix_detection_rules_category_enabled", "category", "enabled"),
        # Multi-tenant composite uniqueness: guarantees that rule names are unique
        # within any given organization, while allowing different organizations to create
        # detection rules with identical standard names (e.g., 'Brute Force Detection').
        UniqueConstraint("org_id", "name", name="uq_detection_rules_org_id_name"),
    )

    def __repr__(self):
        return f"<DetectionRule(id={self.id}, name='{self.name}', enabled={self.enabled})>"
