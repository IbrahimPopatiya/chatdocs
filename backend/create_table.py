from database import engine, Base  # import your SQLAlchemy Base and engine
from models import *

# Initialize tables
Base.metadata.create_all(bind=engine)

print("✅ Tables created successfully in PostgreSQL")
